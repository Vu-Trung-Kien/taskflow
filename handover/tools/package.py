"""Build the data submission from a single Git revision, excluding application trees."""
import hashlib
import subprocess
import sys
import zipfile
from pathlib import Path

repo = Path(__file__).resolve().parents[2]
output = Path(sys.argv[1] if len(sys.argv) > 1 else 'TaskFlow-03.zip')
prefix = '03 - Dataset và dữ liệu/'
seed_files = {
    'backend/prisma/seed.ts': '03-seed/seed.ts',
    'backend/prisma/schema.prisma': '03-seed/schema.prisma',
}
handover = [
    '01-database/taskflow.sql', '01-database/attachments',
    '02-design', '03-seed/README.md', '04-tests',
    'README.md', 'Huong-dan.md', 'compose.yaml', 'demo.sh', 'verify.sql',
    'tools/check.mjs', 'tools/env.sh',
]


def git(*args):
    return subprocess.check_output(['git', *args], cwd=repo)


revision = git('rev-parse', 'HEAD').decode().strip()
paths = [f'handover/{path}' for path in handover] + list(seed_files)
entries = git('ls-tree', '-rz', revision, '--', *paths).split(b'\0')
files = {}
for entry in filter(None, entries):
    info, name = entry.decode().split('\t', 1)
    mode, kind, oid = info.split()
    if kind != 'blob' or mode not in ('100644', '100755'):
        raise ValueError(name)
    if Path(name).suffix.lower() in {'.xlsx', '.xls', '.pdf'}:
        raise ValueError(f'Convert handover documents to Markdown before packaging: {name}')
    if Path(name).name.startswith('.env') or name.endswith(('.private', '.pem', '.key')):
        raise ValueError(name)
    target = seed_files.get(name, name.removeprefix('handover/'))
    files[target] = oid

for required in [*handover, *seed_files.values()]:
    if required not in files and not any(f.startswith(required + '/') for f in files):
        raise SystemExit(f'Missing committed data: {required}')

checksums = []
with zipfile.ZipFile(output, 'x', compression=zipfile.ZIP_DEFLATED) as archive:
    for target, oid in files.items():
        data = git('cat-file', 'blob', oid)
        if target == '03-seed/README.md':
            data += (
                f'\n## Mã nguồn tương ứng\n\n'
                f'[TaskFlow tại commit {revision}](https://github.com/Vu-Trung-Kien/taskflow/tree/{revision})\n'
            ).encode()
        checksums.append(hashlib.sha256(data).hexdigest() + '  ' + target)
        archive.writestr(prefix + target, data)
    archive.writestr(prefix + 'SHA256SUMS', '\n'.join(checksums) + '\n')
print(output, len(checksums), 'files plus SHA256SUMS')
