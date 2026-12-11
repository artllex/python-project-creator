$ErrorActionPreference = 'Stop'
$repoRoot = [IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..'))
$testRoot = Join-Path $repoRoot '.runtime-tests'
$settingsDir = Join-Path $testRoot 'vscode-user-data\User'
New-Item -ItemType Directory -Path $settingsDir -Force | Out-Null
# This is a disposable test profile, never the user's VS Code settings.
'{"security.allowedUNCHosts":["wsl.localhost"]}' | Set-Content -LiteralPath (Join-Path $settingsDir 'settings.json') -Encoding utf8
$resultPath = Join-Path $testRoot 'extension-host-result.json'
if (Test-Path -LiteralPath $resultPath) { Remove-Item -LiteralPath $resultPath }
$codeCommand = (Get-Command code.cmd -ErrorAction Stop).Source
$codeExecutable = Join-Path (Split-Path (Split-Path $codeCommand -Parent) -Parent) 'Code.exe'
if (!(Test-Path -LiteralPath $codeExecutable)) { throw 'Installed Code.exe could not be located.' }
$extensionRoot = if($env:PPC_PACKAGE_ROOT){$env:PPC_PACKAGE_ROOT}else{$repoRoot}
$testArgs = @('--new-window','--skip-welcome','--skip-release-notes','--disable-extensions',('--user-data-dir="'+(Join-Path $testRoot 'vscode-user-data')+'"'),('--extensionDevelopmentPath="'+$extensionRoot+'"'),('--extensionTestsPath="'+(Join-Path $repoRoot 'tests\extensionHost.js')+'"'))
$hostProcess = Start-Process -FilePath $codeExecutable -ArgumentList $testArgs -WindowStyle Hidden -PassThru
$deadline=[DateTime]::UtcNow.AddSeconds(60)
while(!(Test-Path -LiteralPath $resultPath)) {
 if([DateTime]::UtcNow -gt $deadline){throw 'Extension host test did not finish within 60 seconds.'}
 Start-Sleep -Milliseconds 150
}
if (!(Test-Path -LiteralPath $resultPath)) { throw 'Extension host did not produce its result.' }
$result = Get-Content -Raw -LiteralPath $resultPath | ConvertFrom-Json
$result | ConvertTo-Json -Depth 5
if ($result.status -ne 'passed') { throw 'Extension host integration failed.' }
