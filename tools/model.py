from playwright.sync_api import sync_playwright
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
 page=b.new_page()
 page.on('console',lambda msg:print(msg.text[:220]))
 page.on('pageerror',lambda e:print(e))
 page.goto('http://localhost:3000/rain/')
 print(page.evaluate("""async()=>{
 const photo=new Image();photo.src='assets/alpine.webp';await photo.decode();
 let c=document.createElement('canvas');c.width=392;c.height=266
 let ctx=c.getContext('2d');ctx.drawImage(photo,0,0,392,266)
 let t=performance.now(),w=new Worker('./depth.js',{type:'module'})
 return new Promise(res=>{
 w.onerror=e=>res(e.message);
 w.onmessage=({data:d})=>{
 if(d.depth)res([d.width,d.height,d.depth.slice(10,20),performance.now()-t])
 if(d.failure)res(d.failure)
 }
 w.postMessage({pixels:ctx.getImageData(0,0,392,266).data,w:392,h:266})
 })}"""))
 b.close()
