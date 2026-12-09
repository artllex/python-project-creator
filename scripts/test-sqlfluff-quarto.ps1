param([ValidateSet('baseline','patched')][string]$Mode='patched',[string]$RuntimeRoot)
$ErrorActionPreference='Stop'
$repo=[IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..'))
$testRoot=Join-Path $repo ('.runtime-tests/sqlfluff-'+$Mode+'-'+[guid]::NewGuid().ToString('N'))
$extensionsRoot=Join-Path $repo '.runtime-tests/sqlfluff-quarto-extensions'
New-Item $testRoot -ItemType Directory -Force | Out-Null
New-Item (Join-Path $testRoot '.vscode') -ItemType Directory -Force | Out-Null
New-Item $extensionsRoot -ItemType Directory -Force | Out-Null
$quarto=Get-ChildItem (Join-Path $env:USERPROFILE '.vscode/extensions') -Directory -Filter 'quarto.quarto-*' | Sort-Object Name -Descending | Select-Object -First 1
if(!$quarto){throw 'Quarto extension is required'}
if(!(Test-Path -LiteralPath (Join-Path $extensionsRoot $quarto.Name))){Copy-Item -LiteralPath $quarto.FullName -Destination $extensionsRoot -Recurse}
$runtime=if($Mode -eq 'baseline'){Join-Path $repo '.runtime-tests/sqlfluff-baseline'}else{Join-Path $repo '.runtime-tests/sqlfluff-compat-source'}
if($RuntimeRoot){$runtime=$RuntimeRoot}
$settings=@{
 'sqlfluff.executablePath'=(Join-Path $repo '.runtime-tests/ms15-project/.venv/Scripts/ppc-sqlfluff-proxy.exe')
 'sqlfluff.dialect'='ansi'; 'sqlfluff.linter.run'='onType'; 'sqlfluff.linter.delay'=100
 'sqlfluff.suppressNotifications'=$false; 'quarto.cells.diagnostics.enabled'=$true
 'sqlfluff.linter.lintEntireProject'=$false
}
$utf8=New-Object Text.UTF8Encoding($false)
[IO.File]::WriteAllText((Join-Path $testRoot '.vscode/settings.json'),($settings|ConvertTo-Json -Depth 3),$utf8)
[IO.File]::WriteAllText((Join-Path $testRoot '.sqlfluff'),"[sqlfluff]`ndialect = ansi`n",$utf8)
$codeCommand=(Get-Command code.cmd).Source
$code=Join-Path (Split-Path (Split-Path $codeCommand -Parent) -Parent) 'Code.exe'
$runArgs=@('--new-window','--disable-workspace-trust','--skip-welcome','--skip-release-notes',('--extensions-dir="'+$extensionsRoot+'"'),('--user-data-dir="'+$testRoot+'\profile"'),('--extensionDevelopmentPath="'+$runtime+'"'),('--extensionTestsPath="'+$repo+'\tests\sqlfluffQuartoHost.js"'),('"'+$testRoot+'"'))
$previousRoot=$env:PPC_SQLFLUFF_TEST_ROOT; $previousMode=$env:PPC_SQLFLUFF_TEST_MODE
try {
 $env:PPC_SQLFLUFF_TEST_ROOT=$testRoot; $env:PPC_SQLFLUFF_TEST_MODE=$Mode
 $hostProcess=Start-Process -FilePath $code -ArgumentList $runArgs -WindowStyle Hidden -PassThru -RedirectStandardOutput (Join-Path $testRoot 'host.stdout.log') -RedirectStandardError (Join-Path $testRoot 'host.stderr.log')
} finally {$env:PPC_SQLFLUFF_TEST_ROOT=$previousRoot;$env:PPC_SQLFLUFF_TEST_MODE=$previousMode}
if(!$hostProcess.WaitForExit(60000)){throw "SQLFluff test timed out: $testRoot"}
$result=Join-Path $testRoot 'result.json'
if(!(Test-Path -LiteralPath $result)){throw "Missing SQLFluff result: $testRoot"}
$data=Get-Content $result -Raw|ConvertFrom-Json
$data|ConvertTo-Json -Depth 8
if($data.status -ne 'passed'){throw "SQLFluff test failed: $testRoot"}
