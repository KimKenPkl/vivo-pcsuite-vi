using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.IO.Compression;
using System.Reflection;
using System.Security.Cryptography;
using System.Text;
using System.Threading.Tasks;
using System.Windows.Forms;

[assembly: AssemblyTitle("Bộ Việt hoá vivo Suite")]
[assembly: AssemblyDescription("Bộ vá giao diện tiếng Việt. Không bao gồm bộ cài vivo.")]
[assembly: AssemblyCompany("KimKen - Thầy Hoá Gia Lai")]
[assembly: AssemblyProduct("Vivo Suite Việt hoá")]
[assembly: AssemblyVersion("2.0.0.0")]
[assembly: AssemblyFileVersion("2.0.0.0")]

internal static class Program
{
    internal const string Version = "2.0.0";
    internal static readonly string PowerShell = Path.Combine(
        Environment.GetFolderPath(Environment.SpecialFolder.System), @"WindowsPowerShell\v1.0\powershell.exe");

    [STAThread]
    private static int Main(string[] args)
    {
        try
        {
            if (args.Length == 1 && args[0] == "--self-test")
            {
                // Chỉ kiểm tài nguyên nhúng. Không giải nén, chạy script hay sửa bản cài.
                Payload.ReadAndVerify();
                return 0;
            }
            if (args.Length != 0) return 2;
            Application.EnableVisualStyles();
            Application.SetCompatibleTextRenderingDefault(false);
            Application.Run(new InstallerWindow());
            return 0;
        }
        catch (Exception ex)
        {
            if (args.Length == 0) MessageBox.Show(ex.Message, "Không thể mở bộ Việt hoá", MessageBoxButtons.OK, MessageBoxIcon.Error);
            return 1;
        }
    }

    internal static string Quote(string value)
    {
        if (value.IndexOfAny(new[] { '"', '\r', '\n', '\0' }) >= 0) throw new ArgumentException("Đường dẫn không hợp lệ.");
        return "\"" + value.TrimEnd('\\') + "\"";
    }
}

internal static class Payload
{
    private static string Hash(byte[] data)
    {
        using (var sha = SHA256.Create()) return BitConverter.ToString(sha.ComputeHash(data)).Replace("-", "").ToLowerInvariant();
    }

    internal static Dictionary<string, byte[]> ReadAndVerify()
    {
        var files = new Dictionary<string, byte[]>(StringComparer.OrdinalIgnoreCase);
        long total = 0;
        using (var input = Assembly.GetExecutingAssembly().GetManifestResourceStream("VivoPayload.zip"))
        {
            if (input == null) throw new InvalidDataException("Thiếu gói mã nguồn nhúng.");
            using (var zip = new ZipArchive(input, ZipArchiveMode.Read))
            {
                foreach (var entry in zip.Entries)
                {
                    var name = entry.FullName;
                    if (!SafeName(name) || files.ContainsKey(name) || entry.Length > 20 * 1024 * 1024 ||
                        (total += entry.Length) > 40 * 1024 * 1024)
                        throw new InvalidDataException("Gói nhúng không hợp lệ.");
                    using (var src = entry.Open())
                    using (var dst = new MemoryStream())
                    {
                        src.CopyTo(dst);
                        var bytes = dst.ToArray();
                        if (bytes.LongLength != entry.Length) throw new InvalidDataException("Gói nhúng bị cắt cụt.");
                        files.Add(name, bytes);
                    }
                }
            }
        }
        byte[] manifest;
        if (!files.TryGetValue("payload.sha256", out manifest)) throw new InvalidDataException("Thiếu danh mục SHA-256.");
        var seen = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
        foreach (var row in new UTF8Encoding(false, true).GetString(manifest).Split('\n'))
        {
            if (row.Length == 0) continue;
            var pair = row.TrimEnd('\r').Split('\t');
            byte[] content;
            if (pair.Length != 2 || pair[0].Length != 64 || pair[1] == "payload.sha256" ||
                !seen.Add(pair[1]) || !files.TryGetValue(pair[1], out content) || Hash(content) != pair[0])
                throw new InvalidDataException("Tệp nhúng không khớp SHA-256.");
        }
        if (seen.Count != files.Count - 1 || !files.ContainsKey("scripts/run_patch.ps1") ||
            !files.ContainsKey("docs/CAI-DAT.md") || !files.ContainsKey("docs/CAP-NHAT.md"))
            throw new InvalidDataException("Gói cài thiếu tệp bắt buộc.");
        return files;
    }

    private static bool SafeName(string name)
    {
        if (String.IsNullOrWhiteSpace(name) || Path.IsPathRooted(name) || name.IndexOf('\\') >= 0 || name.IndexOf(':') >= 0) return false;
        foreach (var part in name.Split('/'))
            if (part.Length == 0 || part == "." || part == ".." || part.EndsWith(".") || part.EndsWith(" ")) return false;
        var ext = Path.GetExtension(name).ToLowerInvariant();
        return ext == ".js" || ext == ".json" || ext == ".ps1" || ext == ".bat" || ext == ".md" ||
               ext == ".yml" || ext == ".sha256" || name == "LICENSE" ||
               name == ".gitignore" || name == ".editorconfig";
    }

    private static void RejectReparse(string path)
    {
        var cursor = new DirectoryInfo(path);
        while (cursor != null)
        {
            if (cursor.Exists && (cursor.Attributes & FileAttributes.ReparsePoint) != 0)
                throw new IOException("Không giải nén qua thư mục liên kết.");
            cursor = cursor.Parent;
        }
    }

    internal static string Extract()
    {
        var files = ReadAndVerify();
        var parent = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ProgramFiles), "VivoSuiteViPatch");
        RejectReparse(parent);
        Directory.CreateDirectory(parent);
        // Mỗi lần chạy dùng một bộ mã nguồn riêng, không ghi đè script đang được dùng.
        var root = Path.Combine(parent, Program.Version + "-" + Guid.NewGuid().ToString("N"));
        Directory.CreateDirectory(root);
        var completed = false;
        try
        {
            foreach (var file in files)
            {
                var destination = Path.GetFullPath(Path.Combine(root, file.Key.Replace('/', Path.DirectorySeparatorChar)));
                if (!destination.StartsWith(root + Path.DirectorySeparatorChar, StringComparison.OrdinalIgnoreCase))
                    throw new IOException("Đường dẫn giải nén vượt phạm vi.");
                Directory.CreateDirectory(Path.GetDirectoryName(destination));
                using (var stream = new FileStream(destination, FileMode.CreateNew, FileAccess.Write, FileShare.None))
                    stream.Write(file.Value, 0, file.Value.Length);
            }
            completed = true;
            return root;
        }
        finally
        {
            // Chỉ xoá thư mục GUID vừa tạo trong lần gọi này.
            if (!completed && Directory.Exists(root)) Directory.Delete(root, true);
        }
    }
}

internal sealed class InstallerWindow : Form
{
    private readonly TextBox installPath = new TextBox();
    private readonly TextBox log = new TextBox();
    private readonly Label state = new Label();
    private readonly Button apply = new Button();
    private readonly Button verify = new Button();
    private readonly Button restore = new Button();
    private readonly Button guide = new Button();
    private readonly Button browse = new Button();
    private string payload;
    private bool busy;

    internal InstallerWindow()
    {
        Text = "Bộ Việt hoá vivo Suite " + Program.Version;
        Font = new Font("Segoe UI", 10);
        Size = new Size(850, 650);
        MinimumSize = new Size(760, 560);
        StartPosition = FormStartPosition.CenterScreen;
        var layout = new TableLayoutPanel { Dock = DockStyle.Fill, Padding = new Padding(18), ColumnCount = 1, RowCount = 6 };
        layout.RowStyles.Add(new RowStyle(SizeType.Absolute, 95));
        layout.RowStyles.Add(new RowStyle(SizeType.Absolute, 45));
        layout.RowStyles.Add(new RowStyle(SizeType.Absolute, 65));
        layout.RowStyles.Add(new RowStyle(SizeType.Absolute, 45));
        layout.RowStyles.Add(new RowStyle(SizeType.Percent, 100));
        layout.RowStyles.Add(new RowStyle(SizeType.Absolute, 35));
        Controls.Add(layout);
        var intro = new Label {
            Dock = DockStyle.Fill,
            Text = "VIỆT HOÁ TOÀN BỘ VIVO SUITE\r\nApp chính · Chiếu màn hình / PC Mode / Camera · PC từ xa · VClaw AI\r\nCần cài sẵn vivo PC Suite 7.0.6. Đây là bộ vá, không phải bộ cài vivo.",
            AutoSize = false
        };
        layout.Controls.Add(intro, 0, 0);
        var picker = new TableLayoutPanel { Dock = DockStyle.Fill, ColumnCount = 2 };
        picker.ColumnStyles.Add(new ColumnStyle(SizeType.Percent, 100));
        picker.ColumnStyles.Add(new ColumnStyle(SizeType.Absolute, 110));
        installPath.Text = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ProgramFilesX86), "pcsuite");
        installPath.Dock = DockStyle.Fill;
        browse.Text = "Chọn thư mục";
        browse.Dock = DockStyle.Fill;
        browse.Click += delegate {
            using (var dialog = new FolderBrowserDialog { Description = "Chọn thư mục có pcsuite.exe", SelectedPath = installPath.Text })
                if (dialog.ShowDialog(this) == DialogResult.OK) installPath.Text = dialog.SelectedPath;
        };
        picker.Controls.Add(installPath, 0, 0);
        picker.Controls.Add(browse, 1, 0);
        layout.Controls.Add(picker, 0, 1);
        layout.Controls.Add(new Label {
            Dock = DockStyle.Fill,
            Text = "Cập nhật: bộ cài KHÔNG tự tắt cập nhật hoặc thêm tác vụ nền.\r\nCập nhật vivo có thể ghi đè bản dịch. Bản mới chưa hỗ trợ sẽ được từ chối vá.\r\nHãy lưu công việc trước khi cài; các cửa sổ vivo sẽ được đóng."
        }, 0, 2);
        var actions = new FlowLayoutPanel { Dock = DockStyle.Fill, WrapContents = false };
        Configure(apply, "Cài Việt hoá", "All");
        Configure(verify, "Kiểm tra", "Verify");
        Configure(restore, "Khôi phục gốc", "Restore");
        guide.Text = "Hướng dẫn";
        guide.AutoSize = true;
        guide.Click += delegate {
            try {
                EnsurePayload();
                Process.Start(Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.System), "notepad.exe"),
                    Program.Quote(Path.Combine(payload, "docs", "CAI-DAT.md")));
            } catch (Exception ex) { Report(ex.Message); }
        };
        actions.Controls.AddRange(new Control[] { apply, verify, restore, guide });
        layout.Controls.Add(actions, 0, 3);
        log.Multiline = true;
        log.ReadOnly = true;
        log.ScrollBars = ScrollBars.Both;
        log.WordWrap = false;
        log.Dock = DockStyle.Fill;
        log.Font = new Font("Consolas", 9);
        layout.Controls.Add(log, 0, 4);
        state.Text = "Sẵn sàng. Không thay đổi xác thực, mật khẩu hoặc quyền điều khiển từ xa.";
        state.Dock = DockStyle.Fill;
        layout.Controls.Add(state, 0, 5);
        FormClosing += delegate(object sender, FormClosingEventArgs e) {
            if (busy) { e.Cancel = true; Report("Đang xử lý. Vui lòng chờ để tránh ngắt bản vá."); }
        };
    }

    private void Configure(Button button, string text, string mode)
    {
        button.Text = text;
        button.AutoSize = true;
        button.Click += async delegate { await RunMode(mode); };
    }

    private void EnsurePayload()
    {
        if (payload == null) payload = Payload.Extract();
    }

    private void Report(string text)
    {
        if (IsDisposed || String.IsNullOrEmpty(text)) return;
        if (InvokeRequired) { BeginInvoke((Action<string>)Report, text); return; }
        log.AppendText(text + Environment.NewLine);
    }

    private async Task RunMode(string mode)
    {
        if (busy) return;
        try
        {
            var target = Path.GetFullPath(installPath.Text.Trim());
            if (!File.Exists(Path.Combine(target, "pcsuite.exe")) || !File.Exists(Path.Combine(target, @"resources\app.asar")))
                throw new IOException("Không tìm thấy vivo PC Suite trong thư mục đã chọn.");
            Program.Quote(target);
            if (mode != "Verify" && MessageBox.Show(this,
                mode == "Restore" ? "Khôi phục bản gốc đã sao lưu? Các cửa sổ vivo sẽ được đóng." :
                "Đã lưu công việc trong vivo Suite chưa?\r\nBộ cài sẽ đóng cửa sổ vivo và sao lưu trước khi vá. Không tự tắt cập nhật.",
                Text, MessageBoxButtons.YesNo, MessageBoxIcon.Question) != DialogResult.Yes) return;
            EnsurePayload();
            busy = true;
            foreach (var button in new[] { apply, verify, restore, guide, browse }) button.Enabled = false;
            installPath.Enabled = false;
            state.Text = "Đang xử lý…";
            Report("Chế độ: " + mode + ". Mã nguồn hỗ trợ: " + payload);
            var info = new ProcessStartInfo {
                FileName = Program.PowerShell,
                Arguments = "-NoProfile -ExecutionPolicy Bypass -File " + Program.Quote(Path.Combine(payload, "scripts", "run_patch.ps1")) +
                    " -Mode " + mode + " -InstallDir " + Program.Quote(target) + " -Silent",
                WorkingDirectory = payload,
                UseShellExecute = false,
                CreateNoWindow = true,
                RedirectStandardOutput = true,
                RedirectStandardError = true,
                StandardOutputEncoding = Encoding.UTF8,
                StandardErrorEncoding = Encoding.UTF8
            };
            int code = await Task.Run(() => {
                using (var process = new Process { StartInfo = info }) {
                    process.OutputDataReceived += delegate(object sender, DataReceivedEventArgs e) { Report(e.Data); };
                    process.ErrorDataReceived += delegate(object sender, DataReceivedEventArgs e) { Report(e.Data); };
                    if (!process.Start()) throw new IOException("Không khởi động được trình vá.");
                    process.BeginOutputReadLine();
                    process.BeginErrorReadLine();
                    process.WaitForExit();
                    return process.ExitCode;
                }
            });
            state.Text = code == 0 ? "Hoàn tất. Có thể mở lại vivo Suite từ biểu tượng bình thường." :
                "Chưa hoàn tất — xem thông báo bên trên. Mã lỗi: " + code;
            Report(state.Text);
        }
        catch (Exception ex)
        {
            state.Text = "Không hoàn tất. Không nên thử bỏ qua cảnh báo.";
            Report(ex.Message);
        }
        finally
        {
            busy = false;
            foreach (var button in new[] { apply, verify, restore, guide, browse }) button.Enabled = true;
            installPath.Enabled = true;
        }
    }
}
