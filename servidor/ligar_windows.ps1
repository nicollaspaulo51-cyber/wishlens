# Liga o juiz do WishLens (porta 7860) e o tunel fixo do ngrok neste PC Windows, sem WSL nem Docker.
# Roda escondido quando o Windows inicia (atalho WishLens na pasta Inicializar). Se algo cai, volta em 5 s.
# Logs: %LOCALAPPDATA%\WishLens\juiz.log e ngrok.log. Chave do Supabase: servidor\.env (fora do Git).
#   powershell -ExecutionPolicy Bypass -File servidor\ligar_windows.ps1
param([string] $parte = '')

$repo = Split-Path $PSScriptRoot -Parent
$ngrok = "$env:LOCALAPPDATA\Microsoft\WinGet\Packages\Ngrok.Ngrok_Microsoft.Winget.Source_8wekyb3d8bbwe\ngrok.exe"
$dominio = 'https://engraver-stingily-chute.ngrok-free.dev'
$logs = "$env:LOCALAPPDATA\WishLens"
New-Item -ItemType Directory -Force $logs | Out-Null

if ($parte -eq 'juiz') {
    Set-Location $repo
    while ($true) {
        & "$repo\.venv\Scripts\python.exe" -m uvicorn servidor.app:app --host 0.0.0.0 --port 7860 --env-file servidor\.env *>> "$logs\juiz.log"
        Start-Sleep 5
    }
}
if ($parte -eq 'qwen') {
    # carrega o Qwen na placa logo no inicio: sem isso a 1a foto espera ~30 s (OLLAMA_KEEP_ALIVE=-1 o mantem la)
    for ($i = 0; $i -lt 60; $i++) {
        try { Invoke-RestMethod http://127.0.0.1:11434/api/generate -Method Post -TimeoutSec 300 -Body '{"model":"qwen2.5vl:7b"}' | Out-Null; break }
        catch { Start-Sleep 5 }
    }
    exit
}
if ($parte -eq 'tunel') {
    while ($true) {
        & $ngrok http 7860 --url $dominio --log stdout *>> "$logs\ngrok.log"
        Start-Sleep 5
    }
}

# sem parte: abre as duas escondidas, sem duplicar o que ja esta rodando
if (-not (Get-NetTCPConnection -LocalPort 7860 -State Listen -ErrorAction SilentlyContinue)) {
    Start-Process powershell -WindowStyle Hidden -ArgumentList '-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', "`"$PSCommandPath`"", 'juiz'
}
Start-Process powershell -WindowStyle Hidden -ArgumentList '-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', "`"$PSCommandPath`"", 'qwen'
if (-not (Get-Process ngrok -ErrorAction SilentlyContinue)) {
    Start-Process powershell -WindowStyle Hidden -ArgumentList '-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', "`"$PSCommandPath`"", 'tunel'
}
