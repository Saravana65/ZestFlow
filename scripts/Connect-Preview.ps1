# Run on the staging laptop with one authorized Android device attached.
param([string]$Apk)
$ErrorActionPreference = "Stop"
$adb = Join-Path $env:LOCALAPPDATA "Android\Sdk\platform-tools\adb.exe"
if (!(Test-Path $adb)) { $adb = (Get-Command adb.exe).Source }
$ca = Join-Path $PSScriptRoot "../frontend-mobile/plugins/usb_ca.pem"
@'
import ssl, sys, http.client
ctx = ssl.create_default_context(cafile=sys.argv[1])
conn = http.client.HTTPSConnection("localhost", 8443, context=ctx, timeout=10)
conn.request("GET", "/health")
if conn.getresponse().status != 200:
    raise SystemExit("Customer staging failed its health check")
'@ | python - $ca
if ($LASTEXITCODE -ne 0) { throw "Start the matching ZestFlow HTTPS server first" }
& $adb reverse tcp:8443 tcp:8443
if ($LASTEXITCODE -ne 0) { throw "Connect one phone and authorize USB debugging" }
if ($Apk) {
    $file = Get-Item -LiteralPath $Apk
    $expected = (Get-Content (Join-Path $file.DirectoryName "SHA256SUMS.txt") -First 1).Split(" ")[0]
    if ((Get-FileHash $file.FullName).Hash -ne $expected) { throw "APK checksum mismatch" }
    & $adb install -r $file.FullName
    if ($LASTEXITCODE -ne 0) { throw "Android installation failed" }
}
Write-Output "Open ZestFlow, select Connected Mode in Settings and open connected restaurants."
