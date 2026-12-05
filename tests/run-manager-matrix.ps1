param([switch]$Wsl)
$ErrorActionPreference='Stop'
$repo=[IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..'))
Set-Location -LiteralPath $repo
if($Wsl){$env:PPC_WSL='Ubuntu-22.04'}else{Remove-Item Env:PPC_WSL -ErrorAction SilentlyContinue}
Remove-Item Env:PPC_FILES_ONLY_CHECK -ErrorAction SilentlyContinue
$label=if($Wsl){'wsl'}else{'windows'}
$results=@()
foreach($manager in @('uv','poetry','pdm','hatch','conda')) {
 foreach($provider in @('uv','poetry','pdm','hatch','existing','conda')) {
  if(($manager -eq 'conda') -ne ($provider -eq 'conda')){continue}
  $log=Join-Path $repo ".runtime-tests\combination-$label-$manager-$provider.log"
  Write-Output "START $label $manager / $provider"
  & node tests/manager.integration.js $manager $provider *> $log
  $success=$LASTEXITCODE -eq 0
  $results += [pscustomobject]@{platform=$label;manager=$manager;provider=$provider;status=$(if($success){'passed'}else{'failed'});log=$log}
  $results | ConvertTo-Json -Depth 5 | Set-Content -LiteralPath ".runtime-tests\combinations-$label.json" -Encoding utf8
  Write-Output "RESULT $label $manager / $provider : $success"
 }
}

if (@($results | Where-Object status -ne 'passed').Count -gt 0) { throw 'Some manager combinations failed. Inspect the result JSON and logs.' }
