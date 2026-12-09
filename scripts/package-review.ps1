param([string]$OutputPath)
$ErrorActionPreference='Stop'
$repo=[IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..'))
if(!$OutputPath){$OutputPath=Join-Path $repo '.runtime-tests/python-project-creator-0.8.1.vsix'}
$OutputPath=[IO.Path]::GetFullPath($OutputPath)
$stage=Join-Path $repo ('.runtime-tests/vsix-stage-'+[guid]::NewGuid().ToString('N'))
New-Item $stage -ItemType Directory -Force | Out-Null
# An allowlisted staging tree avoids traversing Python test environments or PM data.
foreach($name in @('out','resources','docs','README.md','README.pl.md')) {
 Copy-Item -LiteralPath (Join-Path $repo $name) -Destination $stage -Recurse
}
New-Item (Join-Path $stage 'node_modules') -ItemType Directory | Out-Null
$pkg=Get-Content (Join-Path $repo 'package.json') -Raw | ConvertFrom-Json
# Include the complete production dependency tree, including transitive parsers.
$runtimePaths = & npm.cmd --prefix $repo ls --omit=dev --all --parseable
if($LASTEXITCODE -ne 0){throw 'Could not resolve runtime dependency tree'}
foreach($runtimePath in $runtimePaths) {
 if($runtimePath -eq $repo){continue}
 $absolute=[IO.Path]::GetFullPath($runtimePath)
 $prefix=Join-Path $repo 'node_modules'
 if(!$absolute.StartsWith($prefix+[IO.Path]::DirectorySeparatorChar,[StringComparison]::OrdinalIgnoreCase)){throw 'Unexpected runtime dependency path'}
 $relative=$absolute.Substring($repo.Length+1)
 $destination=Join-Path $stage $relative
 New-Item (Split-Path $destination -Parent) -ItemType Directory -Force | Out-Null
 if(!(Test-Path -LiteralPath $destination)){Copy-Item -LiteralPath $absolute -Destination $destination -Recurse}
}
$pkg.PSObject.Properties.Remove('scripts')
$pkg.PSObject.Properties.Remove('devDependencies')
[IO.File]::WriteAllText((Join-Path $stage 'package.json'), ($pkg|ConvertTo-Json -Depth 20), (New-Object Text.UTF8Encoding($false)))
[IO.File]::WriteAllText((Join-Path $stage '.vscodeignore'), '**/*.map', (New-Object Text.UTF8Encoding($false)))
Push-Location $stage
try {
 & npm.cmd exec --yes --package=@vscode/vsce@4.1.1 -- vsce package --dependencies --skip-license --no-rewrite-relative-links --allow-missing-repository --out $OutputPath
 if($LASTEXITCODE -ne 0){throw 'Review VSIX packaging failed'}
}finally{Pop-Location}
Add-Type -AssemblyName System.IO.Compression.FileSystem
$archive=[IO.Compression.ZipFile]::OpenRead($OutputPath)
try {
 $names=@($archive.Entries|ForEach-Object FullName)
 foreach($name in $pkg.dependencies.PSObject.Properties.Name) {
  if("extension/node_modules/$name/package.json" -notin $names){throw "Runtime dependency missing: $name"}
 }
 foreach($file in Get-ChildItem (Join-Path $repo 'resources') -File -Recurse) {
  $relative=$file.FullName.Substring($repo.Length+1).Replace('\','/')
  if(('extension/'+$relative) -notin $names){throw "Resource missing: $relative"}
 }
 if('extension/out/extension.js' -notin $names){throw 'Extension entry point missing'}
 if($names -match '^extension/(AI|management|product|\.runtime-tests|tests|src|scripts)/'){throw 'Private or development files packaged'}
 if($names -match '^extension/node_modules/(@types|typescript)/'){throw 'Development dependency packaged'}
 Write-Output "Verified $($names.Count) package entries"
} finally {$archive.Dispose()}
Write-Output "Review VSIX: $OutputPath"
