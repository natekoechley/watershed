"""Create a network-free HTML file with an embedded worker, model and runtime."""
from pathlib import Path
import base64,json,mimetypes,re
root=Path(__file__).resolve().parents[1]
site=root/'site'
def encoded(f):return base64.b64encode(f.read_bytes()).decode('ascii')
def data(f):
    mime=mimetypes.guess_type(f.name)[0] or 'application/octet-stream'
    return 'data:'+mime+';base64,'+encoded(f)
html=(site/'index.html').read_text()
html=re.sub('<link rel="preload".*?>','',html)
css=(site/'style.css').read_text()
for f in (site/'assets').glob('*.woff2'):
    css=css.replace('assets/'+f.name,data(f))
html=html.replace('<link rel="stylesheet" href="style.css">','<style>'+css+'</style>')
html=html.replace("mark.svg",data(site/'mark.svg')).replace('assets/alpine-thumb.webp',data(site/'assets/alpine-thumb.webp'))
html=html.replace('The first photo loads about 38 MB of model and runtime files.', 'The depth model and runtime are bundled in this offline file.')
urls={'assets/'+f.name:data(f) for f in (site/'assets').iterdir() if f.suffix in ['.webp','.png','.bin']}
sources=['const urls='+json.dumps(urls)]
for name in ['icons','basin','view','photos','weather','main']:
    src=(site/(name+'.js')).read_text()
    src=re.sub(r'^import .*?$','',src,flags=re.M).replace('export ','')
    src=src.replace("new Worker('./depth.js'","new Worker(workerUrl()")
    src=src.replace("im.src=url","im.src=urls[url]||url").replace("fetch('assets/springs.bin')","fetch(urls['assets/springs.bin'])")
    src=src.replace("thumb:'assets/'+id+'-thumb.webp'","thumb:urls['assets/'+id+'-thumb.webp']")
    src=src.replace("full.src='assets/alpine.webp'","full.src=urls['assets/alpine.webp']")
    src=src.replace("""src="assets/'+id+'-thumb.webp" """.strip(),"""src="'+urls['assets/'+id+'-thumb.webp']+'" """.strip())
    sources.append(src)
worker=(site/'depth.js').read_text()
worker=worker.replace("from './ai/ort.wasm.min.mjs'","from 'RUNTIME_URL'")
worker=worker.replace("new URL('./ai/',self.location.href).href","{mjs:'BINDINGS_URL',wasm:'bundled.wasm'}")
worker=worker.replace("const response=await fetch('./ai/depth.onnx')","const response=new Response(embeddedModel)")
worker=worker.replace("let session","}")
worker=worker.replace("import * as ort from 'RUNTIME_URL'","let ort,session,embeddedModel; const start=async()=>{ort=await import('RUNTIME_URL')")
worker=worker.replace("data:{pixels,w,h}})=>{","""data:{pixels,w,h,model,wasm}})=>{
  if(model){
    embeddedModel=model
    self.ready=start().then(()=>{
      ort.env.wasm.wasmPaths.wasm=URL.createObjectURL(new Blob([wasm],{type:'application/wasm'}))
    })
    return
  }""")
worker=worker.replace('session??=await load()', 'await self.ready;session??=await load()')
sources.append('const workerSource='+json.dumps(worker))
sources=[s.replace("new Worker(workerUrl(),{type:'module'})","bundledWorker()") for s in sources]
sources.append("""
function bundledWorker(){
  const decode=id=>{
    const txt=document.getElementById(id).textContent
    return Uint8Array.fromBase64?Uint8Array.fromBase64(txt):Uint8Array.from(atob(txt),v=>v.charCodeAt(0))
  }
  const src=workerSource.replace('RUNTIME_URL','data:text/javascript;base64,'+document.getElementById('runtime').textContent)
    .replace('BINDINGS_URL','data:text/javascript;base64,'+document.getElementById('bindings').textContent)
  const url=URL.createObjectURL(new Blob([src],{type:'text/javascript'}))
  const thread=new Worker(url)
  const model=decode('model'),wasm=decode('wasm')
  thread.postMessage({model,wasm},[model.buffer,wasm.buffer])
  setTimeout(()=>URL.revokeObjectURL(url),5000)
  return thread
}
""")
extra=[]
for name,fn in [('runtime','ort.wasm.min.mjs'),('bindings','ort-wasm-simd-threaded.mjs'),('wasm','ort-wasm-simd-threaded.wasm'),('model','depth.onnx')]:
    payload=base64.b64encode(b''.join((site/'ai'/('depth.part'+str(i))).read_bytes() for i in range(4))).decode('ascii') if name=='model' else encoded(site/'ai'/fn)
    extra.append('<script type="application/octet-stream" id="'+name+'">'+payload+'</script>')
notices=['ONNX Community Depth Anything V2 Small, Apache-2.0. ONNX Runtime Web 1.22.0, MIT.']
for f in site.rglob('*.txt'):notices.append(f.name+'\n'+f.read_text())
extra.append('<!--\n'+'\n'.join(notices).replace('--','- -')+'\n-->')
html=html.replace('<script type="module" src="main.js"></script>','<script type="module">\n'+'\n'.join(sources)+'\n</script>\n'+'\n'.join(extra))
(root.parent/'Rain-on-Anything.html').write_text(html)
