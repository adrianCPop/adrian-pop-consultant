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
    page=(src/'cloud.html').read_text()
    modules=['icons.js','theme.js','scene.js','activity.js','atlas.js','gpx.js','sailing.js','events.js','metrics.js','weather.js','card.js','log.js','passage.js','adventures.js','planner.js','exif.js','gallery.js','crew.js','school.js','schoolplaces.js','schoolrecord.js','debrief.js','cinema.js','prepare.js','expenses.js','route.js','ai.js','bigmap.js','shell.js','itinerary.js','pastlog.js','passport.js','tripphotos.js','logbook.js']
    for name in modules:
        page=page.replace(f'<script src="{name}"></script>','')
    page=page.replace('<link rel="stylesheet" href="look.css">','')
    (ui/'cloud.html').write_text(page)
    # The design layer comes after the structure, in one file for the browser.
    (ui/'cloud.css').write_text((src/'cloud.css').read_text()+'\n'+(src/'look.css').read_text())
    (ui/'cloud.js').write_text('\n;\n'.join((src/name).read_text() for name in modules+['cloud.js']))
    files=[out/n for n in ('patch.py','expected.sha','activity.sha','publish.sh','rollback.sh','ui/cloud.html','ui/cloud.css','ui/cloud.js')]
    (out/'SHA256SUMS').write_text(''.join(f'{hashlib.sha256(f.read_bytes()).hexdigest()}  {f.relative_to(out)}\n' for f in files))
    with zipfile.ZipFile(out.with_suffix('.zip'),'w',zipfile.ZIP_DEFLATED) as z:
        for f in files+[out/'SHA256SUMS',out/'DeployDeckfinActivity.command']:
            z.write(f,f.relative_to(out.parent))
def site():
    """Put the interface into the website, so rebuilding the website keeps it."""
    import tempfile
    with tempfile.TemporaryDirectory() as tmp:
        bundle(Path(tmp)/'site')
        target=base.parent/'frontend/deckfin-ui'
        target.mkdir(exist_ok=True)
        for f in ('cloud.html','cloud.css','cloud.js'):copyfile(Path(tmp)/'site/ui'/f,target/f)
if __name__=='__main__':site() if sys.argv[1]=='--site' else bundle(Path(sys.argv[1]).resolve())
