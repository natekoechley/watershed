from playwright.sync_api import sync_playwright
from pathlib import Path
base=Path(__file__).resolve().parents[1]
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox','--enable-unsafe-swiftshader'])
 page=b.new_page(viewport=dict(width=880,height=680))
 failed=[]
 page.on('request',lambda r:failed.append(r.url[:130]) if r.url.startswith('http') else None)
 page.on('pageerror',lambda e:print('error',str(e)[:240],flush=True))
 page.on('console',lambda msg:print(msg.type,msg.text[:190],flush=True))
 page.context.set_offline(True)
 page.set_content((base.parent/'Rain-on-Anything.html').read_text(),timeout=60000)
 page.wait_for_function("document.querySelector('#description').textContent.includes('Alpine Valley')",timeout=7000)
 page.click('#terrain')
 page.click('[data-id="dunes"]')
 page.wait_for_function("document.querySelector('#terrain').innerText.includes('Sand Dunes')")
 page.click('#photo')
 page.set_input_files('#file',str(base/'site/assets/alpine-start.webp'))
 page.wait_for_function("document.querySelector('#terrain').innerText.includes('Your photo')",timeout=65000)
 msg=page.inner_text('#message')
 print(msg,failed)
 page.screenshot(path='/tmp/offline-photo.png')
 assert not failed and 'Depth mapped' in msg
 b.close()
