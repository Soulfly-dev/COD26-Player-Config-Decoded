"""Check the Windows ZIP on any build host, without downloading a runtime or using live data."""
from pathlib import Path
import subprocess
import sys
from tempfile import TemporaryDirectory
import unittest
from unittest import mock
import zipfile

import pack_portable as pack


class PortableDownload(unittest.TestCase):
    def setUp(self):
        tmp = TemporaryDirectory(prefix="COD26 package ")
        self.addCleanup(tmp.cleanup)
        self.root = Path(tmp.name)
        self.runtime = self.root / pack.EMBED
        with zipfile.ZipFile(self.runtime, "w") as z:
            z.writestr("python.exe", "test runtime")
            z.writestr("LICENSE.txt", "runtime license")
        self.archive = self.root / "COD26-Editor.zip"
        self.icon = self.root / "Desktop icon.ico"
        self.icon.write_bytes(b"test icon")

    def test_compiler_embeds_selected_icon(self):
        compiler = self.root / "Microsoft.NET" / "Framework64" / "v4.0.30319" / "csc.exe"
        compiler.parent.mkdir(parents=True)
        compiler.touch()
        output = self.root / "COD26-Editor.exe"
        with mock.patch.dict(pack.os.environ, {"SystemRoot": str(self.root)}), \
                mock.patch.object(subprocess, "run") as run:
            pack.compile_launcher(output, self.icon)
        command = run.call_args.args[0]
        self.assertEqual(command[0], str(compiler))
        self.assertIn("/win32icon:" + str(self.icon.resolve()), command)
        self.assertIn("/out:" + str(output.resolve()), command)
        self.assertTrue(Path(command[-1]).is_file())
        self.assertEqual(run.call_args.kwargs, {"check": True})

    @staticmethod
    def launcher(output, icon):
        output.write_bytes(b"test launcher")

    def test_extracted_layout_and_startup(self):
        folder = self.root / pack.APP
        with mock.patch.object(pack, "compile_launcher", side_effect=self.launcher):
            pack.assemble(folder, self.runtime, self.icon)
        pack.write_zip(folder, self.archive)
        with zipfile.ZipFile(self.archive) as z:
            names = set(z.namelist())
            self.assertEqual({n.split("/")[0] for n in names}, {"app", "COD26-Editor.exe"})
            self.assertIn("app/reencode/favorites.py", names)
            self.assertIn("app/decoder/menu_paths.py", names)
            self.assertIn("app/python/python.exe", names)
            self.assertIn("app/PYTHON-LICENSE.txt", names)
            self.assertFalse(any(n.endswith((".bat", ".lnk", ".ico", ".cs")) for n in names))
            self.assertFalse(any("/test_" in n or "/players/" in n for n in names))
            self.assertEqual(z.read("app/python/python312._pth").decode().splitlines(),
                             ["python312.zip", ".", r"..\reencode", r"..\decoder"])

        # Substitute only the Windows executable and interpreter. Boot the extracted Python
        # sources in isolation so a missing module cannot be supplied by this checkout.
        popen = subprocess.Popen
        def local_launcher(command, **kwargs):
            exe = Path(command[0])
            self.assertEqual(exe.name, "COD26-Editor.exe")
            self.assertTrue(exe.is_file())
            self.assertNotEqual(exe.parent, kwargs["cwd"])
            self.assertIn("--no-browser", command)
            self.assertIn("--data", command)
            self.assertIn("--players", command)
            script = exe.parent / "app" / "reencode" / "menu_editor.py"
            script_entry = ("import os,runpy,sys; sys.argv.pop(0); "
                            "sys.path.insert(0,os.path.dirname(sys.argv[0])); "
                            "runpy.run_path(sys.argv[0], run_name='__main__')")
            return popen([sys.executable, "-I", "-S", "-B", "-c", script_entry,
                          str(script), *command[1:]], **kwargs)

        with mock.patch.object(subprocess, "Popen", side_effect=local_launcher):
            pack.smoke(self.archive)

    def test_failed_smoke_does_not_replace_a_good_download(self):
        self.archive.write_bytes(b"previous build")
        args = ["pack_portable.py", "--out", str(self.archive), "--icon", str(self.icon), "--smoke"]
        with mock.patch.object(sys, "argv", args), \
                mock.patch.object(pack, "embed_zip", return_value=self.runtime), \
                mock.patch.object(pack, "compile_launcher", side_effect=self.launcher), \
                mock.patch.object(pack, "smoke", side_effect=SystemExit("failed")), \
                self.assertRaisesRegex(SystemExit, "failed"):
            pack.main()
        self.assertEqual(self.archive.read_bytes(), b"previous build")

    def test_release_preserves_signed_bytes_and_requires_smoke(self):
        signed = self.root / "signed launcher.exe"
        signed.write_bytes(b"synthetic signed launcher")
        args = ["pack_portable.py", "--signed-launcher", str(signed), "--out", str(self.archive)]
        with mock.patch.object(sys, "argv", args), \
                mock.patch.object(pack, "embed_zip", return_value=self.runtime), \
                mock.patch.object(pack.shutil, "which", return_value="signtool.exe"), \
                mock.patch.object(subprocess, "run") as verify, \
                mock.patch.object(pack, "compile_launcher", side_effect=AssertionError("recompiled")), \
                mock.patch.object(pack, "smoke") as smoke:
            pack.main()
        verify.assert_called_once()
        command = verify.call_args.args[0]
        self.assertEqual(command[:-1], ["signtool.exe", "verify", "/pa", "/all", "/tw", "/v"])
        self.assertEqual(Path(command[-1]).name, "COD26-Editor.exe")
        self.assertTrue(verify.call_args.kwargs["check"])
        smoke.assert_called_once()
        with zipfile.ZipFile(self.archive) as z:
            self.assertEqual(z.read("COD26-Editor.exe"), signed.read_bytes())

    def test_signature_error_or_timestamp_warning_stops_release(self):
        signed = self.root / "candidate.exe"
        signed.write_bytes(b"unverified launcher")
        args = ["pack_portable.py", "--signed-launcher", str(signed), "--out", str(self.archive)]
        for exit_code in (1, 2):
            with self.subTest(exit_code=exit_code), mock.patch.object(sys, "argv", args), \
                    mock.patch.object(pack, "embed_zip", return_value=self.runtime), \
                    mock.patch.object(pack.shutil, "which", return_value="signtool.exe"), \
                    mock.patch.object(subprocess, "run", side_effect=subprocess.CalledProcessError(exit_code, "verify")), \
                    mock.patch.object(pack, "smoke", side_effect=AssertionError("launched before verification")), \
                    self.assertRaises(subprocess.CalledProcessError):
                pack.main()
            self.assertFalse(self.archive.exists())


if __name__ == "__main__":
    unittest.main()
