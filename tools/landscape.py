"""Generate original terrain reliefs and color textures from mathematical surfaces."""
from pathlib import Path
from scipy.ndimage import map_coordinates, gaussian_filter as blur,maximum_filter1d
from scipy.interpolate import CubicSpline
import numpy as np,sys,ctypes as ct
from PIL import Image
root=Path(__file__).resolve().parents[1]/'site/assets'
W,H=1920,1280
Y,X=np.indices((H,W),dtype='f')
x,y=X/W,Y/H
rand=np.random.default_rng(823)
def clamp(f): return np.clip(f,0,1)
def noise(s,dx=0,dy=0):
    n=rand.standard_normal((int(H/s+5),int(W/s+5)),dtype='f')
    return map_coordinates(n,((Y+dy)/s+2,(X+dx)/s+2),order=3,mode='reflect')
def rgb(a):return np.array(a,dtype='f')
def mix(a,b,t):return a+(b-a)*clamp(t)[...,None]
def save(name,color,z,quality=89):
    c=Image.fromarray(np.uint8(np.clip(color,0,255)))
    c.save(root/(name+'.webp'),quality=quality,method=5)
    if name=='alpine':
        c.resize((768,512),Image.Resampling.LANCZOS).save(root/'alpine-start.webp',quality=72,method=5)
    c.thumbnail((1120,800));c.save('/tmp/'+name+'.jpg',quality=94)
    c.thumbnail((240,160));c.save(root/(name+'-thumb.webp'),quality=88)
    print(name,z.min(),z.max())
    # The height field is stored separately from albedo, so shadows don't become dams.
    zz=blur(z,1.2).reshape(320,4,480,4).mean(axis=(1,3))
    Image.fromarray(np.uint8(np.round(255*clamp((zz-zz.min())/np.ptp(zz))))).save(root/(name+'-height.png'))
def light(z,k=1,ray=True):
    dy,dx=np.gradient(z*k)
    diffuse=(dx*.87+dy*.53+.68)/np.sqrt(1+dx*dx+dy*dy)/1.23
    shadow=np.zeros_like(z)
    if ray:
        for d in [2,4,7,10,14,20,27,37,48,60,75,92,110,131,154,182,215,250,290,335,380,440]:
            a=int(d*.52);b=int(d*.86)
            shadow[a:,b:]=np.maximum(shadow[a:,b:],(z[:-a,:-b]-z[a:,b:])*k/d)
    sun=clamp((.94-shadow)*6)
    ao=np.zeros_like(z)
    for r in [3,14,64]:
        down=blur(z[::max(1,r//4),::max(1,r//4)],min(r,4))
        ao+=(np.asarray(Image.fromarray(down).resize((W,H)))-z)*k/r
    return clamp(diffuse)*sun,np.clip(1-ao*.43,.46,1.28),np.hypot(dx,dy)
def alpine():
    warp=lambda: noise(125)*19+noise(43)*6+noise(17)*1.7+noise(6)*.47
    wx,wy=warp(),warp()
    a=Y+wy*.6
    mid=CubicSpline([-.2,0,.13,.275,.38,.5,.595,.692,.81,1,1.18],[.41,.485,.465,.537,.49,.415,.47,.579,.535,.445,.56])(a/H).astype('f')
    offset=(X+wx*.74)-mid*W
    dist=np.abs(offset)
    # Tributaries join the meandering centerline.
    val=dist.copy()
    for side,yy,m in [(-1,.43,.54),(1,.319,.45),(1,.67,.57),(-1,.92,.58)]:
        arm=np.abs(a-yy*H+np.maximum(0,side*offset)*m+wy*.39)
        val=np.minimum(val,arm*.94+dist*.24+np.maximum(0,-side*offset)+34)
    f=noise(310,wx,wy)*32+noise(160,wx,wy)*24
    for s,g in [(192,64),(89,30),(47,13),(21,5),(9,2.1),(4,.81),(2,.38)]:
        f+=g*(.52-np.abs(noise(s,wx*.46,wy*.48)))
    width=28+38*np.exp(-((y-.478)/.092)**2)+26*np.exp(-((y-.827)/.072)**2)
    edge=clamp((dist-width)/125)
    bed=np.maximum(dist-width,0)
    land=val*.38+23+f
    h=land*(.12+.88*edge)+bed*.03
    z=np.maximum(6+h,bed*.135+11)+.095*(H-Y)
    z=z.astype('f')
    lib=ct.CDLL('/tmp/erosion.so')
    lib.erode(ct.c_void_p(z.ctypes.data),W,H,int(W*H*.68))
    # Distinct shelves and a narrow stream bed with two broad basins.
    floor=(H-Y)*.095+5+4*np.sin(y*18)
    depth=clamp((dist-width*.36)/(width*1.4))
    z=z*depth+floor*(1-depth)
    z+=noise(14)*1.5+noise(4)*.245+noise(1.6)*.115
    z=z.astype('f')
    sun,ao,steep=light(blur(z,.59),1.02)
    detail=noise(2)*.07+noise(7)*.10+noise(26)*.15+noise(93)*.15
    altitude=z-(H-Y)*.074
    turf=mix(rgb([59,98,42]),rgb([179,177,83]),.45+detail+altitude*.001)
    stone=mix(rgb([69,71,73]),rgb([183,169,139]),.38+detail*.94)
    stone=mix(stone,rgb([213,197,156]),clamp((.28-steep)*3)*.42)
    bare=clamp((steep-.68)*1.63+detail*.61+(altitude-157)*.012)
    mottled=noise(54)+noise(24)*.56+noise(8)*.42
    woods=clamp((122-altitude)*.048+mottled*.53)*clamp((bed-5)/39)*clamp((1.3-steep)*2)
    ground=mix(turf,rgb([28,74,49]),woods*.9)
    color=mix(ground,stone,bare)
    # Sunlit snow ridges
    ice=clamp((altitude-212+detail*82-steep*42+noise(35)*15)*.041)
    color=mix(color,rgb([239,246,250]),ice)
    shade=rgb([.29,.406,.55])*ao[...,None]
    color=color*(shade+rgb([1.31,1.11,.79])*sun[...,None])+rgb([4,10,18])
    # Forest crowns and shadows from individual procedural trees.
    from PIL import ImageDraw
    img=Image.fromarray(np.uint8(np.clip(color,0,255)))
    draw=ImageDraw.Draw(img,'RGBA')
    patches=np.where((rand.random(x.shape)<.13*woods**1.25)&(bare<.35))
    trees=[]
    for j,i in zip(*patches):
        size=rand.uniform(1.5,7.4);lum=sun[j,i]*rand.uniform(.51,1.24)
        draw.line((i,j,i+size*1.12,j+size*.5),fill=(5,15,18,119),width=max(1,int(size*.49)))
        trees.append((int(i),int(j),size,lum))
    for i,j,size,lum in trees:
        p=i-size*.38;q=i+size*.36
        draw.polygon([(p,j),(i,j-size*1.42),(q,j)],(8,27,25,200))
        draw.polygon([(p,j),(i,j-size*1.42),(i,j-.4)],(int(19+lum*69),int(43+lum*78),int(36+lum*18),225))
    color=np.asarray(img).astype('f')
    color+=rand.normal(0,1.3,(H,W,1))
    color=mix(color,rgb([159,183,200]),(.05+.13*(1-y)**3)*clamp(1.1-sun*.8))
    save('alpine',color,z,80)
if __name__=='__main__':alpine()
