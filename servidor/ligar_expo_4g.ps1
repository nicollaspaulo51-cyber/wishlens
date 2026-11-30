# Abre o app no Expo Go por HTTPS (exps://), de qualquer rede (4G inclusive), sem WSL.
#   powershell -ExecutionPolicy Bypass -File servidor\ligar_expo_4g.ps1
# Ponte (8083 -> Metro 8081, servidor/ponte_expo.js) + tunel rapido do Cloudflare + Metro anunciando o tunel.
# shortcut: o link exps:// muda a cada execucao (tunel rapido); link fixo do app so com EAS Update.
$repo = Split-Path $PSScriptRoot -Parent
$app = Join-Path $repo 'app_celular'
$cloudflared = 'C:\Users\Clovis\cloudflared\cloudflared.exe'
$logs = "$env:LOCALAPPDATA\WishLens"
New-Item -ItemType Directory -Force $logs | Out-Null
$logTunel = "$logs\tunel_expo.log"
Remove-Item $logTunel -ErrorAction SilentlyContinue

$ponte = Start-Process node -WindowStyle Hidden -PassThru -ArgumentList "`"$repo\servidor\ponte_expo.js`"", '8083', '8081', '127.0.0.1', "`"$app`""
$tunel = Start-Process $cloudflared -WindowStyle Hidden -PassThru -RedirectStandardError $logTunel `
    -ArgumentList 'tunnel', '--no-autoupdate', '--url', 'http://localhost:8083'

$url = $null
for ($i = 0; $i -lt 60 -and -not $url; $i++) {
    Start-Sleep 1
    $achado = Select-String -Path $logTunel -Pattern 'https://[a-z0-9-]+\.trycloudflare\.com' -ErrorAction SilentlyContinue | Select-Object -First 1
    if ($achado) { $url = $achado.Matches[0].Value }
}
if (-not $url) { Write-Host "O tunel nao abriu. Veja $logTunel"; Stop-Process -Id $ponte.Id, $tunel.Id -Force; exit 1 }

$link = "exps://" + ([uri]$url).Host
Set-Content "$logs\link_expo.txt" $link
Write-Host ""
Write-Host "LINK DO CELULAR (Expo Go, qualquer rede): $link"
Write-Host ""

try {
    $env:EXPO_PACKAGER_PROXY_URL = $url
    Set-Location $app
    npx expo start --no-dev --minify --clear --port 8081
} finally {
    Stop-Process -Id $ponte.Id, $tunel.Id -Force -ErrorAction SilentlyContinue
}
