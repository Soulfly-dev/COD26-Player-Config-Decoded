// Compiled by reencode/pack_portable.py with the desktop shortcut's .ico.
using System;
using System.Diagnostics;
using System.IO;
using System.Reflection;
using System.Text;
using System.Windows.Forms;

[assembly: AssemblyTitle("COD26 Settings Editor")]
[assembly: AssemblyProduct("COD26 Settings Editor")]

internal static class Launcher
{
    // Pass paths (including spaces, quotes and trailing backslashes) to Python without a shell.
    private static string Quote(string value)
    {
        StringBuilder text = new StringBuilder("\"");
        int slashes = 0;
        foreach (char c in value)
        {
            if (c == '\\') { slashes++; continue; }
            text.Append('\\', c == '"' ? slashes * 2 + 1 : slashes);
            text.Append(c);
            slashes = 0;
        }
        return text.Append('\\', slashes * 2).Append('"').ToString();
    }

    private static void Relay(Process editor)
    {
        editor.OutputDataReceived += delegate(object sender, DataReceivedEventArgs e)
        {
            if (e.Data != null) Console.WriteLine(e.Data);
        };
        editor.ErrorDataReceived += delegate(object sender, DataReceivedEventArgs e)
        {
            if (e.Data != null) Console.Error.WriteLine(e.Data);
        };
        editor.BeginOutputReadLine();
        editor.BeginErrorReadLine();
    }

    private static int Main(string[] args)
    {
        int exit = 1;
        try
        {
            string root = AppDomain.CurrentDomain.BaseDirectory;
            string app = Path.Combine(root, "app");
            string runtime = Path.Combine(app, "python");
            string python = Path.Combine(runtime, "pythonw.exe");
            if (!File.Exists(python))
                python = Path.Combine(runtime, "python.exe");
            string script = Path.Combine(app, "reencode", "menu_editor.py");
            if (!File.Exists(python) || !File.Exists(script))
                throw new FileNotFoundException("Extract the entire ZIP. Keep the app folder beside COD26-Editor.exe.");

            var command = new StringBuilder("-B ").Append(Quote(script));
            foreach (string arg in args) command.Append(' ').Append(Quote(arg));
            var start = new ProcessStartInfo(python, command.ToString())
            {
                WorkingDirectory = root,
                UseShellExecute = false,
                CreateNoWindow = true,
                RedirectStandardOutput = true,
                RedirectStandardError = true
            };
            using (var editor = Process.Start(start))
            {
                Relay(editor);
                editor.WaitForExit();
                exit = editor.ExitCode;
            }
        }
        catch (Exception error)
        {
            MessageBox.Show("Cannot start COD26 Settings Editor.\n\n" + error.Message,
                "COD26 Settings Editor", MessageBoxButtons.OK, MessageBoxIcon.Error);
        }
        return exit;
    }
}