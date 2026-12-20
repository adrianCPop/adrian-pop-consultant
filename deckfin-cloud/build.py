"""Create the frontend-only Mac release. Never include personal tracks."""
import hashlib,sys,zipfile
from pathlib import Path
from shutil import copyfile
base=Path(__file__).resolve().parent
def bundle(out):
    ui=out/'ui'
    ui.mkdir(parents=True,exist_ok=True)
    for name in ['DeployDeckfinActivity.command','publish.sh','rollback.sh','patch.py','expected.sha','activity.sha']:
        copyfile(base/'release'/name,out/name)
    (out/'DeployDeckfinActivity.command').chmod(0o755)
    src=base/'ui'
    (ui/'cloud.html').write_text((src/'cloud.html').read_text().replace('<script src="activity.js"></script>',''))
    copyfile(src/'cloud.css',ui/'cloud.css')
    (ui/'cloud.js').write_text((src/'activity.js').read_text()+'\n'+(src/'cloud.js').read_text())
    files=[out/n for n in ('patch.py','expected.sha','activity.sha','publish.sh','rollback.sh','ui/cloud.html','ui/cloud.css','ui/cloud.js')]
    (out/'SHA256SUMS').write_text(''.join(f'{hashlib.sha256(f.read_bytes()).hexdigest()}  {f.relative_to(out)}\n' for f in files))
    with zipfile.ZipFile(out.with_suffix('.zip'),'w',zipfile.ZIP_DEFLATED) as z:
        for f in files+[out/'SHA256SUMS',out/'DeployDeckfinActivity.command']:
            z.write(f,f.relative_to(out.parent))
if __name__=='__main__':bundle(Path(sys.argv[1]).resolve())
