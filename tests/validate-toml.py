from pathlib import Path
import json
import sys
import tomllib

root = Path(sys.argv[1]) / '.runtime-tests'
files = sorted(root.glob('template-validation/*.toml'))
files += sorted(root.glob('windows-*/runtime-demo/pyproject.toml'))
files += sorted(root.glob('extension-host-*/host-demo/pyproject.toml'))
assert files, 'No generated TOML files'
for file in files:
    data = tomllib.loads(file.read_text(encoding='utf-8'))
    assert data['project']['requires-python'] == '>=3.11,<3.12'
    assert 'authors' not in data['project']
    assert all('pyodbc' not in dep.lower() for dep in data['project']['dependencies'])
minimal = tomllib.loads((root / 'template-validation/minimal-none.toml').read_text(encoding='utf-8'))
assert minimal['project']['dependencies'] == []
(root / 'tomllib-result.json').write_text(json.dumps({'status': 'passed', 'count': len(files), 'templateVariants': 10, 'python': sys.version.split()[0]}, indent=2), encoding='utf-8')
print(f'Python tomllib: {len(files)} documents passed, including 10 template/module variants.')
