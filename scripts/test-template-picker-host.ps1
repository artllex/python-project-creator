param([string]$RuntimeRoot)
$ErrorActionPreference='Stop'
$repo=[IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..'))
if(!$RuntimeRoot){$RuntimeRoot=$repo}
$profile=Join-Path $repo ('.runtime-tests/template-picker-profile-'+[guid]::NewGuid().ToString('N'))
$result=Join-Path $repo '.runtime-tests/template-picker-host-result.json'
if(Test-Path -LiteralPath $result){Remove-Item -LiteralPath $result}
$cli=(Get-Command code.cmd -ErrorAction Stop).Source
$exe=Join-Path (Split-Path (Split-Path $cli -Parent) -Parent) 'Code.exe'
$argsList=@('--new-window','--disable-extensions','--skip-welcome','--skip-release-notes','--disable-workspace-trust',('--user-data-dir="'+$profile+'"'),('--extensionDevelopmentPath="'+$RuntimeRoot+'"'),('--extensionTestsPath="'+$repo+'\tests\templatePickerHost.js"'))
$proc=Start-Process -FilePath $exe -ArgumentList $argsList -WindowStyle Hidden -PassThru
$deadline=[DateTime]::UtcNow.AddSeconds(60)
while(!(Test-Path -LiteralPath $result)) {
 if([DateTime]::UtcNow -gt $deadline){throw 'Template picker host timed out'}
 Start-Sleep -Milliseconds 150
}
if(!(Test-Path -LiteralPath $result)){throw 'No template picker result'}
$data=Get-Content -LiteralPath $result -Raw|ConvertFrom-Json
$data|ConvertTo-Json -Depth 4
if($data.status -ne 'passed'){throw 'Template picker host failed'}
