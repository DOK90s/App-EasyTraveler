# Serve from the repository root and open /check in a fresh private WebKit profile.
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
class Handler(SimpleHTTPRequestHandler):
 def do_GET(self):
  if self.path.startswith('/result?'):
   self.send_response(204);self.end_headers();return
  if self.path!='/check':return super().do_GET()
  self.send_response(200);self.send_header('Content-Type','text/html');self.end_headers()
  self.wfile.write(__import__('pathlib').Path('index.html').read_bytes()+b"""<script>
function report(msg){fetch('/result?'+encodeURIComponent(msg))}
report('start')
window.onerror=m=>report(m)
if(!sessionStorage.f){
const trip={id:crypto.randomUUID(),trip:'Scozia',destination:'Edimburgo',start:'2027-05-29',end:'2027-06-02',budget:500,bookings:[{id:crypto.randomUUID(),kind:'Alloggio',title:'Hotel Aurora',status:'Confermato',cost:120,notes:'',reference:'',url:''}]};
localStorage.setItem('easytraveler-v5-trips-route-v8',JSON.stringify({active:0,trips:[trip],schemaVersion:8}));sessionStorage.f=1}
onload=()=>setTimeout(async()=>{
try{
const w=document.querySelector('textarea[name=wish]');w.value='Giorno 29 aeroporto Edimburgo alle 18:30 con zaini';w.form.requestSubmit();
const p=document.querySelector('#evening-preview');
if(!p.innerText.includes('Hotel Aurora')||p.querySelectorAll('article').length!==5)throw Error('preview');
const req=ETDataChoice.ask('city','test');document.querySelector('[value=wifi]').click();
if(await req)throw Error('wifi');
window.confirm=()=>true;ETEveningUI.apply();
if(JSON.parse(localStorage['easytraveler-v5-trips-route-v9']).trips[0].activities.length!==5)throw Error('apply');
report('PASS')}catch(e){report(String(e))}
},800)
</script>""")
ThreadingHTTPServer(('127.0.0.1',8137),Handler).serve_forever()
