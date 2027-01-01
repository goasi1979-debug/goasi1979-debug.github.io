using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.IO.Ports;
using System.Net;
using System.Net.Sockets;
using System.Reflection;
using System.Text;
using System.Threading;
using System.Windows.Forms;
using System.Security.Principal;

[assembly: AssemblyTitle("OE5GTE MORSE TRAINER")]
[assembly: AssemblyProduct("OE5GTE MORSE TRAINER")]
[assembly: AssemblyVersion("1.8.0.0")]
[assembly: AssemblyFileVersion("1.8.0.0")]

// Dependency-free local launcher for Windows .NET Framework 4.x.
internal sealed class Trainer : IDisposable
{
    readonly string token = Guid.NewGuid().ToString("N");
    readonly byte[] html;
    readonly object serialLock = new object();
    readonly Stopwatch clock = Stopwatch.StartNew();
    readonly Queue<string> edges = new Queue<string>();
    TcpListener server;
    SerialPort serial;
    string serialError = "";
    bool dit, dah;
    volatile bool running = true;
    long seq;
    public string Url { get; private set; }
    public Trainer()
    {
        using (Stream s = Assembly.GetExecutingAssembly().GetManifestResourceStream("Trainer.html"))
        using (MemoryStream m = new MemoryStream()) { s.CopyTo(m); html = m.ToArray(); }
        server = new TcpListener(IPAddress.Loopback, 48325);
        try { server.Start(); }
        catch (SocketException) { server = new TcpListener(IPAddress.Loopback, 0); server.Start(); }
        Url = "http://127.0.0.1:" + ((IPEndPoint)server.LocalEndpoint).Port + "/" + token + "/";
        Thread listener = new Thread(Listen); listener.IsBackground = true; listener.Start();
        Thread monitor = new Thread(Monitor); monitor.IsBackground = true; monitor.Start();
    }
    void Listen()
    {
        while (running)
        {
            try {
                TcpClient client = server.AcceptTcpClient();
                ThreadPool.QueueUserWorkItem(delegate { Handle(client); });
            } catch (SocketException) { if (!running) return; }
            catch (ObjectDisposedException) { return; }
        }
    }
    static string Json(string s)
    {
        StringBuilder b = new StringBuilder("\"");
        foreach (char c in s ?? "") {
            if (c == '"' || c == '\\') b.Append('\\').Append(c);
            else if (c < 32 || c > 126) b.Append("\\u").Append(((int)c).ToString("x4"));
            else b.Append(c);
        }
        return b.Append('"').ToString();
    }
    static string Bool(bool b) { return b ? "true" : "false"; }
    void Reply(NetworkStream s, int code, string mime, byte[] body)
    {
        string header = "HTTP/1.1 " + code + (code == 200 ? " OK" : " Error") +
            "\r\nContent-Type: " + mime + "\r\nContent-Length: " + body.Length +
            "\r\nConnection: close\r\nCache-Control: no-store\r\nX-Content-Type-Options: nosniff\r\n" +
            "Referrer-Policy: no-referrer\r\nContent-Security-Policy: default-src 'self'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; connect-src 'self'; img-src 'self' data:; frame-ancestors 'none'\r\n\r\n";
        byte[] head = Encoding.ASCII.GetBytes(header);
        s.Write(head, 0, head.Length); s.Write(body, 0, body.Length);
    }
    void Reply(NetworkStream s, int code, string body) { Reply(s, code, "application/json; charset=utf-8", Encoding.UTF8.GetBytes(body)); }
    void Handle(TcpClient client)
    {
        using (client) {
            try {
                client.ReceiveTimeout = 2500; client.SendTimeout = 2500;
                NetworkStream s = client.GetStream();
                string header = "";
                while (!header.EndsWith("\r\n\r\n") && header.Length < 8192) {
                    int c = s.ReadByte(); if(c < 0) return; header += (char)c;
                }
                string[] lines = header.Split(new string[] {"\r\n"}, StringSplitOptions.None);
                string[] first = lines[0].Split(' ');
                if (first.Length < 3) return;
                string method = first[0], path = first[1];
                string expectedHost = "127.0.0.1:" + ((IPEndPoint)server.LocalEndpoint).Port;
                bool hostOK = false, api = false;
                foreach (string line in lines) {
                    if (line.Equals("Host: " + expectedHost, StringComparison.OrdinalIgnoreCase)) hostOK = true;
                    if (line.Equals("X-OE5GTE: trainer", StringComparison.OrdinalIgnoreCase)) api = true;
                }
                if (!hostOK || !path.StartsWith("/" + token + "/", StringComparison.Ordinal)) {
                    Reply(s, 403, "{\"error\":\"Zugriff verweigert\"}"); return;
                }
                string relative = path.Substring(token.Length+2);
                if (method == "GET" && relative == "") { Reply(s, 200, "text/html; charset=utf-8", html); return; }
                if (method != "POST" || !api) { Reply(s, 404, "{}"); return; }
                if (relative == "ports") {
                    List<string> list = new List<string>();
                    foreach (string port in SerialPort.GetPortNames()) list.Add(Json(port));
                    Reply(s,200,"{\"ports\":["+String.Join(",",list.ToArray())+"]}"); return;
                }
                if (relative.StartsWith("open?port=")) {
                    string port = Uri.UnescapeDataString(relative.Substring(10));
                    bool exists = false;
                    foreach (string candidate in SerialPort.GetPortNames())
                        if (String.Equals(port,candidate,StringComparison.OrdinalIgnoreCase)) exists=true;
                    if (!exists) { Reply(s,400,"{\"error\":\"COM-Port nicht gefunden\"}"); return; }
                    lock(serialLock) {
                        CloseSerial();
                        SerialPort next = null;
                        try {
                            next = new SerialPort(port,9600,Parity.None,8,StopBits.One);
                            next.Handshake = Handshake.None;
                            next.DtrEnable = false; next.RtsEnable = false;
                            next.Open(); serial = next; serialError = "";
                            dit = serial.CtsHolding; dah = serial.DsrHolding;
                            edges.Clear(); seq = 0;
                        } catch(Exception e) { if (next != null) next.Dispose(); serial = null; serialError = e.Message; }
                        Reply(s,200,Snapshot());
                    }
                    return;
                }
                if (relative == "state") { lock(serialLock) { Reply(s,200,Snapshot()); } return; }
                if (relative == "close") { lock(serialLock) { CloseSerial(); } Reply(s,200,"{}"); return; }
                if (relative == "exit") { Reply(s,200,"{}"); new Thread(delegate(){Thread.Sleep(250); Application.Exit();}).Start(); return; }
                Reply(s,404,"{}");
            } catch (Exception) { /* closed connections and malformed requests are ignored */ }
        }
    }
    string Snapshot()
    {
        string result = "{\"connected\":"+Bool(serial != null)+",\"dit\":"+Bool(dit)+",\"dah\":"+Bool(dah)+
            ",\"error\":"+Json(serialError)+",\"events\":["+String.Join(",",edges.ToArray())+"]}";
        edges.Clear(); return result;
    }
    void Monitor()
    {
        while(running) {
            lock(serialLock) {
                if(serial != null) {
                    try {
                        bool d=serial.CtsHolding, a=serial.DsrHolding;
                        if(d!=dit || a!=dah) {
                            dit=d; dah=a; seq++;
                            edges.Enqueue("{\"t\":"+clock.ElapsedMilliseconds+",\"seq\":"+seq+",\"dit\":"+Bool(d)+",\"dah\":"+Bool(a)+"}");
                            while(edges.Count>256) edges.Dequeue();
                        }
                    } catch(Exception e) { CloseSerial(); serialError=e.Message; }
                }
            }
            Thread.Sleep(2);
        }
    }
    void CloseSerial()
    {
        if(serial!=null) { try { serial.Dispose(); } catch {} serial=null; }
        edges.Clear(); dit=false; dah=false; serialError="";
    }
    public void Dispose()
    {
        running=false;
        try { server.Stop(); } catch {}
        lock(serialLock) CloseSerial();
    }
    static void Open(string url) {
        try {
            // Default browser; no browser flags or external dependencies.
            Process.Start(new ProcessStartInfo(url) { UseShellExecute=true });
        } catch(Exception e) { MessageBox.Show("Bitte im Browser öffnen:\n"+url+"\n"+e.Message, "OE5GTE MORSE TRAINER"); }
    }
    [STAThread] static void Main()
    {
        Application.EnableVisualStyles();
        Application.SetCompatibleTextRenderingDefault(false);
        try {
            string identity = WindowsIdentity.GetCurrent().User.Value;
            string name = @"Local\OE5GTE_MORSE_TRAINER_1_6_" + identity;
            bool first;
            using (Mutex instance = new Mutex(true, name, out first)) {
                if (!first) {
                    // A second desktop click reopens the existing browser URL instead of
                    // creating another server/port (and a different browser data origin).
                    for (int attempt=0; attempt<12; attempt++) {
                        try {
                            using (EventWaitHandle signal = EventWaitHandle.OpenExisting(name+"_open")) {
                                signal.Set(); return;
                            }
                        } catch (WaitHandleCannotBeOpenedException) { Thread.Sleep(125); }
                    }
                    MessageBox.Show("Der Trainer läuft bereits. Öffne ihn über das Symbol im Infobereich.", "OE5GTE MORSE TRAINER");
                    return;
                }
                try {
                    using (EventWaitHandle reopen = new EventWaitHandle(false, EventResetMode.AutoReset, name+"_open"))
                    using (Trainer app = new Trainer())
                    using (NotifyIcon tray = new NotifyIcon())
                    using (Icon appIcon = Icon.ExtractAssociatedIcon(Application.ExecutablePath))
                    using (System.Windows.Forms.Timer timer = new System.Windows.Forms.Timer()) {
                        ContextMenuStrip menu = new ContextMenuStrip();
                        menu.Items.Add("Trainer öffnen", null, delegate { Open(app.Url); });
                        menu.Items.Add("Beenden", null, delegate { Application.Exit(); });
                        tray.Icon = appIcon ?? SystemIcons.Application;
                        tray.Text = "OE5GTE MORSE TRAINER";
                        tray.ContextMenuStrip = menu;
                        tray.DoubleClick += delegate { Open(app.Url); };
                        tray.Visible = true;
                        timer.Interval = 250;
                        timer.Tick += delegate { if(reopen.WaitOne(0)) Open(app.Url); };
                        timer.Start();
                        Open(app.Url);
                        Application.Run();
                        timer.Stop();
                        tray.Visible=false;
                    }
                } finally { instance.ReleaseMutex(); }
            }
        } catch(Exception e) { MessageBox.Show(e.Message,"OE5GTE MORSE TRAINER – Fehler"); }
    }
}
