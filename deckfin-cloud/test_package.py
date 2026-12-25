import hashlib, subprocess, tempfile, zipfile
from pathlib import Path
from build_sharing import package

with tempfile.TemporaryDirectory() as tmp:
    target=Path(tmp)/'DeckfinTogether'
    package(target)
    with zipfile.ZipFile(target.with_suffix('.zip')) as z:
        names={str(Path(n).relative_to(target.name)) for n in z.namelist()}
        expected={'DeployDeckfinTogether.command','publish.sh','rollback.sh','SHA256SUMS','activity.sha','expected.sha','patch.py','ui/cloud.html','ui/cloud.css','ui/cloud.js','service/server.py','service/adventures.py','service/photos.py','service/passport.py','service/journal.py','service/ai.py','service/weather.py','service/school.py','service/school_access.py','service/school_places.py','service/school_record.py','service/geocode.py','service/update.sh','service/restore.sh'}
        assert names==expected and z.testzip() is None
    for line in (target/'SHA256SUMS').read_text().splitlines():
        sha,name=line.split()
        assert hashlib.sha256((target/name).read_bytes()).hexdigest()==sha
        expected.remove(name)
    assert expected=={'SHA256SUMS','DeployDeckfinTogether.command'}
    for f in list(target.rglob('*.sh'))+list(target.glob('*.command')):
        subprocess.run(['bash','-n',f],check=True)
    updater=(target/'service/update.sh').read_text()
    assert updater.index('integrity_check')<updater.index('Migration rehearsal')<updater.index('docker stop')<updater.index('bash publish.sh')
    assert 'docker compose down' not in updater and 'service/update.sh' in (target/'DeployDeckfinTogether.command').read_text()
    print('PASS: sharing release allowlist, hashes, shell syntax and backup order')
