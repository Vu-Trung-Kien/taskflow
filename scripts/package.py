"""Build the data submission from one Git revision without the application trees."""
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
    *seed_files,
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

readme = """# TaskFlow — Dataset và dữ liệu

## Nội dung phần 03

- `database/taskflow.sql` chứa cấu trúc PostgreSQL và 1.150 bản ghi mẫu.
- `database/attachments/` chứa 30 tệp đính kèm. `database/verify.sql` kiểm tra 11 chỉ tiêu.
- `docs/database/` chứa thiết kế CSDL, sơ đồ ERD, hướng dẫn khôi phục và sinh dữ liệu.
- `docs/testing/` chứa báo cáo, bảng kết quả và biểu đồ. Dữ liệu vào ra nằm trong `docs/testing/data/`.
- `seed/` chứa bản sao mã sinh dữ liệu và mô hình Prisma để đối chiếu.

## Chạy thử TaskFlow

Mã nguồn đã có sẵn dữ liệu và công cụ chạy thử. Nếu chưa có mã nguồn, tải tại
https://github.com/Vu-Trung-Kien/taskflow bằng cách chọn Code → Download ZIP và giải nén.

Mở terminal tại gốc dự án, nơi có `backend/`, `frontend/` và `scripts/`.
Xem yêu cầu cài đặt trong `docs/database/Huong-dan.md`. Chạy lần lượt các lệnh
sau để khôi phục bản mẫu trên cơ sở dữ liệu demo trống.

```bash
bash scripts/demo.sh install
bash scripts/demo.sh restore
bash scripts/demo.sh verify
```

Để sinh dữ liệu mới trên cơ sở dữ liệu trống, thay bước `restore` bằng
`bash scripts/demo.sh seed`. Xem `docs/database/Sinh-du-lieu.md` để biết chi tiết.
"""

with zipfile.ZipFile(output, 'x', compression=zipfile.ZIP_DEFLATED) as archive:
    archive.writestr(prefix + 'README.md', readme)
    for name, oid in files.items():
        target = seed_files.get(name, name)
        archive.writestr(prefix + target, git('cat-file', 'blob', oid))
print(output, len(files) + 1, 'files')
