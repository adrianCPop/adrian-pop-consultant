import importlib.util
import subprocess
import tempfile
import zipfile
from pathlib import Path
from build import bundle,base
spec=importlib.util.spec_from_file_location('patch',base/'release/patch.py')
patch=importlib.util.module_from_spec(spec)
spec.loader.exec_module(patch)
with tempfile.TemporaryDirectory() as tmp:
    out=Path(tmp)/'Activity'
    bundle(out)
    with zipfile.ZipFile(out.with_suffix('.zip')) as z:
        assert len(z.namelist())==10 and z.testzip() is None
        assert 'Activity/DeployDeckfinActivity.command' in z.namelist()
    assert 'patch.py' in (out/'publish.sh').read_text() and (out/'patch.py').is_file()
    for f in [*out.glob('*.command'),*out.glob('*.sh')]:
        subprocess.run(['bash','-n',f],check=True)
    subprocess.run(['node','--check',out/'ui/cloud.js'],check=True)
    page=(out/'ui/cloud.html').read_text()
    assert page.count('<script')==1 and '<script src="cloud.js">' in page
    assert all(('id="'+i+'"') in page for i in ['overview','atlas','markSegment','speedMode','gpxFile','sailStats','seaLog','wxFile','eventList','helm','passageCard'])
    assert 'const Atlas=' in (out/'ui/cloud.js').read_text() and 'DeckfinGPX' in (out/'ui/cloud.js').read_text()
    assert 'window.deckfinArchive=' not in (out/'ui/cloud.js').read_text()
    cfg='server {\n    location ^~ /deckfin/cloud/ { proxy_pass http://deckfin-cloud:8080; }\n}'
    target=patch.patched(cfg)
    assert target.count('location = /deckfin/cloud/')==3 and target.endswith(cfg.split('    ')[-1])
    for src in [target, 'server {}']:
        try:patch.patched(src)
        except SystemExit:pass
        else:raise AssertionError('Refused config was accepted')
    print('PASS: artifact allowlist, script syntax, API proxy, static UI, release guards.')
