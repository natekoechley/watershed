import { Basin } from '../site/basin.js'
import fs from 'node:fs'
const bytes=fs.readFileSync('/tmp/base.raw')
const f=new Basin(300,200,Float32Array.from(bytes,x=>x*.334))
for(let i=0;i<13500;i++){
  f.step(true)
  if(i%1500===0)console.log(i,f.total)
}
fs.writeFileSync('/tmp/long.bin',Uint8Array.from(f.water,x=>Math.min(255,Math.round(100*Math.sqrt(x)))))
