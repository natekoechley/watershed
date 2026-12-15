import { Basin } from '../site/basin.js'
import assert from 'node:assert/strict'
const w=90,h=76,n=w*h
const field=()=>new Basin(w,h,Float32Array.from({length:n},(_,i)=>14-.123*Math.floor(i/w)))
const run=(b,steps=60)=>{for(let i=0;i<steps;i++)b.step(false,0)}
const centroid=b=>b.water.reduce((sum,d,i)=>sum+Math.floor(i/w)*d,0)/b.total
let b=field()
b.brush('rain',45,22,7,1.7)
let mass=b.water.reduce((a,v)=>a+v)
run(b,14)
assert(Math.abs(mass-b.total)<1e-3)
assert(centroid(b)>24)
assert(b.water.every(d=>d>=0))
let d=field()
for(let x=0;x<w;x++)d.brush('dam',x,35,3.6,2)
d.brush('rain',45,22,7,1.7)
run(d,75)
assert(centroid(d)<35)
const before=d.edits.slice()
for(let y=28;y<=42;y++)d.brush('dig',45,y,4,2.4,before)
run(d,165)
assert(centroid(d)>35)
d.clear()
assert(d.water.every(v=>v===0))
b=field()
b.slope=[0,-.52]
b.brush('rain',45,36,7,2)
run(b,20)
assert(centroid(b)<30)
for(let i=0;i<400;i++){
 b.brush(i%2?'rain':'dam',i%w,(i*13)%h,6,1.4)
 b.step()
}
assert(b.water.every(d=>Number.isFinite(d)&&d>=0))
console.log('Conservation, downhill flow, dam, breach, drainage, tilt, boundedness passed.')
