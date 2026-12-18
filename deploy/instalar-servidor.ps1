#requires -Version 7.4
<#
CORIP / DIREX | Instala o painel Redes Sociais - Classificação neste servidor (Caddy e Prefect já instalados).
Uso:  pwsh -File deploy\instalar-servidor.ps1 [-RepoDir C:\Utilitarios\Redes-Classificacao] [-Url https://github.com/CORIP-DIREX/redes_classificacao.git]
Idempotente. Faz: clone (se faltar), .venv + pip, checa credentials.json, insere o bloco no Caddyfile (com backup e
`caddy validate`), recarrega o Caddy, cria a tarefa agendada CORIP-Redes-P_924875 (no logon, como as demais) e a inicia.
NÃO copia nem lê credentials.json: coloque-o em <RepoDir>\src\credentials.json antes (nunca vai para o Git).
#>
param(
    [string]$RepoDir = 'C:\Utilitarios\Redes-Classificacao',
    [string]$Url = 'https://github.com/CORIP-DIREX/redes_classificacao.git',
    [string]$CaddyDir = 'C:\Utilitarios\Caddy',
    [string]$Python = 'C:\Utilitarios\Python\3.15\python.exe'
)
$ErrorActionPreference = 'Stop'
$ini = '# REDES CLASSIFICAÇÃO - início'; $fimMarca = '# REDES CLASSIFICAÇÃO - fim'
$utf8 = [Text.UTF8Encoding]::new($false)

# 1. código
if (!(Test-Path (Join-Path $RepoDir '.git'))) { git clone $Url $RepoDir; if ($LASTEXITCODE) { throw 'git clone falhou.' } }
$venvPy = Join-Path $RepoDir '.venv\Scripts\python.exe'
if (!(Test-Path $venvPy)) { & $Python -m venv (Join-Path $RepoDir '.venv') }
& $venvPy -m pip install -q -r (Join-Path $RepoDir 'requirements.txt'); if ($LASTEXITCODE) { throw 'pip install falhou.' }
if (!(Test-Path (Join-Path $RepoDir 'src\credentials.json'))) {
    throw "Falta $RepoDir\src\credentials.json (conta de serviço). Copie-o e rode de novo."
}

# 2. Caddyfile (bloco entre marcadores, dentro do site https://10.150.5.18, antes do endpoint /status)
$caddyfile = Join-Path $CaddyDir 'Caddyfile'
$docs = (Join-Path $RepoDir 'docs') -replace '\\', '/'
$bloco = (Get-Content -Raw -Encoding utf8 (Join-Path $PSScriptRoot 'Caddyfile.redes.txt')).Replace('__DOCS__', $docs).TrimEnd()
$texto = [IO.File]::ReadAllText($caddyfile, $utf8)
$padrao = "(?s)[ \t]*$([regex]::Escape($ini)).*?$([regex]::Escape($fimMarca))"
if ($texto -match $padrao) { $novo = [regex]::Replace($texto, $padrao, { $bloco }) }
else {
    $ancora = "`t# Endpoint de diagnóstico"
    if (!$texto.Contains($ancora)) { throw 'Âncora "# Endpoint de diagnóstico" não encontrada no Caddyfile; insira o bloco manualmente.' }
    $novo = $texto.Replace($ancora, "$bloco`r`n`r`n$ancora")
}
if ($novo -ne $texto) {
    $backup = "$caddyfile.bak-$(Get-Date -Format yyyyMMdd-HHmmss)"
    Copy-Item $caddyfile $backup
    [IO.File]::WriteAllText($caddyfile, $novo, $utf8)
    & (Join-Path $CaddyDir 'caddy.exe') validate --config $caddyfile --adapter caddyfile
    if ($LASTEXITCODE) { Copy-Item $backup $caddyfile -Force; throw 'Caddyfile inválido; restaurei o backup.' }
    & (Join-Path $CaddyDir 'caddy.exe') reload --config $caddyfile --adapter caddyfile
    if ($LASTEXITCODE) { throw 'caddy reload falhou (o Caddy está no ar?). Backup em ' + $backup }
}

# 3. tarefa agendada (mesmo padrão das demais: logon do usuário, janela oculta)
$nome = "CORIP-Redes-$env:USERNAME"
$pwsh = (Get-Command pwsh).Source
$acao = New-ScheduledTaskAction -Execute 'C:\WINDOWS\System32\conhost.exe' -Argument "--headless `"$pwsh`" -NoLogo -NoProfile -NonInteractive -File `"$RepoDir\deploy\CORIP-Redes.ps1`""
$gatilho = New-ScheduledTaskTrigger -AtLogOn -User "$env:USERDOMAIN\$env:USERNAME"
$config = New-ScheduledTaskSettingsSet -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -StartWhenAvailable `
    -ExecutionTimeLimit ([TimeSpan]::Zero) -RestartCount 5 -RestartInterval (New-TimeSpan -Minutes 1) -MultipleInstances IgnoreNew
Register-ScheduledTask -TaskName $nome -Action $acao -Trigger $gatilho -Settings $config -Force `
    -Principal (New-ScheduledTaskPrincipal -UserId "$env:USERDOMAIN\$env:USERNAME" -LogonType Interactive -RunLevel Limited) | Out-Null
Start-ScheduledTask -TaskName $nome

# 4. entrada no CORIP-Iniciar-Servicos.ps1 (se existir)
$todos = 'C:\Utilitarios\CORIP-Iniciar-Servicos.ps1'
if ((Test-Path $todos) -and !(Select-String -Path $todos -SimpleMatch 'CORIP-Redes-' -Quiet)) {
    Copy-Item $todos "$todos.bak-$(Get-Date -Format yyyyMMdd-HHmmss)"
    $linhas = [IO.File]::ReadAllText($todos, $utf8)
    $alvo = "    @{ Nome = 'Prefect';"
    $linhaNova = "    @{ Nome = 'Redes classificação'; Porta = 8095; Tarefa = '$nome'; Espera = 120 }`r`n"
    if ($linhas.Contains($alvo)) {
        $i = $linhas.IndexOf($alvo); $fimLinha = $linhas.IndexOf("`n", $i) + 1
        [IO.File]::WriteAllText($todos, $linhas.Insert($fimLinha, $linhaNova), $utf8)
    }
}

Write-Host "`nPronto. Painel: https://10.150.5.18/redes_classificacao/   Status da API (no servidor): http://127.0.0.1:8095/api/status"
Write-Host "Log: $RepoDir\logs\redes.log   Tarefa: $nome   (a porta 443 já está liberada; a API não é exposta)"
