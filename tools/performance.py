from playwright.sync_api import sync_playwright
from pathlib import Path
import time
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox','--enable-unsafe-swiftshader','--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream'])
 page=b.new_page(viewport=dict(width=390,height=844),has_touch=True)
 page.on('console',lambda msg:print(msg.text[:200]) if msg.type=='error' else None)
 errors=[]
 page.on('pageerror',lambda e:errors.append(str(e)))
 client=page.context.new_cdp_session(page)
 client.send('Network.enable')
 client.send('Network.setCacheDisabled',{'cacheDisabled':True})
 client.send('Network.emulateNetworkConditions',{'offline':False,'latency':85,'downloadThroughput':500000,'uploadThroughput':192000})
 page.goto('http://localhost:3000/rain/',wait_until='commit')
 page.wait_for_function("document.querySelector('#description')?.innerText.includes('Alpine Valley')")
 print('Ready at 4 Mbps and 85 ms RTT',page.evaluate('performance.now()'),flush=True)
 page.touchscreen.tap(280,230)
 print('Tapped at',page.evaluate('performance.now()'),flush=True)
 assert page.is_enabled('#undo')
 client.send('Network.emulateNetworkConditions',{'offline':False,'latency':0,'downloadThroughput':-1,'uploadThroughput':-1})
 page.set_default_timeout(8500)
 page.tap('#photo')
 page.tap('#useCamera')
 page.wait_for_function('document.querySelector("video").videoWidth>0')
 page.screenshot(path='/tmp/camera-test.png')
 page.tap('#snap')
 assert page.evaluate('document.querySelector("video").srcObject===null')
 page.wait_for_function("document.querySelector('#terrain').innerText.includes('Your photo')",timeout=65000)
 print(page.inner_text('#message'))
 assert 'Depth mapped' in page.inner_text('#message')
 assert not errors,errors
 b.close()
