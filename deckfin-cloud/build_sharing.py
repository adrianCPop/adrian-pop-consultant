"""Wrap the existing static release with a separately reversible Cloud update."""
import hashlib,sys,zipfile
from pathlib import Path
from shutil import copyfile
from build import base,bundle

def package(out):
    bundle(out)
    service=out/'service'
    service.mkdir(exist_ok=True)
    files=[out/line.split()[1] for line in (out/'SHA256SUMS').read_text().splitlines()]
    for name in ['server.py','adventures.py','photos.py','passport.py','journal.py','ai.py','weather.py','school.py','school_access.py','school_places.py','school_record.py','geocode.py','update.sh','restore.sh']:
        copyfile(base/'service'/name,service/name)
        files.append(service/name)
    launch=out/'DeployDeckfinActivity.command'
    cmd=out/'DeployDeckfinTogether.command'
    cmd.write_text(launch.read_text().replace('tar --no-xattrs -cf - ui ','tar --no-xattrs -cf - service ui ').replace('bash publish.sh','bash service/update.sh'))
    cmd.chmod(0o755)
    launch.unlink()
    # update.sh owns the release lock while the frontend publisher runs.
    publisher=out/'publish.sh'
    code=publisher.read_text()
    lock='exec 8>/root/.deckfin-release.lock\nflock -n 8'
    assert code.count(lock)==1
    publisher.write_text(code.replace(lock,'flock -n 8 # inherited from service/update.sh').replace('Rollback: bash $here/rollback.sh','Rollback: bash $here/service/restore.sh'))
    sums=out/'SHA256SUMS'
    sums.write_text(''.join(f'{hashlib.sha256(f.read_bytes()).hexdigest()}  {f.relative_to(out)}\n' for f in files))
    with zipfile.ZipFile(out.with_suffix('.zip'),'w',zipfile.ZIP_DEFLATED) as z:
        for f in files+[cmd,sums]:
            z.write(f,f.relative_to(out.parent))
if __name__=='__main__':package(Path(sys.argv[1]).resolve())
