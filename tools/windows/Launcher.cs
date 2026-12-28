// Compiled by reencode/pack_portable.py with the desktop shortcut's .ico.
using System;
using System.Diagnostics;
using System.IO;
using System.Reflection;
using System.Text;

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

    private static int Main(string[] args)
    {
        int exit = 1;
        try
        {
            if (!Console.IsOutputRedirected) Console.Title = "COD26 Settings Editor";
            string app = Path.Combine(AppDomain.CurrentDomain.BaseDirectory, "app");
            string python = Path.Combine(app, "python", "python.exe");
            string script = Path.Combine(app, "reencode", "menu_editor.py");
            if (!File.Exists(python) || !File.Exists(script))
                throw new FileNotFoundException("Extract the entire ZIP. Keep the app folder beside COD26-Editor.exe.");

            var command = new StringBuilder("-B ").Append(Quote(script));
            foreach (string arg in args) command.Append(' ').Append(Quote(arg));
            var start = new ProcessStartInfo(python, command.ToString()) { UseShellExecute = false };
            // Python handles Ctrl+C and waits for active operations to settle.
            Console.CancelKeyPress += delegate(object sender, ConsoleCancelEventArgs e) { e.Cancel = true; };
            using (var editor = Process.Start(start))
            {
                editor.WaitForExit();
                exit = editor.ExitCode;
            }
        }
        catch (Exception error)
        {
            Console.Error.WriteLine("Cannot start COD26 Settings Editor. " + error.Message);
        }
        if (exit != 0 && !Console.IsInputRedirected && !Console.IsOutputRedirected)
        {
            Console.WriteLine("Press Enter to close.");
            Console.ReadLine();
        }
        return exit;
    }
}
