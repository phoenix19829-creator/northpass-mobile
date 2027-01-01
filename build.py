from pathlib import Path
import base64,sys,shutil,hashlib,json
w=Path(__file__).resolve().parent
v=sys.argv[1] if len(sys.argv)==2 else '1.1.0'
if v not in ['0.8.0', '0.9.0', '1.0.0', '1.1.0']:raise SystemExit('Unknown version')
folder=w/v
img=(w/'assets/station.png').read_bytes()
assert hashlib.sha256(img).hexdigest()=='e1c5406b75286b75f10cbc82f0c19ee5426ca6773091dbbe2e6620371c6667a4'
raw=(folder/'page.html').read_text('utf8')
for tag,body in (('RULESRC',(folder/'rules.js').read_text('utf8')),('APPSRC',(folder/'app.js').read_text('utf8')),('ARTDATA',base64.b64encode(img).decode())):
 assert raw.count(tag)==1;raw=raw.replace(tag,body)
target=folder/'station.html'
compiled=raw.replace(chr(10),chr(13)+chr(10)).encode('utf8')
expected=next(l.split('  ')[0] for l in (w/'SHA256.txt').read_text('utf8').splitlines() if l.endswith('  '+v+'/station.html'))
target.write_bytes(compiled)
print('MATCH' if hashlib.sha256(compiled).hexdigest()==expected else 'MODIFIED',v)
print(v,'station',len(raw))
