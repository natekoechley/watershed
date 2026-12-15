import {Basin,clamp} from './basin.js'

export const presets={
  alpine:'Alpine Valley',paper:'Crumpled Paper',dunes:'Sand Dunes',silk:'Midnight Silk'
}
function bufferContext(w,h){
  const c=document.createElement('canvas')
  c.width=w;c.height=h
  return c.getContext('2d',{willReadFrequently:true})
}
async function read(url){
  const im=new Image()
  im.src=url
  await im.decode()
  return im
}
export async function preset(id){
  const [image,map,initial]=await Promise.all([
    read('assets/'+(id==='alpine'?'alpine-start':id)+'.webp'),read('assets/'+id+'-height.png'),
    id==='alpine'?fetch('assets/springs.bin').then(r=>r.arrayBuffer()):null])
  const w=300,h=200
  const g=bufferContext(w,h)
  g.drawImage(map,0,0,w,h)
  const samples=g.getImageData(0,0,w,h).data
  const scale=({alpine:.334,paper:.17,dunes:.18,silk:.115})[id]
  const heights=Float32Array.from({length:w*h},(_,i)=>samples[i*4]*scale)
  const basin=new Basin(w,h,heights)
  if(initial){
    basin.water.set(Float32Array.from(new Uint8Array(initial),d=>(d/100)**2))
    for(let i=0;i<4;i++)basin.step(true)
  }
  return {basin,image,id,title:presets[id],thumb:'assets/'+id+'-thumb.webp',initial:basin.water.slice()}
}
function heightmap(arr,w,h,outW,outH){
  // Percentile stretching avoids one extreme value flattening everything else.
  const sorted=arr.slice().sort(),lo=sorted[Math.floor(arr.length*.01)],hi=sorted[Math.floor(arr.length*.99)]
  if(!Number.isFinite(hi-lo)||hi-lo<1e-6)throw Error('No depth variation')
  const heights=new Float32Array(outW*outH)
  for(let i=0;i<heights.length;i++){
    const src=Math.floor(i%outW*w/outW)+w*Math.floor(Math.floor(i/outW)*h/outH)
    heights[i]=clamp((arr[src]-lo)/(hi-lo))*41
  }
  const tmp=heights.slice()
  for(let n=0;n<5;n++){
    for(let i=0;i<tmp.length;i++){
      const l=i%outW===0?i:i-1,r=i%outW===outW-1?i:i+1
      tmp[i]=(heights[l]+heights[i]*2+heights[r])*.25
    }
    for(let i=0;i<tmp.length;i++)heights[i]=((tmp[i-outW]??tmp[i])+2*tmp[i]+(tmp[i+outW]??tmp[i]))*.25
  }
  return heights
}
let worker,killTimer
export function unload(){
  clearTimeout(killTimer);worker?.terminate();worker=null
}
function infer(image,progress,signal){
  const scale=392/Math.max(image.width,image.height)
  let w=Math.max(140,14*Math.round(image.width*scale/14))
  let h=Math.max(140,14*Math.round(image.height*scale/14))
  const context=bufferContext(w,h);context.drawImage(image,0,0,w,h)
  const pixels=context.getImageData(0,0,w,h).data
  return new Promise((resolve,reject)=>{
    clearTimeout(killTimer)
    const fail=e=>{unload();reject(e)}
    signal.addEventListener('abort',()=>fail(Error('Canceled')),{once:true})
    worker??=new Worker('./depth.js',{type:'module'})
    worker.onerror=event=>fail(Error(event.message||'Worker failed to initialize'))
    worker.onmessage=({data})=>{
      if(data.failure)fail(Error(data.failure))
      else if(data.depth){
        clearTimeout(killTimer)
        killTimer=setTimeout(unload,120000)
        resolve(data)
      }else progress(data.step,data.percent)
    }
    worker.postMessage({pixels,w,h},[pixels.buffer])
    killTimer=setTimeout(()=>fail(Error('Model timed out')),90000)
  })
}
export async function photograph(file,progress,signal){
  progress('Opening your photo',1)
  const url=URL.createObjectURL(file)
  let image
  try{image=await read(url)}finally{URL.revokeObjectURL(url)}
  if(signal.aborted)return
  const shrink=Math.min(1,2048/Math.max(image.width,image.height))
  const g=bufferContext(Math.round(shrink*image.width),Math.round(shrink*image.height))
  g.drawImage(image,0,0,g.canvas.width,g.canvas.height)
  image=g.canvas
  const ratio=clamp(image.width/image.height,.25,4)
  const w=Math.round(286*Math.min(1,ratio)),h=Math.round(286*Math.min(1,1/ratio))
  let heights,learned=true
  progress('Loading depth model',2)
  try{
    const d=await infer(image,progress,signal)
    heights=heightmap(d.depth,d.width,d.height,w,h)
  }catch(error){
    if(signal.aborted)return
    console.warn('Using brightness terrain.',error.message)
    learned=false
    const c=bufferContext(w,h)
    c.drawImage(image,0,0,w,h)
    const vals=c.getImageData(0,0,w,h).data
    const levels=Float32Array.from({length:w*h},(_,i)=>.2126*vals[i*4]+.7152*vals[i*4+1]+.0722*vals[i*4+2])
    try{heights=heightmap(levels,w,h,w,h)}catch{heights=new Float32Array(w*h)}
  }
  const basin=new Basin(w,h,heights)
  const thumb=bufferContext(192,124)
  thumb.drawImage(image,0,0,192,124)
  return {image,basin,learned,title:'Your photo',id:'custom',thumb:thumb.canvas.toDataURL('image/jpeg'),initial:basin.water.slice()}
}
