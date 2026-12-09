param([switch]$WithJulia)
$ErrorActionPreference = 'Stop'
$repo = [IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..'))
$fixture = Join-Path $repo '.runtime-tests/ms15-project'
New-Item $fixture -ItemType Directory -Force | Out-Null
# This creates test-only environments; it never installs packages into a user project.
if(!(Test-Path -LiteralPath (Join-Path $fixture '.venv/Scripts/python.exe'))) {
 & uv venv (Join-Path $fixture '.venv') --python 3.11
 if($LASTEXITCODE -ne 0){throw 'Could not create fixture Python environment'}
}
& uv pip install --python (Join-Path $fixture '.venv/Scripts/python.exe') ruff==0.17.6 sqlfluff==3.5.0
if($LASTEXITCODE -ne 0){throw 'Could not install fixture formatters'}
$utf8 = New-Object Text.UTF8Encoding($false)
$manifest = @{
 schemaVersion=1;projectName='ms15-project';packageName='ms15_project';templateId='minimal';templateLabel='Minimal';profile='custom'
 modules=@('ruff');pythonRequested='3.11';pythonResolved='3.11.15';projectManager='uv';pythonProvider='uv'
}
[IO.File]::WriteAllText((Join-Path $fixture '.python-project-creator.json'),($manifest | ConvertTo-Json -Depth 4),$utf8)
[IO.File]::WriteAllText((Join-Path $fixture 'pyproject.toml'),@'
[project]
name = "ms15-project"
version = "0.1.0"
requires-python = ">=3.11"
[tool.ruff]
line-length = 60
[tool.ruff.format]
quote-style = "single"
'@,$utf8)
[IO.File]::WriteAllText((Join-Path $fixture '.prettierrc.json'),'{"singleQuote": true, "tabWidth": 2}',$utf8)
[IO.File]::WriteAllText((Join-Path $fixture '.sqlfluff'),"[sqlfluff]`ndialect = ansi`n",$utf8)
if($WithJulia) {
 $previous = $env:JULIA_PKG_PRECOMPILE_AUTO
 try {
  $env:JULIA_PKG_PRECOMPILE_AUTO='0'
  & julia --startup-file=no --history-file=no ("--project="+$fixture) -e 'using Pkg; Pkg.add(PackageSpec(name="JuliaFormatter", version="2.14.12"))'
  if($LASTEXITCODE -ne 0){throw 'Could not install fixture JuliaFormatter'}
 } finally { $env:JULIA_PKG_PRECOMPILE_AUTO=$previous }
}
Write-Output 'Ready for npm run test:embedded. Rscript with styler must already be available; JuliaFormatter must be in the fixture Julia project (use -WithJulia).'
