using System;
using System.Drawing;
using System.IO;
using System.Threading.Tasks;
using System.Windows.Forms;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

namespace CueLoom
{
    internal static class Program
    {
        [STAThread]
        static int Main(string[] args)
        {
            Application.EnableVisualStyles();
            Application.SetCompatibleTextRenderingDefault(false);
            using (var studio = new Studio(Array.IndexOf(args, "--smoke-test") >= 0))
            {
                Application.Run(studio);
                return studio.Result;
            }
        }
    }

    internal sealed class Studio : Form
    {
        const string Host = "cueloom.example";
        const string Home = "https://" + Host + "/index.html";
        readonly WebView2 editor = new WebView2 { Dock = DockStyle.Fill, AllowExternalDrop = false };
        readonly bool smokeTest;
        bool checkingClose;
        bool allowClose;
        internal int Result { get; private set; }

        public Studio(bool smoke)
        {
            smokeTest = smoke;
            Result = smoke ? 1 : 0;
            Text = "CueLoom · Subtitle studio";
            Icon = System.Drawing.Icon.ExtractAssociatedIcon(Application.ExecutablePath);
            MinimumSize = new Size(430, 540);
            Size = new Size(1280, 920);
            StartPosition = FormStartPosition.CenterScreen;
            Controls.Add(editor);
            Shown += async (_, __) => await StartEditor();
            FormClosing += ConfirmClose;
        }

        async Task StartEditor()
        {
            try
            {
                var web = Path.Combine(AppDomain.CurrentDomain.BaseDirectory, "web");
                if (!File.Exists(Path.Combine(web, "index.html")))
                    throw new FileNotFoundException("Extract the entire ZIP before opening CueLoom.");
                var profile = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
                                           "CueLoom", smokeTest ? "TestProfile" : "WebView");
                var environment = await CoreWebView2Environment.CreateAsync(null, profile);
                await editor.EnsureCoreWebView2Async(environment);
                var core = editor.CoreWebView2;
                core.SetVirtualHostNameToFolderMapping(Host, web, CoreWebView2HostResourceAccessKind.Deny);
                core.Settings.AreHostObjectsAllowed = false;
                core.Settings.IsWebMessageEnabled = false;
                core.Settings.IsStatusBarEnabled = false;
                core.Settings.IsZoomControlEnabled = true;
                core.NewWindowRequested += (_, e) => e.Handled = true;
                core.NavigationStarting += (_, e) => e.Cancel = e.Uri != Home;
                core.PermissionRequested += (_, e) => e.State = CoreWebView2PermissionState.Deny;
                core.NavigationCompleted += async (_, e) =>
                {
                    try
                    {
                        if (!e.IsSuccess) throw new InvalidOperationException("Could not open the local editor.");
                        if (!smokeTest) return;
                        var result = await core.ExecuteScriptAsync(
                            "document.querySelectorAll('.cue').length === 6 && !document.getElementById('ai').hidden && " +
                            "document.querySelector('#caption').textContent.includes('sunrise') && typeof Worker === 'function'");
                        if (result != "true") throw new InvalidOperationException("Editor did not initialize.");
                        if (Environment.GetEnvironmentVariable("CUELOOM_TEST_MODEL") == "1")
                            await CheckModel(core);
                        Result = 0;
                        Close();
                    }
                    catch (Exception error) { Fail(error); }
                };
                core.Navigate(Home);
            }
            catch (Exception error) { Fail(error); }
        }

        // Exercise module workers, model downloads and WASM on the local virtual host.
        // Only runs against the bundled example in the isolated CI test profile.
        static async Task CheckModel(CoreWebView2 core)
        {
            await core.ExecuteScriptAsync(
                "document.getElementById('ai').click();" +
                "document.getElementById('aiPair').value='en-fr';" +
                "document.getElementById('aiRun').click();");
            for (int i = 0; i < 180; i++)
            {
                await Task.Delay(1000);
                if (await core.ExecuteScriptAsync("document.getElementById('aiCancel').hidden") != "true")
                    continue;
                string done = await core.ExecuteScriptAsync(
                    "!document.getElementById('aiApply').hidden && " +
                    "document.getElementById('aiPreview').children.length === 6");
                if (done == "true") return;
                var reason = await core.ExecuteScriptAsync("document.getElementById('aiStatus').textContent");
                throw new InvalidOperationException("Desktop translation failed. " + reason);
            }
            throw new TimeoutException("Desktop translation timed out.");
        }

        async void ConfirmClose(object sender, FormClosingEventArgs args)
        {
            if (smokeTest || allowClose || editor.CoreWebView2 == null) return;
            args.Cancel = true;
            if (checkingClose) return;
            checkingClose = true;
            bool dirty = true;
            try
            {
                dirty = await editor.CoreWebView2.ExecuteScriptAsync(
                    "typeof window.cueLoomDirty !== 'function' || window.cueLoomDirty()") != "false";
            }
            catch (Exception) { /* A crashed web view cannot confirm the project was saved. */ }
            checkingClose = false;
            if (!dirty || MessageBox.Show(this, "Close and discard unsaved subtitles?", "CueLoom",
                MessageBoxButtons.YesNo, MessageBoxIcon.Warning, MessageBoxDefaultButton.Button2) == DialogResult.Yes)
            {
                allowClose = true;
                BeginInvoke(new Action(Close));
            }
        }

        void Fail(Exception error)
        {
            Result = 1;
            allowClose = true;
            if (smokeTest) File.WriteAllText("smoke-test-error.txt", error.ToString());
            else MessageBox.Show(this, error.Message + "\n\nCueLoom requires Microsoft Edge WebView2 Runtime.",
                                 "Unable to start CueLoom", MessageBoxButtons.OK, MessageBoxIcon.Error);
            Close();
        }
    }
}
