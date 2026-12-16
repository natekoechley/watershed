// This worker receives resized pixels, never the source file or its metadata.
import * as ort from './ai/ort.wasm.min.mjs'
ort.env.wasm.numThreads=1
ort.env.wasm.wasmPaths=new URL('./ai/',self.location.href).href
let session
async function load(){
  const total=27258801
  let chunks=[],length=0
  for(let part=0;part<4;part++){
    const response=await fetch('./ai/depth.part'+part)
    if(!response.ok)throw Error('Missing model part')
    const reader=response.body.getReader()
    for(;;){
      const {done,value}=await reader.read()
      if(done)break
      length+=value.length;chunks.push(value)
      postMessage({step:'Loading depth model',percent:Math.min(72,Math.round(length/total*72))})
    }
  }
  postMessage({step:'Preparing the model',percent:75})
  const data=await new Blob(chunks).arrayBuffer()
  chunks=[]
  return ort.InferenceSession.create(data,{executionProviders:['wasm'],graphOptimizationLevel:'all'})
}
onmessage=async({data:{pixels,w,h}})=>{
  try{
    session??=await load()
    postMessage({step:'Mapping hills and valleys',percent:88})
    const N=w*h,input=new Float32Array(N*3)
    const mean=[.485,.456,.406],sd=[.229,.224,.225]
    for(let i=0;i<N;i++)for(let j=0;j<3;j++)input[j*N+i]=(pixels[i*4+j]/255-mean[j])/sd[j]
    const res=await session.run({[session.inputNames[0]]:new ort.Tensor('float32',input,[1,3,h,w])})
    const prediction=res[session.outputNames[0]]
    const [height,width]=prediction.dims.slice(-2)
    const depth=new Float32Array(prediction.data)
    postMessage({depth,width,height},[depth.buffer])
  }catch(err){postMessage({failure:String(err.message)})}
}
