"""Exercise the actual release scripts with a temporary filesystem and fake VPS tools."""
import hashlib
import os
from pathlib import Path
import subprocess
import tempfile
import unittest
from build import bundle

MOCK = r'''
flock(){ :; }
sleep(){ :; }
if (( BASH_VERSINFO[0]<4 ));then
  mapfile(){
    local v
    while IFS= read -r v; do
      case "$2" in ids) ids+=("$v");;networks) networks+=("$v");; esac
    done
  }
fi
sha256sum(){
  if [[ "$*" == "-c ../expected.sha" ]]; then [[ "$mode" != upgrade* ]]; return; fi
  if [[ "$*" == "-c ../activity.sha" ]]; then [[ "$mode" == upgrade* ]]; return; fi
  shasum -a 256 "$@"
}
curl(){
  case "$*" in
    *api/trips*) printf 401;;
    *voyage.html*) printf 303;;
    *api/voyage*) :;;
    *cloud/*)
      local f=${!#}; f=${f#*/cloud/}; f=${f%%\?*}; f=${f:-cloud.html}
      if [[ -e "$box/draining" && "$mode" != stuck ]]; then rm -f "$box/draining" "$box/reloaded"; fi
      if [[ "$mode" == upgrade* ]];then
        if [[ "$mode" == upgrade-fail && "$f" == cloud.js && $(cat "$box/tag") == new ]];then echo wrong;else cat "$box/opt/deckfin-ui/$f";fi
      elif [[ -e "$box/reloaded" ]]; then
        if [[ "$mode" == fail && "$f" == cloud.js ]]; then echo wrong; else cat "$box/opt/deckfin-ui/$f"; fi
      else echo original; fi;;
    *) echo landing;;
  esac
}
docker(){
  echo "$*" >>"$box/calls"
  case "$1" in
    ps) echo frontend123;;
    inspect)
      case "$3" in
        *Labels*) echo portfolio-frontend;;
        *Config.Image*) echo portfolio-frontend;;
        *Networks*) printf 'root_default\nprivate_net\n';;
        *ReadonlyRootfs*) echo false;;
        *Mounts*) echo '[]';;
        *Image*) if [[ "$mode" == upgrade* ]]; then echo oldruntime;else echo previous;fi;;
        *Id*) echo "${!#}";;
        *) return 61;;
      esac;;
    image) case "${!#}" in *backup*) echo previous;; deckfin-activity:*) echo new;; *) cat "$box/tag";; esac;;
    tag) if [[ $3 == portfolio-frontend ]];then
        if [[ "$2" == *backup* ]];then echo previous >"$box/tag";else echo new >"$box/tag";fi
      fi;;
    cp)
      if [[ "$2" == *:* ]]; then cp -R "$box${2#*:}" "$3"
      else cp -R "$2" "$box${3#*:}"; fi;;
    build) :;;
    commit) echo previous >"$box/tag";;
    create) :;;
    run) if [[ "$*" == *sha256sum* ]]; then
        cat > "$box/image-checks"
        grep -q '  /etc/nginx/nginx.conf$' "$box/image-checks"
        grep -q '  /usr/share/nginx/html/deckfin/index.html$' "$box/image-checks"
      fi;;
    exec)
      shift 2
      case "$1" in
        nginx)
          if [[ "$2" == '-T' ]];then
            echo '# configuration file /etc/nginx/nginx.conf:'
            cat "$box/etc/nginx/nginx.conf"
            echo '# configuration file /etc/nginx/mime.types:'
            echo 'types { text/html html; }'
          elif [[ "$2" == '-s' ]];then
            if grep -q '/opt/deckfin-ui' "$box/etc/nginx/nginx.conf";then touch "$box/reloaded";else touch "$box/draining";fi
          fi;;
        test|mv|rm|sha256sum|mkdir|cmp)
          local args=() item
          for item in "$@"; do
            if [[ "$item" == /* ]]; then item="$box$item"; fi
            args+=("$item")
          done
          "${args[@]}";;
        *) return 62;;
      esac;;
    *) return 63;;
  esac
}
'''
class Release(unittest.TestCase):
    def exercise(self,mode):
        with tempfile.TemporaryDirectory() as d:
            base=Path(d)
            out=base/'release.abc12345'
            bundle(out)
            root=base/'vps'
            for folder in ('etc/nginx/conf.d','opt','root/APT/adrian-pop-consultant/frontend/public/deckfin','usr/share/nginx/html/deckfin'):
                (root/folder).mkdir(parents=True)
            (root/'root/docker-compose.yml').touch()
            (root/'usr/share/nginx/html/deckfin/index.html').write_text('landing\n')
            stock=root/'etc/nginx/conf.d/default.conf'
            stock.write_text('server { listen 80; }')
            config=root/'etc/nginx/nginx.conf'
            original='server {\nlocation ^~ /deckfin/cloud/ { proxy_pass http://deckfin-cloud:8080; }\nlocation /api { proxy_pass http://portfolio-backend:8000; }\n}'
            if mode.startswith('upgrade'):
                from release.patch import patched
                original=patched(original)
                if mode!='upgrade-js':original=original.replace(' https://tiles.emodnet-bathymetry.eu https://ows.emodnet-bathymetry.eu','')
                assets=root/'opt/deckfin-ui'
                assets.mkdir()
                for f in ('cloud.html','cloud.css','cloud.js'):(assets/f).write_text('v3-'+f)
                if mode in ('upgrade-js','upgrade-none'):
                    for f in ('cloud.html','cloud.css')+(('cloud.js',) if mode=='upgrade-none' else ()):
                        (assets/f).write_bytes((out/'ui'/f).read_bytes())
                before={f:(assets/f).read_bytes() for f in ('cloud.html','cloud.css','cloud.js')}
            config.write_text(original)
            if mode!='upgrade-pruned':(root/'tag').write_text('previous')
            for script in ('rollback.sh','publish.sh'):
                p=out/script
                body=p.read_text().replace('/root',str(root/'root')).replace('backup=${backup,,}',':')
                p.write_text(MOCK+body)
            for name in ['publish.sh','rollback.sh']:
                f=out/name
                old=next(line for line in (out/'SHA256SUMS').read_text().splitlines() if line.endswith('  '+name))
                m=out/'SHA256SUMS'
                m.write_text(m.read_text().replace(old,hashlib.sha256(f.read_bytes()).hexdigest()+'  '+name))
            def run(script):
                return subprocess.run(['bash',script],cwd=out,env=dict(os.environ,box=str(root),mode=mode),capture_output=True,text=True)
            result=run('publish.sh')
            if mode.startswith('upgrade'):
                if mode=='upgrade-none':
                    self.assertNotEqual(result.returncode,0)
                    self.assertIn('Already updated',result.stdout)
                    self.assertFalse((out/'backup.ref').exists())
                elif mode in ('upgrade','upgrade-js','upgrade-pruned'):
                    self.assertEqual(result.returncode,0,result.stdout+result.stderr)
                    self.assertEqual((root/'tag').read_text().strip(),'new')
                    for f in ('cloud.html','cloud.css','cloud.js'):
                        self.assertEqual((assets/f).read_bytes(),(out/'ui'/f).read_bytes())
                    result=run('rollback.sh')
                    self.assertEqual(result.returncode,0,result.stdout+result.stderr)
                else:
                    self.assertNotEqual(result.returncode,0)
                    self.assertIn('Previous frontend restored',result.stdout,result.stderr)
                for f in ('cloud.html','cloud.css','cloud.js'):
                    self.assertEqual((assets/f).read_bytes(),before[f])
                reloads=(root/'calls').read_text().count('nginx -s reload')
                self.assertEqual(reloads,2 if mode in ('upgrade','upgrade-fail','upgrade-pruned') else 0)
            elif mode in ('ok','stuck'):
                self.assertEqual(result.returncode,0,result.stdout+result.stderr)
                self.assertTrue((root/'reloaded').exists())
                self.assertEqual((root/'tag').read_text().strip(),'new')
                result=run('rollback.sh')
                if mode=='stuck':
                    self.assertNotEqual(result.returncode,0)
                    self.assertTrue((root/'opt/deckfin-ui/cloud.js').exists())
                    return
                self.assertEqual(result.returncode,0,result.stdout+result.stderr)
            else:
                self.assertNotEqual(result.returncode,0)
                self.assertIn('Previous frontend restored',result.stdout,result.stderr)
            self.assertEqual(config.read_text(),original)
            self.assertEqual(stock.read_text(),'server { listen 80; }')
            if mode!='upgrade-none':self.assertIn('COPY nginx.conf /etc/nginx/nginx.conf',(out/'build/Dockerfile').read_text())
            self.assertEqual((root/'reloaded').exists(),mode in ('upgrade','upgrade-fail','upgrade-pruned'))
            self.assertEqual((root/'tag').read_text().strip(),'previous')
            calls=(root/'calls').read_text()
            self.assertNotIn('compose -f',calls)
            self.assertEqual('commit --pause=false' in calls,mode=='upgrade-pruned')
            # Both images outlive the nightly clean-up, and Compose does not see their keepers.
            if mode!='upgrade-none':
                kept=[l for l in calls.splitlines() if l.startswith('create ')]
                self.assertEqual(len(kept),2)
                self.assertTrue(all('--label com.docker.compose.project= ' in l for l in kept))
            self.assertNotIn('network connect',calls)
            self.assertNotIn('network disconnect',calls)
    def test_update_installed_ui(self): self.exercise('upgrade')
    def test_update_after_the_image_was_pruned(self): self.exercise('upgrade-pruned')
    def test_update_with_unchanged_files(self): self.exercise('upgrade-js')
    def test_same_release_is_refused(self): self.exercise('upgrade-none')
    def test_update_public_failure(self): self.exercise('upgrade-fail')
    def test_multiple_networks_and_rollback(self): self.exercise('ok')
    def test_slow_reload_keeps_assets(self): self.exercise('stuck')
    def test_public_failure_restores_config(self): self.exercise('fail')
if __name__=='__main__':unittest.main()
