"""Build the data submission from one Git revision without the application trees."""
import hashlib
import subprocess
import sys
import zipfile
from pathlib import Path

repo = Path(__file__).resolve().parents[1]
output = Path(sys.argv[1] if len(sys.argv) > 1 else 'TaskFlow-03.zip')
prefix = '03 - Dataset và dữ liệu/'
seed_files = {
    'backend/prisma/seed.ts': 'seed/seed.ts',
    'backend/prisma/schema.prisma': 'seed/schema.prisma',
}
paths = [
    'database/README.md', 'database/taskflow.sql', 'database/verify.sql',
    'database/attachments', 'docs/database', 'docs/testing',
    'compose.demo.yaml', 'scripts/demo.sh', 'scripts/check.mjs',
    'scripts/demo-env.sh', *seed_files,
]


def git(*args):
    return subprocess.check_output(['git', *args], cwd=repo)


revision = git('rev-parse', 'HEAD').decode().strip()
entries = git('ls-tree', '-rz', revision, '--', *paths).split(b'\0')
files = {}
for entry in filter(None, entries):
    info, name = entry.decode().split('\t', 1)
    mode, kind, oid = info.split()
    if kind != 'blob' or mode not in ('100644', '100755'):
        raise ValueError(name)
    if Path(name).suffix.lower() in {'.xlsx', '.xls', '.pdf'}:
        raise ValueError(f'Convert documents to Markdown before packaging: {name}')
    if Path(name).name.startswith('.env') or name.endswith(('.private', '.pem', '.key')):
        raise ValueError(name)
    files[name] = oid

for required in paths:
    if required not in files and not any(f.startswith(required + '/') for f in files):
        raise SystemExit(f'Missing committed data: {required}')

readme = f"""# TaskFlow · 03 — Dataset và dữ liệu

- [Bản sao PostgreSQL và tệp đính kèm](database/README.md)
- [Thiết kế CSDL](docs/database/Thiet-ke-CSDL.md)
- [Khôi phục và chạy demo](docs/database/Huong-dan.md)
- [Sinh dữ liệu](docs/database/Sinh-du-lieu.md) · [Mã sinh](seed/seed.ts) · [Schema](seed/schema.prisma)
- [Báo cáo kiểm thử](docs/testing/Bao-cao.md) · [Kết quả](docs/testing/Ket-qua.md)

Để chạy demo, đặt [mã nguồn tại commit {revision}](https://github.com/Vu-Trung-Kien/taskflow/tree/{revision})
trong thư mục `taskflow` cạnh thư mục phần 03 hoặc đặt biến `TASKFLOW_SRC` trỏ tới gốc dự án.
"""
checksums = []
with zipfile.ZipFile(output, 'x', compression=zipfile.ZIP_DEFLATED) as archive:
    def add(target, data):
        checksums.append(hashlib.sha256(data).hexdigest() + '  ' + target)
        archive.writestr(prefix + target, data)

    add('README.md', readme.encode())
    for name, oid in files.items():
        add(seed_files.get(name, name), git('cat-file', 'blob', oid))
    archive.writestr(prefix + 'SHA256SUMS', '\n'.join(checksums) + '\n')
print(output, len(checksums), 'files plus SHA256SUMS')
