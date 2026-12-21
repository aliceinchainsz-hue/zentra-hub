using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Drawing;
using System.Globalization;
using System.IO;
using System.Reflection;
using System.Runtime.InteropServices;
using System.Security.Principal;
using System.Text;
using System.Text.RegularExpressions;
using System.Threading;
using System.Threading.Tasks;
using System.Web.Script.Serialization;
using System.Windows.Forms;
using Microsoft.Web.WebView2.Core;

[assembly: AssemblyTitle("Zentra Hub")]
[assembly: AssemblyProduct("Zentra Hub")]
[assembly: AssemblyDescription("Zentra Hub")]
[assembly: AssemblyVersion("0.1.0.0")]
[assembly: AssemblyFileVersion("0.1.0.0")]

internal static class Program
{
    public const string Name = "Zentra Hub";

    public static readonly UTF8Encoding Utf8 = new UTF8Encoding(false, true);
    public static readonly JavaScriptSerializer Json = new JavaScriptSerializer {
        MaxJsonLength = 16 * 1024 * 1024, RecursionLimit = 32
    };
#if RYN_TEST
    public static readonly string Root = Path.Combine(AppDomain.CurrentDomain.BaseDirectory, "Test");
    public static Capture RunCapture;
#else
    public static readonly string Root = Path.Combine(
        Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), Name);
#endif

    [DllImport("kernel32.dll", CharSet = CharSet.Unicode)]
    static extern bool SetDllDirectory(string path);
    [DllImport("user32.dll")] static extern bool ShowWindow(IntPtr window, int command);
    [DllImport("user32.dll")] static extern bool IsIconic(IntPtr window);
    [DllImport("user32.dll")] static extern bool SetForegroundWindow(IntPtr window);
    [DllImport("user32.dll")] static extern IntPtr GetLastActivePopup(IntPtr window);

    static void ActivateExisting()
    {
        using (var current = Process.GetCurrentProcess())
        {
            for (int attempt = 0; attempt < 20; ++attempt)
            {
                foreach (var p in Process.GetProcessesByName(current.ProcessName))
                using (p)
                {
                    try
                    {
                        if (p.Id == current.Id || p.SessionId != current.SessionId ||
                            !String.Equals(p.MainModule.FileName, current.MainModule.FileName,
                                StringComparison.OrdinalIgnoreCase)) continue;
                        var hwnd = p.MainWindowHandle;
                        if (hwnd == IntPtr.Zero) continue;
                        if (IsIconic(hwnd)) ShowWindow(hwnd, 9); // SW_RESTORE
                        SetForegroundWindow(GetLastActivePopup(hwnd));
                        return;
                    }
                    catch (InvalidOperationException) { }
                    catch (System.ComponentModel.Win32Exception) { }
                }
                Thread.Sleep(55);
            }
        }
    }

    [STAThread]
    static int Main(string[] args)
    {
        SetDllDirectory("");
        string data = Path.Combine(Root, "Data");
        if (args.Length != 0)
        {
#if RYN_TEST
            try { RunCapture = new Capture(args); }
            catch { return 2; }
#else
            return 2;
#endif
        }
        try
        {
            string key = @"Local\Zentra.Hub.Community." + WindowsIdentity.GetCurrent().User.Value;
#if RYN_TEST
            key += ".Test." + Root.ToUpperInvariant().GetHashCode().ToString("X");
#endif
            bool first;
            using (var instance = new Mutex(true, key, out first))
            {
                if (!first)
                {
#if RYN_TEST
                    if (RunCapture != null) return 5;
#endif
                    ActivateExisting();
                    return 0;
                }
                Application.EnableVisualStyles();
                Application.SetCompatibleTextRenderingDefault(false);
                Application.SetUnhandledExceptionMode(UnhandledExceptionMode.ThrowException);
                using (var window = new PanoWindow(new Store(data), new Ledger(data), new LocalAuth(Program.Root)))
                {
                    Application.Run(window);
                    return window.ExitCode;
                }
            }
        }
        catch (Exception error)
        {
            ReportFailure(error);
            return 1;
        }
    }

    internal static string WindowsUiLanguage()
    {
#if RYN_TEST
        string test=Environment.GetEnvironmentVariable("ZENTRA_HUB_QA_LANGUAGE");
        if(test=="tr"||test=="en")return test;
#endif
        return CultureInfo.CurrentUICulture.TwoLetterISOLanguageName=="tr"?"tr":"en";
    }
    internal static string Text(string tr, string en) { return WindowsUiLanguage()=="tr"?tr:en; }

    public static void ReportFailure(Exception error)
    {
#if RYN_TEST
        if (RunCapture != null)
        {
            try { File.WriteAllText(RunCapture.PathName + ".error.txt", error.ToString(), Utf8); }
            catch { }
            return;
        }
#endif
        string message = error is WebView2RuntimeNotFoundException ?
            Program.Text("Zentra Hub için Microsoft Edge WebView2 çalışma zamanı gerekiyor.","Zentra Hub requires the Microsoft Edge WebView2 Runtime.") :
            Program.Text("Zentra Hub açılamadı. Uygulamayı yeniden başlatın. Sorun sürerse uygulama dosyalarını ve yerel veri klasörünü kontrol edin.","Zentra Hub could not start. Restart it. If the problem persists, check the application files and the local data folder.");
        MessageBox.Show(message + Program.Text("\n\nHata kodu 0x","\n\nError code 0x") + error.HResult.ToString("X8"), Name,
            MessageBoxButtons.OK, MessageBoxIcon.Warning);
    }

    // The CLI accepts exactly one flat, UTF-8 encoded event. No caller-supplied command
    // or web message can cross this boundary. No store response is printed or logged.
}

internal sealed class PanoWindow : Form
{
    readonly Store store;
    readonly Ledger ledger;
    readonly LocalAuth auth;
    static string DotChatUrl()
    {
        string configured = Environment.GetEnvironmentVariable("ZENTRA_HUB_DOT_URL");
        if (!String.IsNullOrWhiteSpace(configured) &&
            Uri.TryCreate(configured.Trim(), UriKind.Absolute, out Uri target) &&
            target.Scheme == Uri.UriSchemeHttps &&
            String.Equals(target.IdnHost, "chatgpt.com", StringComparison.OrdinalIgnoreCase) &&
            target.IsDefaultPort && String.IsNullOrEmpty(target.UserInfo) &&
            (target.AbsolutePath == "/dots" || target.AbsolutePath == "/dots/"))
        {
            return target.AbsoluteUri;
        }
        return "https://chatgpt.com/";
    }
    CoreWebView2Controller controller;
    CoreWebView2Environment environment;
    bool dirty, closing, confirming, initialNavigation = true;
    public int ExitCode { get; private set; }

    [DllImport("user32.dll")] static extern uint GetDpiForWindow(IntPtr hwnd);
    [DllImport("dwmapi.dll")] static extern int DwmSetWindowAttribute(
        IntPtr hwnd, int attribute, ref int value, int size);
    [StructLayout(LayoutKind.Sequential)]
    struct WindowRect { public int Left, Top, Right, Bottom; }

    public PanoWindow(Store model, Ledger book, LocalAuth account)
    {
        store = model;
        ledger = book;
        auth = account;
        ledger.CatchUp(DateTimeOffset.UtcNow);
        Text = Program.Name;
        Icon = Icon.ExtractAssociatedIcon(Application.ExecutablePath);
        AutoScaleMode = AutoScaleMode.None;
        StartPosition = FormStartPosition.Manual;
        BackColor = Color.FromArgb(24, 29, 36);
#if RYN_TEST
        if (Program.RunCapture != null)
        {
            ShowInTaskbar = false;
            FormBorderStyle = FormBorderStyle.None;
            Bounds = new Rectangle(new Point(-12000,-12000), Program.RunCapture.Size);
            return;
        }
#endif
        Rectangle area = Screen.FromPoint(Cursor.Position).WorkingArea;
        Location = area.Location;
        double scale = GetDpiForWindow(Handle) / 96.0;
        MinimumSize = new Size(Math.Min(area.Width, 760), Math.Min(area.Height, 510));
        int w = (int)(1440 * scale), h = (int)(900 * scale);
        if (area.Width <= w + 32 || area.Height <= h + 32)
        {
            w = Math.Min(w, (int)(area.Width * .90));
            h = Math.Min(h, (int)(area.Height * .90));
            WindowState = FormWindowState.Maximized;
        }
        Bounds = new Rectangle(area.X + (area.Width - w) / 2, area.Y + (area.Height - h) / 2, w, h);
        int tint = ColorTranslator.ToWin32(BackColor), rounded = 2;
        int dark = 1, foreground = ColorTranslator.ToWin32(Color.White);
        DwmSetWindowAttribute(Handle, 20, ref dark, 4);
        DwmSetWindowAttribute(Handle, 35, ref tint, 4);
        DwmSetWindowAttribute(Handle, 36, ref foreground, 4);
        DwmSetWindowAttribute(Handle, 33, ref rounded, 4);
    }

    protected override async void OnShown(EventArgs e)
    {
        base.OnShown(e);
        try
        {
            foreach (string name in new[] { "WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS",
                "WEBVIEW2_USER_DATA_FOLDER", "WEBVIEW2_BROWSER_EXECUTABLE_FOLDER",
                "WEBVIEW2_PIPE_FOR_SCRIPT_DEBUGGER" })
                Environment.SetEnvironmentVariable(name, null, EnvironmentVariableTarget.Process);
            string flags = "--disable-background-networking --disable-component-update --disable-sync " +
                "--disable-domain-reliability --no-first-run --disable-client-side-phishing-detection " +
                "--no-proxy-server --host-resolver-rules=\"MAP * ~NOTFOUND\"";
#if RYN_TEST
            if (Program.RunCapture != null)
                flags += " --disable-backgrounding-occluded-windows --disable-renderer-backgrounding --disable-background-timer-throttling";
#endif
            var locale = Program.Text("tr-TR", "en-US");
            var options = new CoreWebView2EnvironmentOptions(flags, locale) {
                AreBrowserExtensionsEnabled = false, IsCustomCrashReportingEnabled = true
            };
            CoreWebView2Environment.SetLoaderDllFolderPath(AppDomain.CurrentDomain.BaseDirectory);
            environment = await CoreWebView2Environment.CreateAsync(null, Path.Combine(Program.Root, "WebView"), options);
            if (closing) return;
            var parameters = environment.CreateCoreWebView2ControllerOptions();
            parameters.IsInPrivateModeEnabled = true;
            parameters.ScriptLocale = locale;
            var view = await environment.CreateCoreWebView2ControllerAsync(Handle, parameters);
            if (closing) { view.Close(); return; }
            controller = view;
            controller.DefaultBackgroundColor = BackColor;
            controller.AllowExternalDrop = false;
            controller.BoundsMode = CoreWebView2BoundsMode.UseRawPixels;
#if RYN_TEST
            if (Program.RunCapture != null)
            {
                controller.ShouldDetectMonitorScaleChanges = false;
                controller.RasterizationScale = Program.RunCapture.Scale;
            }
#endif
            controller.Bounds = ClientRectangle;
            controller.AcceleratorKeyPressed += Shortcut;
            controller.IsVisible = true;
            var web = controller.CoreWebView2;
            Configure(web);
            using (var stream = typeof(Program).Assembly.GetManifestResourceStream("index.html"))
            using (var reader = new StreamReader(stream, Program.Utf8))
                web.NavigateToString(reader.ReadToEnd().Replace("SYSTEM_UI_LANG", Program.WindowsUiLanguage()));
        }
        catch (Exception error) { Fail(error); }
    }

    void Configure(CoreWebView2 web)
    {
        var settings = web.Settings;
        settings.AreHostObjectsAllowed = false;
        settings.AreBrowserAcceleratorKeysEnabled = false;
        settings.AreDefaultContextMenusEnabled = false;
        settings.AreDefaultScriptDialogsEnabled = false;
        settings.AreDevToolsEnabled = false;
        settings.IsBuiltInErrorPageEnabled = false;
        settings.IsGeneralAutofillEnabled = false;
        settings.IsPasswordAutosaveEnabled = false;
        settings.IsPinchZoomEnabled = false;
        settings.IsStatusBarEnabled = false;
        settings.IsSwipeNavigationEnabled = false;
        settings.IsZoomControlEnabled = false;
        settings.IsWebMessageEnabled = true;
        web.NavigationStarting += (s,a) => {
            // NavigateToString starts as a data URI and commits as about:blank.
            a.Cancel = !initialNavigation || !(a.Uri == "about:blank" ||
                a.Uri.StartsWith("data:text/html", StringComparison.OrdinalIgnoreCase));
            initialNavigation = false;
        };
        web.FrameNavigationStarting += (s,a) => a.Cancel = true;
        web.NewWindowRequested += (s,a) => a.Handled = true;
        web.LaunchingExternalUriScheme += (s,a) => a.Cancel = true;
        web.DownloadStarting += (s,a) => a.Cancel = true;
        web.PermissionRequested += (s,a) => a.State = CoreWebView2PermissionState.Deny;
        web.AddWebResourceRequestedFilter("*", CoreWebView2WebResourceContext.All,
            CoreWebView2WebResourceRequestSourceKinds.All);
        web.WebResourceRequested += (s,a) => {
            a.Response = environment.CreateWebResourceResponse(null, 403, "Forbidden", "");
        };
        web.ProcessFailed += (s,a) => {
            if (a.ProcessFailedKind == CoreWebView2ProcessFailedKind.BrowserProcessExited ||
                a.ProcessFailedKind == CoreWebView2ProcessFailedKind.RenderProcessExited)
                Fail(new InvalidOperationException(a.ProcessFailedKind.ToString()));
        };
        web.WebMessageReceived += Message;
        web.NavigationCompleted += Ready;
    }

    async void Ready(object sender, CoreWebView2NavigationCompletedEventArgs args)
    {
        if (closing || controller == null) return;
        controller.CoreWebView2.NavigationCompleted -= Ready;
        try
        {
            if (!args.IsSuccess) throw new InvalidOperationException(args.WebErrorStatus.ToString());
            if (ContainsFocus) controller.MoveFocus(CoreWebView2MoveFocusReason.Programmatic);
#if RYN_TEST
            if (Program.RunCapture != null)
            {
                await Program.RunCapture.Take(controller.CoreWebView2);
                dirty = false;
                Close();
            }
#else
            await Task.CompletedTask;
#endif
        }
        catch (Exception error) { Fail(error); }
    }

    void Shortcut(object sender, CoreWebView2AcceleratorKeyPressedEventArgs args)
    {
        if (args.KeyEventKind != CoreWebView2KeyEventKind.KeyDown &&
            args.KeyEventKind != CoreWebView2KeyEventKind.SystemKeyDown) return;
        var key = (Keys)args.VirtualKey;
        if (key == Keys.F4 && args.PhysicalKeyStatus.IsMenuKeyDown != 0)
        {
            args.Handled = true;
            if (args.PhysicalKeyStatus.WasKeyDown == 0 && !closing)
                BeginInvoke(new Action(Close));
        }
        else if (key == Keys.F5 || key == Keys.F12 ||
            (key == Keys.R && (ModifierKeys & Keys.Control) != 0))
            args.Handled = true;
    }

    string OpenDot()
    {
        try
        {
#if RYN_TEST
            // Test requests never open the default browser.
            if (Program.RunCapture != null)
            {
                Program.RunCapture.DotOpenCount++;
                if (Program.RunCapture.DotOpenFailure)
                    return Program.Json.Serialize(new { ok = false });
                return Program.Json.Serialize(new { ok = true });
            }
            return Program.Json.Serialize(new { ok = false });
#else
            using (Process.Start(new ProcessStartInfo(DotChatUrl()) { UseShellExecute = true })) { }
            return Program.Json.Serialize(new { ok = true });
#endif
        }
        catch (System.ComponentModel.Win32Exception)
        {
            return Program.Json.Serialize(new { ok = false });
        }
        catch (InvalidOperationException)
        {
            return Program.Json.Serialize(new { ok = false });
        }
    }

    string CopyPointer(Dictionary<string,object> request)
    {
        try
        {
            object value;
            if (request == null || request.Count != 2 || !request.TryGetValue("pointer", out value) ||
                !(value is string)) return Program.Json.Serialize(new { ok = false });
            var text = (string)value;
            if (text.Length < 1 || text.Length > 1400 || text.IndexOfAny(new[] {'\r', '\n', '\0'}) >= 0)
                return Program.Json.Serialize(new { ok = false });
#if RYN_TEST
            // Capture never overwrites the real Windows clipboard.
            if (Program.RunCapture != null) { Program.RunCapture.TestPointer = text; return Program.Json.Serialize(new { ok = true }); }
            return Program.Json.Serialize(new { ok = false });
#else
            Clipboard.SetText(text, TextDataFormat.UnicodeText);
            return Program.Json.Serialize(new { ok = true });
#endif
        }
        catch (System.Runtime.InteropServices.ExternalException) { return Program.Json.Serialize(new { ok = false }); }
        catch (InvalidOperationException) { return Program.Json.Serialize(new { ok = false }); }
    }


    string AgentRequest(Dictionary<string,object> request, string op)
    {
        object verify;
        if(op=="agentApply" && request.TryGetValue("verified",out verify) && Object.Equals(verify,true))
        {
#if RYN_TEST
            // Isolated capture exercises native field requirements without displaying modal UI.
            if(Program.RunCapture==null)
#endif
            if(MessageBox.Show(this, Program.Text("Yalnızca kanıtını kontrol ettiğiniz gelişmeleri eklemeyi onaylıyor musunuz?","Add only the updates whose evidence you have checked?"),
                Program.Name, MessageBoxButtons.YesNo, MessageBoxIcon.Question, MessageBoxDefaultButton.Button2) != DialogResult.Yes)
                { store.HandleAgent(new Dictionary<string,object>{{"op","agentCancel"}},"agentCancel"); return Program.Json.Serialize(new {ok=false,error="Aktarım iptal edildi."}); }
        }
        return store.HandleAgent(request,op);
    }


    static bool Allowed(Dictionary<string,object> request)
    {
        object value;
        if (request == null || !request.TryGetValue("op", out value)) return false;
        switch (value as string)
        {
            case "read": case "saveTask": case "saveNote": case "deleteNote":
            case "backup": case "addProject": case "editProject": return true;
            default: return false;
        }
    }

    void Message(object sender, CoreWebView2WebMessageReceivedEventArgs args)
    {
        if (closing || args.Source != "about:blank") return;
        var web = controller.CoreWebView2;
        if (web.Source != "about:blank") return;
        try
        {
            var message = Program.Json.Deserialize<Dictionary<string,object>>(args.WebMessageAsJson);
            object id, value;
            if (message == null) return;
            if (message.Count == 1 && message.TryGetValue("dirty", out value) && value is bool)
            {
                if (auth.Unlocked) dirty = (bool)value;
                return;
            }
            if (!message.TryGetValue("id", out id) || (!(id is int) && !(id is long)) ||
                !message.TryGetValue("request", out value)) return;
            var request = value as Dictionary<string,object>;
            object op;
            bool openDot = request != null && request.Count == 1 &&
                           request.TryGetValue("op", out op) && (op as string) == "openDot";
            string ledgerOp = request != null && request.TryGetValue("op", out op) ? op as string : null;
            string result = LocalAuth.Allowed(ledgerOp) ? auth.Handle(request) : !auth.Unlocked ? Program.Json.Serialize(new {ok=false,error="Önce yerel oturum açın."}) : openDot ? OpenDot() : (ledgerOp == "agentPreview" || ledgerOp == "agentApply" || ledgerOp == "agentCancel") ? AgentRequest(request, ledgerOp) : ledgerOp == "copyPointer" ? CopyPointer(request) : Ledger.Allowed(ledgerOp) ? ledger.Handle(request, DateTimeOffset.UtcNow) : Manager.Allowed(ledgerOp) ? store.HandleManager(request) : Allowed(request)
                ? store.Handle(Program.Json.Serialize(request))
                : Program.Json.Serialize(new { ok = false, error = "Bu işlem panoda kullanılamıyor." });
            web.PostWebMessageAsJson("{\"id\":" + Program.Json.Serialize(id) + ",\"result\":" + result + "}");
        }
        catch (ArgumentException) { } // Malformed or oversized web message.
        catch (InvalidOperationException) { }
    }

    void Fail(Exception error)
    {
        if (closing) return;
        ExitCode = 1;
        BeginInvoke(new Action(() => {
            if (closing) return;
            Program.ReportFailure(error);
            dirty = false;
            Close();
        }));
    }

    protected override void OnResize(EventArgs e)
    {
        base.OnResize(e);
        if (controller == null || closing) return;
        controller.IsVisible = WindowState != FormWindowState.Minimized;
        if (controller.IsVisible) controller.Bounds = ClientRectangle;
    }

    protected override void OnMove(EventArgs e)
    {
        base.OnMove(e);
        if (controller != null && !closing) controller.NotifyParentWindowPositionChanged();
    }

    protected override void OnGotFocus(EventArgs e)
    {
        base.OnGotFocus(e);
        if (controller != null && !closing) controller.MoveFocus(CoreWebView2MoveFocusReason.Programmatic);
    }

    protected override void WndProc(ref Message msg)
    {
        if (msg.Msg == 0x02E0 && msg.LParam != IntPtr.Zero) // WM_DPICHANGED
        {
            var r = (WindowRect)Marshal.PtrToStructure(msg.LParam, typeof(WindowRect));
            Bounds = Rectangle.FromLTRB(r.Left, r.Top, r.Right, r.Bottom);
            return;
        }
        base.WndProc(ref msg);
    }

    protected override void OnFormClosing(FormClosingEventArgs e)
    {
        if (confirming) { e.Cancel = true; return; }
        if (dirty)
        {
            confirming = true;
            var decision = MessageBox.Show(this, Program.Text("Kaydedilmemiş değişiklikler var. Kaydetmeden kapatmak istiyor musunuz?","There are unsaved changes. Close without saving?"),
                Program.Name, MessageBoxButtons.YesNo, MessageBoxIcon.Warning, MessageBoxDefaultButton.Button2);
            confirming = false;
            if (decision != DialogResult.Yes) { e.Cancel = true; return; }
        }
        base.OnFormClosing(e);
        if (e.Cancel) return;
        closing = true;
        if (controller != null) { controller.Close(); controller = null; }
    }
}

#if RYN_TEST
// Compiled only for isolated tests. No scenario or capture code ships in Zentra Hub.
internal sealed class Capture
{
    public readonly Size Size;
    public readonly double Scale;
    public readonly string PathName;
    readonly string script;
    public int DotOpenCount;
    public string TestPointer;
    public bool DotOpenFailure;

    public Capture(string[] args)
    {
        if ((args.Length != 5 && args.Length != 7) || args[0] != "--capture")
            throw new ArgumentException();
        Size = new Size(int.Parse(args[1], CultureInfo.InvariantCulture),
            int.Parse(args[2], CultureInfo.InvariantCulture));
        Scale = double.Parse(args[3], CultureInfo.InvariantCulture);
        if (Size.Width < 320 || Size.Width > 8192 || Size.Height < 240 ||
            Size.Height > 8192 || (Scale != 1 && Scale != 1.25)) throw new ArgumentException();
        PathName = Path.GetFullPath(args[4]);
        if (args.Length == 7)
        {
            if (args[5] != "--scenario") throw new ArgumentException();
            script = File.ReadAllText(args[6], Program.Utf8);
            DotOpenFailure = Path.GetFileNameWithoutExtension(args[6]) == "dot-failure";
        }
        Directory.CreateDirectory(Path.GetDirectoryName(PathName));
    }

    public async Task Take(CoreWebView2 web)
    {
        await Task.Delay(850);
        if (script != null)
        {
            string expression = @"(() => {
              window.__rynRun = {done:false};
              (async function() {
            " + script + @"
              })().then(value => window.__rynRun = {done:true,value})
                  .catch(e => window.__rynRun = {done:true,error:String(e && e.stack || e)});
              return true;
            })()";
            var accepted = await web.ExecuteScriptAsync(expression);
            if (accepted != "true") throw new InvalidOperationException("Scenario failed to parse");
            var timer = Stopwatch.StartNew();
            while (await web.ExecuteScriptAsync("window.__rynRun.done") != "true")
            {
                if (timer.Elapsed.TotalSeconds >= 45) throw new TimeoutException("Scenario timed out");
                await Task.Delay(60);
            }
            string problem = await web.ExecuteScriptAsync("window.__rynRun.error || null");
            if (problem != "null") throw new InvalidOperationException(problem);
            string json = await web.ExecuteScriptAsync("window.__rynRun.value");
            File.WriteAllText(PathName + ".json", json, Program.Utf8);
            if (TestPointer != null) File.WriteAllText(PathName + ".pointer.txt", TestPointer, Program.Utf8);
            if (DotOpenCount != 0) File.WriteAllText(PathName + ".dot-count.txt", DotOpenCount.ToString(CultureInfo.InvariantCulture), Program.Utf8);
            await Task.Delay(450);
        }
        using (var file = new FileStream(PathName, FileMode.Create, FileAccess.Write, FileShare.None))
            await web.CapturePreviewAsync(CoreWebView2CapturePreviewImageFormat.Png, file);
    }
}
#endif
