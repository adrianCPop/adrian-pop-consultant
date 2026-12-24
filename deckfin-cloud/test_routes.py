"""Regression cases for locating the live Deckfin nginx file without logging its contents."""
import unittest
from release.patch import patched, detect

class Routes(unittest.TestCase):
    def test_layer_upgrade_only_touches_cloud_csp(self):
        from release.patch import layers
        marine,depth=' https://t1.openseamap.org',' https://tiles.emodnet-bathymetry.eu https://ows.emodnet-bathymetry.eu'
        new=patched('server {\nlocation ^~ /deckfin/cloud/ { proxy_pass http://cloud; }\n}')
        self.assertEqual(new.count(marine+depth+';'),3)
        extra='\n# img-src https://tile.openstreetmap.org;'
        for old in (new,new.replace(depth,''),new.replace(marine+depth,'')):self.assertEqual(layers(old+extra),new+extra)
        with self.assertRaises(SystemExit):layers(new.replace(depth,' https://example.invalid'))
        with self.assertRaises(SystemExit):layers('server {}')

    def test_the_service_and_nginx_allow_the_same_pictures(self):
        import re
        from pathlib import Path
        from release.patch import IMAGES
        here=Path(__file__).parent
        self.assertIn(IMAGES,(here/'service/server.py').read_text())
        hosts=set(re.findall(r'https://[a-z0-9.-]+',IMAGES))
        used=set(re.findall(r"url:[^\n]*?(https://[a-z0-9.-]+)",(here/'ui/cloud.js').read_text()))
        self.assertEqual(hosts,used)

    def test_the_visitor_is_named_once_and_only_on_the_cloud_route(self):
        from release.patch import visitor
        source='server {\nlocation ^~ /deckfin/cloud/ {\n proxy_pass http://cloud;\n proxy_set_header Host $host;\n}\nlocation /api { proxy_pass http://b; }\n}'
        new=visitor(source)
        self.assertEqual(new.count('proxy_set_header X-Real-IP $remote_addr;'),1)
        self.assertEqual(visitor(new),new)
        self.assertTrue(new.endswith(source[source.index(' proxy_pass'):]))
        bare=source.replace(' proxy_set_header Host $host;\n','')
        self.assertEqual(visitor(bare),bare)

    def test_the_website_keeps_deckfin_when_it_is_rebuilt(self):
        import tempfile
        from pathlib import Path
        from build import bundle
        from release.patch import layers,visitor
        site=Path(__file__).resolve().parent.parent/'frontend'
        conf=(site/'nginx.conf').read_text()
        self.assertEqual(detect('# configuration file /etc/nginx/nginx.conf:\n'+conf),'/etc/nginx/nginx.conf')
        self.assertEqual(visitor(layers(conf)),conf)
        self.assertIn('COPY deckfin-ui/ /opt/deckfin-ui/',(site/'Dockerfile').read_text())
        with tempfile.TemporaryDirectory() as tmp:
            bundle(Path(tmp)/'x')
            for f in ('cloud.html','cloud.css','cloud.js'):
                self.assertEqual((site/'deckfin-ui'/f).read_bytes(),(Path(tmp)/'x/ui'/f).read_bytes(),'Run: python3 deckfin-cloud/build.py --site')

    def test_detect_live_config_and_ignore_stock_or_commented_locations(self):
        for path in ('/etc/nginx/nginx.conf','/etc/nginx/conf.d/site.conf','/etc/nginx/conf.d/default.conf'):
            dump=('# configuration file /etc/nginx/conf.d/unused.conf:\n'
                  '# location ^~ /deckfin/cloud/ { proxy_pass http://old; }\n'
                  '# configuration file '+path+':\n'
                  'server {\n  location ^~ /deckfin/cloud/ { proxy_pass http://cloud; }\n}\n')
            self.assertEqual(detect(dump),path)
            with self.assertRaises(SystemExit):detect(dump.replace(path,'/etc/nginx/../../etc/private.conf'))
        with self.assertRaises(SystemExit):detect('')
        with self.assertRaises(SystemExit):detect(dump+dump.replace(path,'/etc/nginx/other.conf'))

    def test_proxy_variants_preserve_api_redirect_and_private_simulator(self):
        for proxy in [
            'location ^~ /deckfin/cloud/ { proxy_pass http://deckfin-cloud:8080/; }',
            'location   ^~   /deckfin/cloud/\n { proxy_pass http://cloud_upstream; }',
            'location ^~ /deckfin/cloud/ { set $origin http://deckfin-cloud:8080; proxy_pass $origin; }',
        ]:
            with self.subTest(proxy=proxy):
                simulator='\n'.join('    location = /deckfin/'+p+' { proxy_pass http://deckfin-cloud:8080; }' for p in ['voyage.html','voyage.js','simulator.html','ais.js'])
                redirect='    location = /deckfin/cloud { return 308 /deckfin/cloud/; }'
                source='events {}\nhttp { server {\n'+redirect+'\n    '+proxy+'\n'+simulator+'\n}}'
                result=patched(source)
                self.assertIn(proxy,result)
                self.assertIn(redirect,result)
                self.assertIn(simulator,result)
                self.assertEqual(result.count('location = /deckfin/cloud/'),3)
                with self.assertRaises(SystemExit):patched(result)

    def test_unrelated_or_ambiguous_configs_rejected(self):
        for src in ['server {\n# location ^~ /deckfin/cloud/ { proxy_pass http://foo; }\n}',
                    'server {\nlocation ^~ /deckfin/cloud/ { proxy_pass http://private; }\n}\n'*2,
                    'server {\nlocation ^~ /deckfin/cloud/ {auth_basic "private";proxy_pass http://private;}}',
                    'server {\nlocation ^~ /deckfin/cloud/ { return 403; }}',
                    'server {\nlocation = /deckfin/cloud/cloud.js { return 403; }\nlocation ^~ /deckfin/cloud/ {proxy_pass http://cloud;}}']:
            with self.subTest():
                with self.assertRaises(SystemExit):patched(src)
if __name__=='__main__':unittest.main()
