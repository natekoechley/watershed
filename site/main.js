import {clamp} from './basin.js'
import {icon} from './icons.js'
import {View} from './view.js'
import {preset,presets,photograph} from './photos.js'
import {Weather,enableAudio,volume,muteHidden} from './weather.js'

const $=id=>document.getElementById(id)
const world=$('world'),drops=$('drops'),ctx=drops.getContext('2d'),modal=$('modal')
const motion=matchMedia('(prefers-reduced-motion:reduce)')
const view=new View(world),weather=new Weather()
let scene,basin,mode='rain',paused=false,muted=true,requestId=0
let center=[.5,.5],zoom=1,frame=[0,0,1,1],active=null,hover=null,pinch=null,pointers=new Map()
let strokes=[],keyboard=null,photoTask,quality=1,started=false,timer
let last=0,elapsed=0,bank=0,lag=0,handle=0,redraw=true
const coarse=matchMedia('(pointer:coarse)').matches
const choices=$('choices')
if(coarse)$('hint').querySelector('span').textContent='Touch or drag to make it rain'
function announce(text){$('description').textContent=text}
function notice(text,ms=2500){
  $('message').textContent=text;$('message').hidden=false;clearTimeout(timer)
  timer=setTimeout(()=>$('message').hidden=true,ms)
}
function begin(){
  if(!started){$('hint').style.opacity=0;started=true}
}
function describe(){
  if(!basin)return
  let count=0,wet=0,x=0,y=0
  for(let i=0;i<basin.water.length;i++){
    const d=basin.water[i]
    if(d>.05){count++;x+=(i%basin.w)*d;y+=Math.floor(i/basin.w)*d;wet+=d}
  }
  const region=(v,size,words)=>words[Math.floor(clamp(v/(wet*size),0,.999)*3)]
  let zone=region(y,basin.h,['upper','middle','lower'])+' '+region(x,basin.w,['left','center','right'])
  if(zone==='middle center')zone='center'
  const status=count?Math.max(1,Math.round(100*count/basin.water.length))+'% covered in water. Most water lies near the '+zone+'.':'The surface is dry.'
  announce(scene.title+'. '+status+' '+mode+' tool selected.'+(paused?' Paused.':''))
}
function minZoom(){
  if(!scene||scene.id!=='custom')return 1
  const ratio=innerWidth/innerHeight/(scene.image.width/scene.image.height)
  return Math.min(ratio,1/ratio)
}
function camera(){
  if(!scene)return
  const ratio=innerWidth/innerHeight/(scene.image.width/scene.image.height)
  zoom=Math.max(zoom,minZoom())
  let w=Math.min(1,ratio)/zoom,h=Math.min(1,1/ratio)/zoom
  center[0]=w>=1?.5:clamp(center[0],w/2,1-w/2);center[1]=h>=1?.5:clamp(center[1],h/2,1-h/2)
  frame=[center[0]-w/2,center[1]-h/2,w,h]
  wake()
}
function resize(){
  const ratio=Math.min(devicePixelRatio,2,Math.sqrt(2350000/innerWidth/innerHeight))
  world.width=Math.round(innerWidth*ratio*quality);world.height=Math.round(innerHeight*ratio*quality)
  drops.width=Math.round(innerWidth*ratio);drops.height=Math.round(innerHeight*ratio)
  ctx.setTransform(ratio,0,0,ratio,0,0)
  camera()
}
function fit(){zoom=minZoom();center=[.5,.5];camera()}
function at(x,y){
  return {x:(frame[0]+x/innerWidth*frame[2])*basin.w-.5,y:(frame[1]+y/innerHeight*frame[3])*basin.h-.5}
}
function zoomAt(z,x,y){
  const factor=zoom/clamp(z,minZoom(),4)
  center=[center[0]+frame[2]*(x/innerWidth-.5)*(1-factor),center[1]+frame[3]*(y/innerHeight-.5)*(1-factor)]
  zoom=clamp(z,minZoom(),4);camera()
}
function setPaused(p){
  paused=p;icon($('pause'),p?'play':'pause',p?'Resume':'Pause')
  if(p)volume(0)
  wake()
}
function feed(){return scene.id==='alpine'&&$('feed').checked}
function present(surface){
  active=hover=null;weather.clear();strokes=[];sensorOff()
  scene=surface;basin=surface.basin;view.set(scene)
  $('thumb').src=scene.thumb
  $('terrain').querySelector('span').textContent=scene.title
  $('feedRow').hidden=scene.id!=='alpine';$('feed').checked=scene.id==='alpine'
  $('relief').value=100;$('undo').disabled=true
  $('contours').checked=false
  for(let btn of choices.children)btn.setAttribute('aria-pressed',btn.dataset.id===scene.id)
  tilt(0,0);fit();setPaused(false);setMode('rain');describe()
  $('world').style.opacity=1
  document.querySelector('main').style.backgroundImage='none'
}
async function choose(id){
  const ticket=++requestId
  if(photoTask)cancelPhoto()
  closePanels()
  try{
    const surface=await preset(id)
    if(requestId!==ticket)return
    present(surface)
    if(id==='alpine'){
      const full=new Image()
      full.src='assets/alpine.webp'
      full.decode().then(()=>{
        if(scene!==surface)return
        surface.image=full
        view.set(scene);wake()
      }).catch(()=>{})
    }
  }catch(err){console.error(err);notice('Surface unavailable. Try another one.',5000)}
}
function reset(){
  if(!basin)return
  basin.clear();basin.edits.fill(0);basin.relief=1
  basin.water.set(scene.initial);basin.total=scene.initial.reduce((a,b)=>a+b,0)
  present(scene);notice('Watershed reset',1250)
}
function record(){
  if(!basin)return
  const {water,east,south,edits,total}=basin
  strokes.push({water:water.slice(),east:east.slice(),south:south.slice(),edits:edits.slice(),total,feed:$('feed').checked})
  if(strokes.length>12)strokes.shift()
  $('undo').disabled=false
}
function undo(){
  if(!strokes.length)return
  const {feed,...values}=strokes.pop()
  Object.assign(basin,values)
  $('feed').checked=feed;$('undo').disabled=!strokes.length
  weather.clear();wake();describe()
}
function setMode(m){
  mode=m
  for(let el of document.querySelectorAll('[data-mode]'))el.setAttribute('aria-pressed',el.dataset.mode===m)
  announce(m+' tool selected')
  wake()
}
function radius(){
  let size=+$('size').value
  return (mode==='dig'||mode==='dam'?size*.46:mode==='drain'?size*1.55:size)*clamp(1/Math.sqrt(zoom),.55,1.36)*(coarse?.76:1)
}
function stroke(p,strength){
  const r=radius(),v=+$('power').value
  let amount=({rain:.025*v,dam:1.25,dig:1.35,drain:1.4})[mode]*strength
  basin.brush(mode,p.x,p.y,r,amount,strokes.at(-1)?.edits)
  if(mode==='rain'&&!motion.matches)weather.seed(p.x,p.y,r,Math.min(22,Math.ceil(2.6*strength)))
  wake()
}
function drawStart(x,y,key=false){
  if(!basin)return
  const p=at(x,y)
  if(p.x<-.5||p.y<-.5||p.x>basin.w-.5||p.y>basin.h-.5)return
  begin();record()
  active={...p,key}
  stroke(p,mode==='rain'?6:4)
  if(paused)setPaused(false)
}
function drawMove(x,y){
  if(!active)return
  const p=at(x,y)
  const d=Math.hypot(p.x-active.x,p.y-active.y)
  if(d<.15)return
  const n=Math.ceil(d/Math.max(.9,radius()*.35))
  for(let i=1;i<=n;i++){
    stroke({x:active.x+(p.x-active.x)*i/n,y:active.y+(p.y-active.y)*i/n},
      Math.min(2.6,d/n*(mode==='rain'?.9:1.55)))
  }
  Object.assign(active,p)
}
function finish(){
  if(active)describe()
  active=null
  wake()
}
function wake(){
  redraw=true
  if(!handle&&!document.hidden){last=0;handle=requestAnimationFrame(run)}
}
function render(){
  view.draw(frame,motion.matches?0:elapsed,$('contours').checked)
  const cursor=keyboard||hover
  weather.draw(ctx,basin,frame,motion.matches||paused?0:delta,motion.matches,cursor&&{...cursor,r:radius(),keyboard:!!keyboard})
  redraw=false
}
let delta=0
function run(t){
  if(document.hidden){handle=0;return}
  if(!basin){handle=0;return}
  const idle=paused||(!active&&!feed()&&basin.total<.05&&!weather.drops.length)
  if(idle&&!redraw){handle=0;volume(0);return}
  const dt=last?t-last:16
  if(!redraw&&dt<(motion.matches?32:15)){handle=requestAnimationFrame(run);return}
  last=t;delta=Math.min(.066,dt/1000)
  if(!idle){
    if(!motion.matches)lag=dt>23?lag+1:Math.max(0,lag-.45)
    if(lag>25&&quality>.69){quality*=.82;lag=0;resize()}
    elapsed+=delta
    bank+=delta*(motion.matches?29:60)
    const steps=Math.min(4,Math.floor(bank))
    bank-=steps
    for(let i=0;i<steps;i++){
      if(active&&(mode==='rain'||mode==='drain'))stroke(active,1)
      basin.step(feed())
    }
    if(!muted)volume(active&&mode==='rain'?.53:Math.min(.18,basin.total*.00003))
  }
  render()
  handle=requestAnimationFrame(run)
}
function distance(){
  let [a,b]=pointers.values()
  return {d:Math.hypot(a.x-b.x,a.y-b.y),x:(a.x+b.x)/2,y:(a.y+b.y)/2}
}
world.onpointerdown=e=>{
  if(!basin||e.button!==0)return
  e.preventDefault()
  world.focus({preventScroll:true});keyboard=null
  world.setPointerCapture(e.pointerId)
  const x=e.clientX,y=e.clientY
  pointers.set(e.pointerId,{x,y})
  if(pointers.size>1||e.shiftKey){
    if(active){finish();undo()}
    pinch=pointers.size>1?distance():{x,y,d:0}
    return
  }
  drawStart(x,y)
}
world.onpointermove=e=>{
  const x=e.clientX,y=e.clientY
  if(e.pointerType!=='touch')hover={x,y}
  if(pointers.has(e.pointerId)){
    pointers.set(e.pointerId,{x,y})
    if(pinch){
      const current=pointers.size>1?distance():{x,y,d:0}
      center[0]+=frame[2]*(pinch.x-current.x)/innerWidth
      center[1]+=frame[3]*(pinch.y-current.y)/innerHeight
      if(pinch.d>0&&current.d>0)zoomAt(zoom*current.d/pinch.d,current.x,current.y)
      else camera()
      pinch=current
    }else drawMove(x,y)
  }
  wake()
}
world.onpointerleave=()=>{hover=null;wake()}
world.onlostpointercapture=world.onpointerup=world.onpointercancel=e=>{
  if(!pointers.delete(e.pointerId))return
  if(!pointers.size){pinch=null;finish()}
  if(e.pointerType==='touch')hover=null
}
world.onwheel=e=>{
  e.preventDefault()
  zoomAt(zoom*Math.exp(-e.deltaY*.002),e.clientX,e.clientY)
}
world.onblur=()=>{keyboard=null;finish()}
world.onfocus=()=>{
  if(world.matches(':focus-visible'))keyboard={x:innerWidth/2,y:innerHeight/2}
  wake()
}
world.onkeydown=e=>{
  const k=e.key.toLowerCase()
  if(k.startsWith('arrow')){
    e.preventDefault()
    keyboard??={x:innerWidth/2,y:innerHeight/2}
    const inc=e.shiftKey?48:12
    keyboard.x=clamp(keyboard.x+((k==='arrowright')-(k==='arrowleft'))*inc,0,innerWidth)
    keyboard.y=clamp(keyboard.y+((k==='arrowdown')-(k==='arrowup'))*inc,0,innerHeight)
    if(active)drawMove(keyboard.x,keyboard.y)
    wake()
  }
  if(k===' '){
    e.preventDefault()
    keyboard??={x:innerWidth/2,y:innerHeight/2}
    if(!e.repeat)drawStart(keyboard.x,keyboard.y,true)
  }
  if(k==='escape'){finish();world.blur()}
  if(k==='d')describe()
  if(k==='z')undo()
  if(k==='p'){setPaused(!paused);notice(paused?'Paused':'Flow resumed')}
  if(k==='0')fit()
  if(['+','=','-'].includes(k))zoomAt(zoom*(k==='-'?.8:1.25),innerWidth/2,innerHeight/2)
  if(/^[1-4]$/.test(k))setMode(['rain','dam','dig','drain'][+k-1])
}
world.onkeyup=e=>{if(e.key===' ')finish()}
window.addEventListener('blur',()=>{finish();pointers.clear();pinch=null})
window.addEventListener('resize',resize)
motion.addEventListener('change',wake)
document.addEventListener('visibilitychange',()=>{
  if(document.hidden){cancelAnimationFrame(handle);handle=0;finish();muteHidden(true)}
  else{muteHidden(false);wake()}
})
function tilt(x,y){
  if(!basin)return
  const d=Math.max(1,Math.hypot(x,y))
  x/=d;y/=d
  basin.slope=[x*.89,y*.89]
  const rad=$('tilt').clientWidth*.31
  $('tilt').querySelector('b').style.transform='translate('+rad*x+'px,'+rad*y+'px)'
  $('tiltLabel').textContent=d===1&&x===0&&y===0?'Tilt':Math.round(Math.hypot(x,y)*40)+'°'
  wake()
}
let tilting=false,moved=false,reference
function changeTilt(e){
  const r=$('tilt').getBoundingClientRect()
  tilt((e.clientX-r.left-r.width/2)/(r.width*.4),(e.clientY-r.top-r.height/2)/(r.height*.4))
}
$('tilt').onpointerdown=e=>{
  sensorOff();$('tilt').setPointerCapture(e.pointerId)
  tilting=true;moved=false;begin()
}
$('tilt').onpointermove=e=>{if(tilting){moved=true;changeTilt(e)}}
$('tilt').onpointerup=()=>{if(!moved)tilt(0,0);tilting=false}
$('tilt').onpointercancel=()=>tilting=false
$('tilt').onclick=e=>{if(!e.detail){sensorOff();tilt(0,0)}}
$('tilt').onkeydown=e=>{
  if(!e.key.startsWith('Arrow')||!basin)return
  e.preventDefault();sensorOff()
  tilt(basin.slope[0]/.89+.1*((e.key==='ArrowRight')-(e.key==='ArrowLeft')),basin.slope[1]/.89+.1*((e.key==='ArrowDown')-(e.key==='ArrowUp')))
}
function orientation(e){
  if(document.hidden||e.beta==null||e.gamma==null)return
  reference??=[e.gamma,e.beta]
  const x=e.gamma-reference[0],y=e.beta-reference[1]
  const a=(screen.orientation?.angle||0)*Math.PI/180
  tilt((x*Math.cos(a)+y*Math.sin(a))/32,(y*Math.cos(a)-x*Math.sin(a))/32)
}
function sensorOff(){
  window.removeEventListener('deviceorientation',orientation)
  $('sensor').checked=false;reference=null
}
if(coarse&&window.DeviceOrientationEvent)$('sensorRow').hidden=false
$('sensor').onchange=async()=>{
  if(!$('sensor').checked){sensorOff();tilt(0,0);return}
  try{
    if(DeviceOrientationEvent.requestPermission&&await DeviceOrientationEvent.requestPermission()!=='granted')throw Error()
    window.addEventListener('deviceorientation',orientation)
    setTimeout(()=>{if(!reference&&$('sensor').checked){sensorOff();notice('No tilt signal. Drag the level to steer gravity.')}},2400)
  }catch{sensorOff();notice('Use the round level to tilt the surface.')}
}
function closePanels(){
  for(const id of ['tuning','gallery'])$(id).hidden=true
  for(const id of ['terrain','adjust'])$(id).setAttribute('aria-expanded','false')
}
function panel(trigger,id){
  $(trigger).onclick=()=>{
    const opening=$(id).hidden;closePanels()
    if(opening){
      $(id).hidden=false
      $(trigger).setAttribute('aria-expanded','true')
      $(id).querySelector('button')?.focus({preventScroll:true})
    }
  }
}
panel('terrain','gallery');panel('adjust','tuning')
document.addEventListener('pointerdown',e=>{
  if(!e.target.closest('.panel,#terrain,#adjust'))closePanels()
},true)
document.addEventListener('keydown',e=>{
  if(e.key==='Escape')closePanels()
})
function show(content,title){
  closePanels();$('heading').textContent=title
  $('upload').hidden=content!=='upload'
  $('instructions').hidden=content!=='instructions'
  modal.showModal()
}
$('help').onclick=()=>show('instructions','How it works')
$('photo').onclick=()=>show('upload','Rain on your photo')
$('close').onclick=()=>modal.close()
modal.onclick=e=>{
  if(e.target!==modal)return
  const rect=modal.getBoundingClientRect()
  if(e.clientX<rect.left||e.clientX>rect.right||e.clientY<rect.top||e.clientY>rect.bottom)modal.close()
}
for(const [id,name] of Object.entries(presets)){
  const btn=document.createElement('button')
  btn.dataset.id=id
  btn.innerHTML='<img alt="" src="assets/'+id+'-thumb.webp"><span>'+name+'</span>'
  btn.onclick=()=>choose(id)
  choices.append(btn)
}
for(let btn of document.querySelectorAll('[data-mode]'))btn.onclick=()=>{begin();setMode(btn.dataset.mode)}
$('undo').onclick=undo
$('reset').onclick=reset
$('sound').onclick=async()=>{
  try{
    if(muted)await enableAudio()
    muted=!muted
    volume(muted||paused?0:.14)
    icon($('sound'),muted?'mute':'sound',muted?'Turn sound on':'Mute sound')
  }catch{notice('Audio is unavailable in this browser.')}
}
$('contours').onchange=wake
$('size').oninput=wake
$('feed').onchange=()=>{wake();if($('feed').checked)setPaused(false)}
$('relief').oninput=()=>{if(basin)basin.relief=+$('relief').value/100;wake()}
$('dry').onclick=()=>{
  if(!basin)return
  record();basin.clear();weather.clear();$('feed').checked=false
  closePanels();wake();describe()
}
$('fit').onclick=()=>{fit();sensorOff();tilt(0,0);closePanels()}
$('pause').onclick=()=>{setPaused(!paused);closePanels();notice(paused?'Paused · Paint to resume':'Flow resumed')}
$('snapshot').onclick=()=>{
  if(!basin)return
  const canvas=document.createElement('canvas')
  canvas.width=world.width;canvas.height=world.height
  const g=canvas.getContext('2d')
  view.draw(frame,elapsed,$('contours').checked)
  g.drawImage(world,0,0)
  canvas.toBlob(blob=>{
    if(!blob){notice('Could not save the image');return}
    const a=document.createElement('a')
    a.href=URL.createObjectURL(blob)
    a.download='Rain-on-Anything-'+scene.title.replace(/ /g,'-')+'.png'
    a.click();setTimeout(()=>URL.revokeObjectURL(a.href),15000)
    notice('Watershed captured',1600)
  })
}
function cancelPhoto(){
  photoTask?.abort();photoTask=null;$('progress').hidden=true
}
async function pick(file){
  if(!file)return
  begin();modal.close();closePanels();cancelPhoto()
  const ticket=++requestId
  photoTask=new AbortController()
  const {signal}=photoTask
  const progress=(text,percent)=>{
    if(ticket!==requestId||signal.aborted)return
    $('progress').hidden=false
    $('stage').textContent=text+' · '+percent+'%'
    $('progress').querySelector('progress').value=percent
  }
  try{
    const result=await photograph(file,progress,signal)
    if(!result||signal.aborted||ticket!==requestId)return
    present(result)
    notice(result.learned?'Depth mapped · Drag to rain':'Using brightness terrain · Depth model unavailable',3700)
  }catch(err){
    if(!signal.aborted)notice('Couldn’t read that image. Try a JPEG, PNG or WebP.',4500)
  }finally{
    if(ticket===requestId){photoTask=null;$('progress').hidden=true}
  }
}
$('cancel').onclick=cancelPhoto
$('file').onchange=e=>{pick(e.target.files[0]);e.target.value=''}
$('fileLabel').ondragover=e=>{e.preventDefault();$('fileLabel').classList.add('hover')}
$('fileLabel').ondragleave=()=>$('fileLabel').classList.remove('hover')
$('fileLabel').ondrop=e=>{e.preventDefault();$('fileLabel').classList.remove('hover');pick(e.dataTransfer.files[0])}
let cameraStream,attempt=0
function stopCamera(){
  attempt++
  cameraStream?.getTracks().forEach(track=>track.stop())
  cameraStream=null
  $('cameraView').srcObject=null
  $('cameraBox').hidden=true
  $('cameraStatus').hidden=true
  $('fileLabel').hidden=false
  $('useCamera').hidden=!navigator.mediaDevices?.getUserMedia
}
stopCamera()
modal.addEventListener('close',stopCamera)
document.addEventListener('visibilitychange',()=>{if(document.hidden)stopCamera()})
$('stop').onclick=stopCamera
$('useCamera').onclick=async()=>{
  const id=++attempt
  $('cameraStatus').hidden=false
  $('cameraStatus').textContent='Waiting for camera permission…'
  try{
    const stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'environment'},width:{ideal:1600}},audio:false})
    if(id!==attempt||!modal.open||document.hidden){
      stream.getTracks().forEach(track=>track.stop());return
    }
    cameraStream=stream
    $('cameraView').srcObject=stream
    $('fileLabel').hidden=$('useCamera').hidden=$('cameraStatus').hidden=true
    $('cameraBox').hidden=false
    await $('cameraView').play()
  }catch{
    if(id!==attempt)return
    stopCamera()
    $('cameraStatus').hidden=false
    $('cameraStatus').textContent='Camera unavailable. Choose an image from your device instead.'
  }
}
$('snap').onclick=()=>{
  const video=$('cameraView')
  if(!video.videoWidth)return
  const c=document.createElement('canvas')
  c.width=video.videoWidth;c.height=video.videoHeight
  c.getContext('2d').drawImage(video,0,0)
  stopCamera()
  c.toBlob(pick,'image/jpeg',.95)
}
resize();choose('alpine')
