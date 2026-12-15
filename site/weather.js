// Fine rain strokes, impact rings and current tracers drawn over the water.
export class Weather {
  drops=[]
  traces=[]
  clear(){this.drops=[];this.traces=[]}
  seed(x,y,r,count){
    for(let i=0;i<count;i++){
      const angle=Math.random()*Math.PI*2,dist=Math.sqrt(Math.random())*r
      this.drops.push({x:x+Math.cos(angle)*dist,y:y+Math.sin(angle)*dist,t:-Math.random()*.16,duration:.12+.1*Math.random()})
    }
    if(this.drops.length>380)this.drops.splice(0,80)
  }
  draw(c,basin,frame,delta,calm,brush){
    const {w,h,water,east,south}=basin
    const W=innerWidth,H=innerHeight
    const sx=W/(frame[2]*w),sy=H/(frame[3]*h),ox=-frame[0]*w*sx,oy=-frame[1]*h*sy
    c.clearRect(0,0,W,H)
    if(!calm){
      const maxTraces=W>820?320:145
      if(basin.total>0&&this.traces.length<maxTraces){
        for(let i=0;i<100;i++){
          let j=Math.floor(Math.random()*water.length)
          if(water[j]>.04)this.traces.push({x:j%w+.5,y:Math.floor(j/w)+.5,life:.35+Math.random()*1.55})
        }
      }
      c.lineCap='round'
      c.strokeStyle='rgba(226,255,255,.6)';c.lineWidth=1.15
      c.beginPath()
      this.traces=this.traces.filter(p=>{
        const j=Math.floor(p.x)+Math.floor(p.y)*w
        if(p.x<0||p.x>=w||p.y<0||p.y>=h||water[j]<.03||(p.life-=delta)<0)return false
        let speed=Math.min(15,1/(water[j]+.02))
        let dx=(east[j]+(east[j-1]||0))*speed,dy=(south[j]+(south[j-w]||0))*speed
        let x=p.x*sx+ox,y=p.y*sy+oy
        c.moveTo(x,y);c.lineTo(x+dx*9,y+dy*9)
        p.x+=dx*delta*16;p.y+=dy*delta*16
        return true
      })
      c.stroke()
      this.drops=this.drops.filter(p=>{
        p.t+=delta
        if(p.t<0)return true
        const age=p.t-p.duration
        const x=ox+(p.x+.5)*sx,y=oy+(p.y+.5)*sy
        if(age<0){
          c.strokeStyle='#d7f8ffe0';c.lineWidth=1.4
          c.beginPath();c.moveTo(x-age*100,y+age*770);c.lineTo(x-age*100+3,y+age*770-20);c.stroke()
        }else if(age<.31){
          c.strokeStyle='rgba(217,255,255,'+(.8-age*2.55)+')';c.lineWidth=1.25
          c.beginPath();c.ellipse(x,y,1+age*52,1+age*29,0,0,Math.PI*2);c.stroke()
        }else return false
        return true
      })
    }else this.clear()
    if(brush){
      c.beginPath()
      c.strokeStyle='#ffffffdb';c.lineWidth=1.5
      c.setLineDash(brush.keyboard?[]:[4,5])
      c.fillStyle='#ffffff12'
      c.ellipse(brush.x,brush.y,brush.r*sx,brush.r*sy,0,0,Math.PI*2)
      c.fill();c.stroke();c.setLineDash([])
      if(brush.keyboard){c.fillStyle='white';c.beginPath();c.arc(brush.x,brush.y,3,0,Math.PI*2);c.fill()}
    }
  }
}
let audio,gain
export async function enableAudio(){
  if(!audio){
    audio=new AudioContext()
    const source=audio.createBufferSource()
    const data=audio.createBuffer(2,audio.sampleRate*4,audio.sampleRate)
    for(let channel=0;channel<2;channel++){
      const a=data.getChannelData(channel)
      let mid=0,bass=0
      for(let i=0;i<a.length;i++){
        let x=(Math.random()*2-1)
        mid=.83*mid+x*.17;bass=.983*bass+x*.017
        a[i]=.9*mid+.95*bass+x*.12
      }
    }
    gain=audio.createGain();gain.gain.value=0
    source.buffer=data;source.loop=true;source.connect(gain).connect(audio.destination);source.start()
  }
  await audio.resume()
}
export function volume(v){
  if(gain)gain.gain.setTargetAtTime(v,audio.currentTime,.11)
}
export function muteHidden(hidden){
  if(!audio)return
  if(hidden)audio.suspend()
  else audio.resume()
}
