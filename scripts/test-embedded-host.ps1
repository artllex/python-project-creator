param([string]$RuntimeRoot)
$ErrorActionPreference='Stop'
$repo=[IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..'))
if(!$RuntimeRoot){$RuntimeRoot=$repo}
$profile=Join-Path $repo ('.runtime-tests/ms15-host-'+[guid]::NewGuid().ToString('N'))
$result=Join-Path $repo '.runtime-tests/ms15-host-result.json'
if(Test-Path -LiteralPath $result){Remove-Item -LiteralPath $result}
$codeCommand=(Get-Command code.cmd -ErrorAction Stop).Source
$code=Join-Path (Split-Path (Split-Path $codeCommand -Parent) -Parent) 'Code.exe'
$runArgs=@('--new-window','--disable-workspace-trust','--skip-welcome','--skip-release-notes',('--user-data-dir="'+$profile+'"'),('--extensionDevelopmentPath="'+$RuntimeRoot+'"'),('--extensionTestsPath="'+$repo+'\tests\embeddedHost.js"'),('"'+$repo+'\.runtime-tests\ms15-project"'))
# Quarto supplies the real language registration. Isolate other user extensions.
$extensionsFile=Join-Path $env:USERPROFILE '.vscode/extensions/extensions.json'
$installed=Get-Content $extensionsFile -Raw | ConvertFrom-Json
if(!($installed | Where-Object {$_.identifier.id -eq 'quarto.quarto'})){throw 'The Quarto extension is required for this integration test'}
foreach($extension in $installed){if($extension.identifier.id -ne 'quarto.quarto'){$runArgs+='--disable-extension';$runArgs+=$extension.identifier.id}}
$process=Start-Process -FilePath $code -ArgumentList $runArgs -WindowStyle Hidden -PassThru
if(!$process.WaitForExit(60000)){throw 'Embedded formatter host test did not finish in 60 seconds'}
if(!(Test-Path -LiteralPath $result)){throw 'Host did not produce an embedded formatting result'}
$data=Get-Content $result -Raw | ConvertFrom-Json
$data | ConvertTo-Json -Depth 4
if($data.status -ne 'passed'){throw 'Embedded formatter host test failed'}
