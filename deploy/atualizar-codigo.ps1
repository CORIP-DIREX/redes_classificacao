#requires -Version 7.4
# Atualiza o código/front do servidor a partir do GitHub e regera os dados.
# docs/dados/ é gerado aqui (e também versionado): descarta a cópia local antes do pull e pede nova geração.
$ErrorActionPreference = 'Stop'
$repo = Split-Path -Parent $PSScriptRoot
Set-Location $repo
git checkout -- docs/dados
git pull --ff-only
& .\.venv\Scripts\python.exe -m pip install -q -r requirements.txt
try { Invoke-RestMethod -Method Post http://127.0.0.1:8095/api/atualizar | ConvertTo-Json -Compress }
catch { Write-Warning 'API fora do ar: os dados serão regerados quando o serviço subir (use --forcar se preciso).' }
