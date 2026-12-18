#requires -Version 7.4
# CORIP / DIREX | Executa o pipeline do painel Redes Sociais - Classificação em primeiro plano:
# Prefect .serve (a cada 15 min, só atualiza se a planilha mudou) + API local em 127.0.0.1:8095.
# Chamado pela tarefa agendada CORIP-Redes-P_924875. Não publica no git (PUBLICAR_GIT=0).
$ErrorActionPreference = 'Stop'
$repo = Split-Path -Parent $PSScriptRoot
if (Get-NetTCPConnection -State Listen -LocalPort 8095 -ErrorAction SilentlyContinue) { exit 0 }   # já está no ar

$fim = (Get-Date).AddSeconds(120)
while (!(Get-NetTCPConnection -State Listen -LocalPort 4200 -ErrorAction SilentlyContinue)) {
    if ((Get-Date) -gt $fim) { throw 'O servidor do Prefect (porta 4200) não respondeu em 120 s.' }
    Start-Sleep -Seconds 2
}

$env:PREFECT_API_URL = 'http://127.0.0.1:4200/api'
$env:PREFECT_SERVER_ANALYTICS_ENABLED = 'false'
$env:PUBLICAR_GIT = '0'
$env:PYTHONUTF8 = '1'
New-Item -ItemType Directory -Force (Join-Path $repo 'logs') | Out-Null
Set-Location $repo
& (Join-Path $repo '.venv\Scripts\python.exe') main.py --agendar *>> (Join-Path $repo 'logs\redes.log')
exit $LASTEXITCODE
