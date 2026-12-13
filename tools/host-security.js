// Read-only Windows diagnostics served to the extension over loopback.
const http = require("node:http");
const { execFile } = require("node:child_process");
const { randomBytes, timingSafeEqual } = require("node:crypto");

if (process.platform !== "win32") {
  console.error("The host security collector requires Windows.");
  process.exit(1);
}

const port = 8766;
const token = randomBytes(24).toString("hex");
const expected = Buffer.from("Bearer " + token);
const script = String.raw`
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
$os = Get-CimInstance Win32_OperatingSystem -ErrorAction SilentlyContinue
$defender = Get-MpComputerStatus -ErrorAction SilentlyContinue
$firewall = @(Get-NetFirewallProfile -ErrorAction SilentlyContinue | Select-Object Name, Enabled)
$secureBoot = $null
try { $secureBoot = Confirm-SecureBootUEFI -ErrorAction Stop } catch {}
$processes = @(Get-Process -ErrorAction SilentlyContinue | Sort-Object WorkingSet64 -Descending)
[pscustomobject]@{
  version = 1
  os = $os.Caption
  build = $os.BuildNumber
  secureBoot = $secureBoot
  antivirus = if ($defender) { $defender.AntivirusEnabled } else { $null }
  realtime = if ($defender) { $defender.RealTimeProtectionEnabled } else { $null }
  firewall = $firewall
  processCount = $processes.Count
  processes = @($processes | Select-Object -First 100 Id, ProcessName, @{Name='Memory';Expression={$_.WorkingSet64}})
} | ConvertTo-Json -Depth 4 -Compress
`;
let pending;
let cached;
let checkedAt = 0;
function snapshot() {
  if (cached && Date.now() - checkedAt < 10000) return Promise.resolve(cached);
  if (pending) return pending;
  pending = new Promise((resolve, reject) => {
    execFile("powershell.exe", ["-NoLogo", "-NoProfile", "-NonInteractive", "-Command", script],
      {windowsHide:true, timeout:25000, maxBuffer:512000}, (error, stdout) => {
        if (error) return reject(error);
        try {
          cached = {...JSON.parse(stdout), checkedAt:Date.now()};
          checkedAt = cached.checkedAt;
          resolve(cached);
        } catch (parseError) { reject(parseError); }
      });
  }).finally(() => { pending = null; });
  return pending;
}

const server = http.createServer(async (req, res) => {
  const origin = req.headers.origin;
  if (req.headers.host !== "127.0.0.1:" + port ||
      (origin && !/^chrome-extension:\/\/[a-p]{32}$/.test(origin))) {
    res.writeHead(403).end();
    return;
  }
  if (req.url !== "/status") { res.writeHead(404).end(); return; }
  if (origin) {
    res.setHeader("Access-Control-Allow-Origin", origin);
    res.setHeader("Vary", "Origin");
  }
  if (req.method === "OPTIONS") {
    res.writeHead(204, {"Access-Control-Allow-Methods":"GET", "Access-Control-Allow-Headers":"Authorization"}).end();
    return;
  }
  if (req.method !== "GET") { res.writeHead(405).end(); return; }
  const actual = Buffer.from(req.headers.authorization || "");
  if (actual.length !== expected.length || !timingSafeEqual(actual, expected)) {
    res.writeHead(401).end();
    return;
  }
  try {
    const body = JSON.stringify(await snapshot());
    res.writeHead(200, {"Content-Type":"application/json; charset=utf-8", "Cache-Control":"no-store"}).end(body);
  } catch {
    res.writeHead(503, {"Cache-Control":"no-store"}).end();
  }
});
server.on("error", error => { console.error(error.message); process.exitCode = 1; });
server.listen(port, "127.0.0.1", () => {
  console.log("Host security collector: http://127.0.0.1:" + port + "/status");
  console.log("Connection key: " + token);
});
