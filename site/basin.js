// A shallow height-field fluid. Each cell stores a column of water, with one
// signed discharge per shared face. Positive flux is east or south.
export const clamp=(n,lo=0,hi=1)=>Math.max(lo,Math.min(hi,n))
export class Basin {
  constructor(w,h,ground) {
    this.w=w; this.h=h
    const n=w*h
    this.ground=ground
    this.water=new Float32Array(n)
    this.edits=new Float32Array(n)
    this.surface=new Float32Array(n)
    this.east=new Float32Array(n)
    this.south=new Float32Array(n)
    this.limit=new Float32Array(n)
    this.total=0
    this.relief=1
    this.slope=[0,0]
    this.steps=0
  }
  clear(){
    this.water.fill(0);this.east.fill(0);this.south.fill(0)
    this.total=0
  }
  brush(mode,x,y,r,amount,prior=null){
    const {w,h,water,edits}=this
    const right=Math.min(w-1,Math.ceil(x+r)),bottom=Math.min(h-1,Math.ceil(y+r))
    for(let j=Math.max(0,Math.floor(y-r));j<=bottom;j++)
      for(let i=Math.max(0,Math.floor(x-r));i<=right;i++){
        const k=j*w+i
        const d=((x-i)**2+(y-j)**2)/(r*r)
        if(d>=1)continue
        const f=(1-d)**2
        if(mode==='rain'||mode==='drain'){
          const before=water[k]
          water[k]=clamp(before+(mode==='rain'?amount:-amount)*f,0,60)
          this.total+=water[k]-before
        }else{
          // A stroke is swept once over the terrain regardless of event rate.
          // A notch through a ridge first restores the original channel.
          const base=prior?prior[k]:0
          if(mode==='dam'){
            edits[k]=Math.max(edits[k],Math.min(19,base+6*f))
          }else{
            const target=base>0?base*(1-clamp(f*2.5)):Math.max(-19,base-1.8*f)
            edits[k]=Math.min(edits[k],target)
          }
        }
      }
  }
  springs(){
    const {w,h}=this
    // A headwater and several tributaries. All their routes are simulated.
    this.brush('rain',w*.485,3,4,.152)
    this.brush('rain',w*.307,h*.231,2.8,.051)
    this.brush('rain',w*.709,h*.126,2.9,.05)
    this.brush('rain',w*.633,h*.486,2.9,.048)
    this.brush('rain',w*.296,h*.714,3,.049)
  }
  step(feed=false,evaporation=.00016){
    if(feed)this.springs()
    const {w,h,water:q,ground,edits,surface:z,east:u,south:v,limit:m,relief,slope}=this
    const n=w*h, sx=slope[0],sy=slope[1]
    for(let i=0;i<n;i++)z[i]=relief*ground[i]+edits[i]+q[i]
    for(let i=0;i<n;i++){
      const right=i%w!==w-1,down=i<n-w
      // Gravity accelerates the flow. Friction damps motion on shallow ground.
      u[i]=right && (q[i]+q[i+1]>0) ? .82*u[i]+.204*(z[i]-z[i+1]+sx) : 0
      v[i]=down && (q[i]+q[i+w]>0) ? .82*v[i]+.204*(z[i]-z[i+w]+sy) : 0
      if(q[i]===0){m[i]=0;continue}
      const out=Math.max(0,u[i])+Math.max(0,v[i])+(i?Math.max(0,-u[i-1]):0)+(i>=w?Math.max(0,-v[i-w]):0)
      m[i]=out>q[i]*.96?q[i]*.96/out:1
    }
    // Limit all outgoing fluxes together so no donor can be overdrawn.
    for(let i=0;i<n;i++){
      u[i]*=u[i]<0?m[i+1]:m[i]
      v[i]*=v[i]<0?m[i+w]:m[i]
    }
    let mass=0
    for(let i=0;i<n;i++){
      let d=q[i]-u[i]-v[i]+(i?u[i-1]:0)+(i>=w?v[i-w]:0)
      if(i>=n-w||i<w||i%w===0||i%w===w-1)d*=.43
      q[i]=Math.max(0,d-evaporation)
      mass+=q[i]
    }
    this.total=mass
    this.steps++
  }
  encode(pixels){
    const {water,edits,east,south,w}=this
    for(let i=0;i<water.length;i++){
      const k=i*4,d=water[i]
      pixels[k]=Math.min(255,Math.sqrt(d)*105)
      pixels[k+1]=128+edits[i]*6.5
      const gain=82/(.045+d)
      pixels[k+2]=clamp(128+(east[i]+(i?east[i-1]:0))*gain,0,255)
      pixels[k+3]=clamp(128+(south[i]+(i>=w?south[i-w]:0))*gain,0,255)
    }
  }
}
