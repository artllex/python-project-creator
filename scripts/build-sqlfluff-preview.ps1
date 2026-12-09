param([Parameter(Mandatory=$true)][string]$SourceArchive,[string]$OutputPath)
$ErrorActionPreference='Stop'
$repo=[IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..'))
$buildRoot=Join-Path $repo ('.runtime-tests/sqlfluff-rebuild-'+[guid]::NewGuid().ToString('N'))
if(!$buildRoot.StartsWith((Join-Path $repo '.runtime-tests')+[IO.Path]::DirectorySeparatorChar,[StringComparison]::OrdinalIgnoreCase)){throw 'Invalid build directory'}
if(!$OutputPath){$OutputPath=Join-Path $repo '.runtime-tests/SQLFluff-4.0.2-Quarto-compat-preview.vsix'}
$OutputPath=[IO.Path]::GetFullPath($OutputPath)
Add-Type -AssemblyName System.IO.Compression.FileSystem
[IO.Compression.ZipFile]::ExtractToDirectory([IO.Path]::GetFullPath($SourceArchive),$buildRoot)
$metadata=Get-Content (Join-Path $buildRoot 'PREVIEW_BUILD.json') -Raw|ConvertFrom-Json
if($metadata.commit -ne '30b7cf0294453ae42bf5e7aeffb3be4940001b1b'){throw 'Unexpected upstream source revision'}
Push-Location $buildRoot
try {
 & npm.cmd ci --ignore-scripts
 if($LASTEXITCODE -ne 0){throw 'SQLFluff dependency installation failed'}
 & npm.cmd exec -- tsc --outDir out-test --types node,vscode,mocha --skipLibCheck
 if($LASTEXITCODE -ne 0){throw 'SQLFluff type checks failed'}
 & npm.cmd run lint
 if($LASTEXITCODE -ne 0){throw 'SQLFluff lint checks failed'}
 & npm.cmd run esbuild-base
 if($LASTEXITCODE -ne 0){throw 'SQLFluff bundle build failed'}
} finally {Pop-Location}
$stage=Join-Path $buildRoot 'preview-stage'
New-Item $stage -ItemType Directory | Out-Null
foreach($name in @('out','images','LICENSE')){Copy-Item -LiteralPath (Join-Path $buildRoot $name) -Destination $stage -Recurse}
$package=Get-Content (Join-Path $buildRoot 'package.json') -Raw|ConvertFrom-Json
foreach($key in @('scripts','dependencies','devDependencies')){$package.PSObject.Properties.Remove($key)}
$package.displayName='SQLFluff (Quarto compatibility preview)'
$package.description='Local SQLFluff 4.0.2 preview: safe stdin linting for Quarto virtual SQL documents. Not an official SQLFluff release.'
$utf8=New-Object Text.UTF8Encoding($false)
[IO.File]::WriteAllText((Join-Path $stage 'package.json'),($package|ConvertTo-Json -Depth 30),$utf8)
[IO.File]::WriteAllText((Join-Path $stage 'README.md'),"# Local SQLFluff Quarto compatibility preview`n`nNot an official release. Based on upstream commit $($metadata.commit), MIT license. Retains the sqlfluff.vscode-sqlfluff identifier to replace rather than duplicate the existing extension. Restore the official Marketplace version to revert. An official update may replace this local patch.`n",$utf8)
Push-Location $stage
try {
 & npm.cmd exec --yes --package=@vscode/vsce@4.1.1 -- vsce package --no-dependencies --skip-license --no-rewrite-relative-links --allow-missing-repository --out $OutputPath
 if($LASTEXITCODE -ne 0){throw 'SQLFluff preview packaging failed'}
} finally {Pop-Location}
Write-Output "Built preview: $OutputPath"
