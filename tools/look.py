from playwright.sync_api import sync_playwright
import socket,urllib.request
addr=socket.gethostbyname(socket.gethostname())
resp=urllib.request.build_opener(urllib.request.ProxyHandler({})).open(f'http://{addr}:3000/rain/')
assert b'Rain on Anything' in resp.read()
print(addr,resp.status)
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox','--enable-unsafe-swiftshader'])
 for w,h in [(1440,900),(390,844),(1024,768),(820,380),(320,568)]:
  page=b.new_page(viewport=dict(width=w,height=h),has_touch=w<900)
  page.on("pageerror",lambda error:print(error))
  page.on('console',lambda msg:print(msg.text) if msg.type in ['error','warning'] else None)
  page.goto('http://localhost:3000/rain/')
  page.wait_for_timeout(1050)
  page.screenshot(path=f'/tmp/r{w}.png')
  print(w,page.evaluate("document.querySelector('#description').innerText"),flush=True)
  page.close()
 b.close()
