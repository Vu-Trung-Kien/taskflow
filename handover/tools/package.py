"""Build the 03 submission from committed files only. Run from a Git checkout."""
import hashlib
import subprocess
import sys
import zipfile
from pathlib import Path

repo = Path(__file__).resolve().parents[2]
output = Path(sys.argv[1] if len(sys.argv) > 1 else 'TaskFlow-03.zip')
prefix = '03 - Dataset và dữ liệu/'
paths = subprocess.check_output(
    ['git', 'ls-tree', '-rz', 'HEAD', '--', 'handover', 'backend', 'frontend'],
    cwd=repo,
).split(b'\0')
checksums = []
with zipfile.ZipFile(output, 'x', compression=zipfile.ZIP_DEFLATED) as archive:
    for entry in paths:
        if not entry:
            continue
        info, name = entry.decode().split('\t', 1)
        mode, kind, oid = info.split()
        if kind != 'blob' or mode not in ('100644', '100755'):
            raise ValueError(name)
        if Path(name).name in {'.env', 'access.private'} or name.endswith(('.pem', '.key')):
            raise ValueError(name)
        if name == 'handover/tools/package.py':
            continue
        target = name.removeprefix('handover/') if name.startswith('handover/') else '03-source/' + name
        data = subprocess.check_output(['git', 'cat-file', 'blob', oid], cwd=repo)
        checksums.append(hashlib.sha256(data).hexdigest() + '  ' + target)
        archive.writestr(prefix + target, data)
    archive.writestr(prefix + 'SHA256SUMS', '\n'.join(checksums) + '\n')
print(output, len(checksums), 'files plus SHA256SUMS')
