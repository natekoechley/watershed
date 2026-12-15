import {clamp} from './basin.js'
const vertex=`#version 300 es
out vec2 pixel;
void main(){
  vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);
  pixel=vec2(p.x,1.-p.y);
  gl_Position=vec4(p*2.-1.,0.,1.);
}`
const fragment=`#version 300 es
precision highp float;
in vec2 pixel;
out vec4 outputColor;
uniform sampler2D land, field, detail, heights;
uniform vec4 frame;
uniform vec2 grid;
uniform float time, contours, photo;
float n(vec2 p){return texture(detail,p/256.).r;}
float depth(vec2 p){return texture(field,p).r;}
float altitude(vec2 p){return texture(heights,p).r;}
float ridge(vec2 p){return (texture(field,p).g-.50196)*2.;}
void main(){
  vec2 uv=frame.xy+pixel*frame.zw;
  if(any(lessThan(uv,vec2(0.)))||any(greaterThan(uv,vec2(1.)))){
    vec2 m=1.-abs(mod(uv,2.)-1.);
    outputColor=vec4(vec3(.035,.061,.067)+textureLod(land,m,6.).rgb*.22,1.);
    return;
  }
  vec2 p=uv*grid;
  vec2 dx=vec2(1./grid.x,0.),dy=vec2(0.,1./grid.y);
  vec4 flow=texture(field,uv);
  vec3 ground=texture(land,uv).rgb;
  float m=dot(ground,vec3(.2126,.7152,.0722));
  float grain=n(p*4.41);
  float edit=(flow.g-.50196)*2.;
  if(abs(edit)>.002){
    float sun=ridge(uv+dx)-ridge(uv-dx)+.6*(ridge(uv+dy)-ridge(uv-dy));
    float coverage=smoothstep(.001,.135,abs(edit));
    vec3 clay=mix(vec3(.18,.125,.09),vec3(.56,.438,.276),smoothstep(-.18,.17,edit));
    clay*=.57+.49*grain+.35*n(p*1.3);
    ground=mix(ground,clay+vec3(.09*m),.88*coverage)+sun*1.21;
  }
  if(contours>0.){
    float alt=(altitude(uv)+edit*.24)*25.;
    float dist=abs(fract(alt+.5)-.5);
    float width=clamp(length(vec2(dFdx(alt),dFdy(alt))),.008,.18);
    ground=mix(ground*.75,vec3(.85,.99,.87),.55*(1.-smoothstep(.0,width,dist)));
  }
  // A continuous surface reconstructed over the simulated columns.
  float d=flow.r;
  if(d>.008){
    vec2 velocity=(flow.ba-.50196)*1.55;
    vec2 slope=vec2(depth(uv+dx)-depth(uv-dx),depth(uv+dy)-depth(uv-dy));
    float speed=min(1.,length(velocity)*2.2);
    vec2 drift=velocity*9.;
    float first=fract(time*.38),second=fract(first+.5);
    vec2 a=p-first*drift,b=p-second*drift;
    vec2 move=vec2(.07,-.13)*time;
    float curl=n(p*.21+move*.58);
    float f=mix(n(a*2.3+move+curl),n(b*2.3+move+curl),abs(2.*first-1.));
    float wave=sin(p.y*4.9+p.x*1.7+time*1.8+f*7.4+curl*8.5);
    float rip=n(p*1.8+vec2(wave*.12,time*.28));
    d+=(curl-.5)*.035+(f-.5)*.024+(grain-.5)*.026;
    float wet=smoothstep(.036,.139,d);
    float shore=smoothstep(.01,.086,d)*(1.-smoothstep(.086,.165,d));
    float fresnel=clamp(slope.x*.78+slope.y*.52,-.25,.25);
    float intensity=smoothstep(.045,.84,d+.07*curl);
    vec3 shallow=vec3(.13,.74,.8)+ground*.28;
    vec3 deep=vec3(.012,.296,.445);
    vec3 water=mix(shallow,deep,pow(intensity,.69));
    water+=vec3(-.045,.055,.064)*(1.-smoothstep(.23,.7,d));
    water*=.85+.35*m+.16*curl;
    water+=(.119*f+.061*rip-.09)+fresnel*.47;
    float lights=smoothstep(.83,1.087,rip*.5+f*.32+.25*wave+.16*grain);
    water+=vec3(.91,.99,1.)*(lights*(.4+.46*speed)+shore*(.1+.26*f)+speed*smoothstep(.53,.93,f)*.29);
    ground=mix(ground*.88,water,wet*.97);
  }
  outputColor=vec4(ground,1.);
}`
function shader(gl,kind,code){
  const s=gl.createShader(kind)
  gl.shaderSource(s,code);gl.compileShader(s)
  if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s))
  return s
}
export class View {
  constructor(canvas){
    this.canvas=canvas
    const gl=this.gl=canvas.getContext('webgl2',{alpha:false,antialias:false,depth:false,preserveDrawingBuffer:false})
    if(!gl){
      this.ctx=canvas.getContext('2d',{alpha:false})
      this.layer=document.createElement('canvas')
      return
    }
    const prog=gl.createProgram()
    gl.attachShader(prog,shader(gl,gl.VERTEX_SHADER,vertex))
    gl.attachShader(prog,shader(gl,gl.FRAGMENT_SHADER,fragment))
    gl.linkProgram(prog)
    if(!gl.getProgramParameter(prog,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(prog))
    gl.useProgram(prog)
    this.uniform=name=>gl.getUniformLocation(prog,name)
    this.textures=['land','field','detail','heights'].map((name,i)=>{
      const tex=gl.createTexture()
      gl.activeTexture(gl.TEXTURE0+i);gl.bindTexture(gl.TEXTURE_2D,tex)
      gl.uniform1i(this.uniform(name),i)
      for(let param of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,param,i===2?gl.REPEAT:gl.CLAMP_TO_EDGE)
      for(let param of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,param,gl.LINEAR)
      return tex
    })
    const noise=Uint8Array.from({length:256*256},()=>Math.random()*256)
    gl.activeTexture(gl.TEXTURE2)
    gl.texImage2D(gl.TEXTURE_2D,0,gl.R8,256,256,0,gl.RED,gl.UNSIGNED_BYTE,noise)
    this.loc=Object.fromEntries(['grid','frame','time','photo','contours'].map(k=>[k,this.uniform(k)]))
  }
  set(scene){
    const {gl}=this,{basin:{w,h,ground},image}=scene
    this.scene=scene
    this.data=new Uint8ClampedArray(w*h*4)
    if(!gl){
      this.layer.width=w;this.layer.height=h
      this.overlay=new ImageData(this.data,w,h)
      return
    }
    gl.activeTexture(gl.TEXTURE0)
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,image)
    gl.generateMipmap(gl.TEXTURE_2D)
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR)
    gl.pixelStorei(gl.UNPACK_ALIGNMENT,1)
    gl.activeTexture(gl.TEXTURE3)
    gl.texImage2D(gl.TEXTURE_2D,0,gl.R8,w,h,0,gl.RED,gl.UNSIGNED_BYTE,Uint8Array.from(ground,v=>Math.min(255,v*2.95)))
    gl.activeTexture(gl.TEXTURE1)
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,w,h,0,gl.RGBA,gl.UNSIGNED_BYTE,null)
    gl.uniform2f(this.loc.grid,w,h)
  }
  draw(frame,t,contours){
    const {gl,scene:{basin:b,image},canvas,data,loc}=this
    if(gl){
      b.encode(data)
      gl.viewport(0,0,canvas.width,canvas.height)
      gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,b.w,b.h,gl.RGBA,gl.UNSIGNED_BYTE,data)
      gl.uniform4fv(loc.frame,frame)
      gl.uniform1f(loc.time,t);gl.uniform1f(loc.contours,+contours)
      gl.drawArrays(gl.TRIANGLES,0,3)
    }else{
      const {ctx:g,layer}=this
      const [x,y,w,h]=frame
      const paint=img=>g.drawImage(img,x*img.width,y*img.height,w*img.width,h*img.height,0,0,canvas.width,canvas.height)
      g.fillStyle='#0c2125';g.fillRect(0,0,canvas.width,canvas.height)
      paint(image)
      for(let i=0;i<b.water.length;i++){
        const d=Math.sqrt(b.water[i]),j=i*4
        if(d>.05){
          const f=clamp(d*.46)
          data[j]=65-f*60;data[j+1]=223-f*139;data[j+2]=245-f*114;data[j+3]=Math.min(226,d*500)
        }else if(Math.abs(b.edits[i])>.05){
          const raised=b.edits[i]>0
          data[j]=raised?166:60;data[j+1]=raised?126:40;data[j+2]=raised?78:23;data[j+3]=Math.abs(b.edits[i])*58
        }else if(contours&&b.ground[i]%3.4<.5){
          data[j]=230;data[j+1]=251;data[j+2]=238;data[j+3]=136
        }else data[j+3]=0
      }
      layer.getContext('2d').putImageData(this.overlay,0,0)
      paint(layer)
    }
  }
}
