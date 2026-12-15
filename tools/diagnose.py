from playwright.sync_api import sync_playwright
from pathlib import Path
import base64
base=Path(__file__).resolve().parents[1]
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
 page=b.new_page()
 page.on('pageerror',lambda e:print('error',str(e)[:270]))
 page.on('console',lambda msg:print('console',msg.text[:270]))
 path=base/'site/ai/ort.wasm.min.mjs'
 url='data:text/javascript;base64,'+base64.b64encode(path.read_bytes()).decode()
 for addr in ['about:blank','http://localhost:3000/rain/mark.svg']:
  page.context.set_offline(False)
  page.goto(addr)
  page.context.set_offline(True)
  for typ,src in [('classic',"postMessage('ok')"),('module',"postMessage('ok')"),('module',"import * as ort from '"+url+"';postMessage(ort.env.versions)"),('classic',"import('"+url+"').then(ort=>postMessage(ort.env.versions)).catch(e=>postMessage(String(e)))")]:
   print(addr,typ,len(src),page.evaluate("""([src,type])=>new Promise(res=>{
   let w=new Worker(URL.createObjectURL(new Blob([src],{type:'text/javascript'})),{type})
   w.onerror=e=>res(['err',e.message,e.type])
   w.onmessage=({data})=>res(data)
   setTimeout(()=>res('timeout'),2000)
   })""",[src,typ]))
 b.close()
