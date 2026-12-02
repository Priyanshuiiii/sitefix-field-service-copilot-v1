"""Build a reviewable submission ZIP from an explicit source allowlist.
Runtime state, credentials, raw unverified CSV, dependencies and Git internals
are excluded. This script does not publish or submit anything.
"""
from pathlib import Path
import zipfile
ROOT=Path(__file__).resolve().parents[1]
OUT=ROOT/'artifacts';OUT.mkdir(exist_ok=True)
files=['.env.example','AGENTS.md','README.md','package.json','package-lock.json','tsconfig.json','.gitignore','.gitattributes','requirements-docs.txt','design_note.pdf','readout.pdf','reflection.md','demo_link.txt']
directories=['src','public','configs','docs','tests','scripts','evals','data']
with zipfile.ZipFile(OUT/'sitefix-assignment.zip','w',zipfile.ZIP_DEFLATED) as z:
    for file in files:
        p=ROOT/file
        if p.exists():z.write(p,p.relative_to(ROOT))
    for directory in directories:
        for p in (ROOT/directory).rglob('*'):
            if not p.is_file() or any(x in p.parts for x in ('raw','__pycache__','.runtime')) or p.name.startswith('.env'):continue
            z.write(p,p.relative_to(ROOT))
print(OUT/'sitefix-assignment.zip')
