from landscape import *
def paper():
    # Half-plane creases, softened locally
    z=np.zeros_like(x)
    xx=X+noise(93)*8+noise(24)*1.6
    yy=Y+noise(110)*6+noise(19)*1.25
    for size,number,strength in [(560,13,.35),(310,25,.31),(142,65,.27),(64,147,.19),(32,262,.14)]:
        for i in range(number):
            cx,cy=int(rand.random()*W),int(rand.random()*H)
            a=rand.random()*6.28
            reg=(slice(max(0,cy-size),cy+size),slice(max(0,cx-size),cx+size))
            dx=xx[reg]-cx;dy=yy[reg]-cy
            r=clamp(1-(dx*dx+dy*dy)/(size*size))
            crease=dx*np.cos(a)-dy*np.sin(a)
            z[reg]+=strength*rand.choice([-1,1])*r*r*np.abs(crease)
    z=blur(z,1.25)+noise(4)*.2+noise(1.4)*.06
    sun,ao,slope=light(z,.91)
    color=(rgb([112,117,126])*ao[...,None]+rgb([153,140,117])*sun[...,None])
    color+=rand.standard_normal((H,W,1))*3.3
    save('paper',color,z,76)
def dunes():
    xx=(X+noise(340)*43+noise(119)*9)
    yy=Y+noise(375)*59
    k=xx*.012+yy*.009+np.sin(yy*.014+xx*.002)*.7
    z=75*(np.cos(k)+np.cos(2*k-.94)*.25+np.cos(3*k-1.86)*.106)+noise(390)*24+noise(130)*10
    z+=.52*np.sin(xx*1.29+Y*.52+noise(23)*1.2+np.cos(k)*7)
    sun,ao,s=light(z,.81)
    color=mix(rgb([104,38,45]),rgb([255,199,130]),sun)*ao[...,None]**.32
    color+=rgb([17,4,-9])+rand.standard_normal((H,W,1))*5
    save('dunes',color,blur(z,2),77)
def silk():
    a=np.sqrt((X-1290)**2+(Y-151)**2)
    t=np.arctan2(Y-151,X-1290)
    r=(a+noise(370)*61+np.cos(t*3)*67)
    k=.037*r+np.sin(t*7)*1.55+np.sin(.008*r)*3.4+.7*np.cos(13*t)
    z=31*np.sin(k)+11*np.cos(1.9*k+r*.017)+4*np.sin(2*k+.5)+noise(207)*19
    z=blur(z,4.5)
    sun,ao,s=light(z,.6,False)
    color=mix(rgb([20,13,46]),rgb([107,85,180]),sun**2.5)*ao[...,None]
    color+=rgb([129,120,100])*(sun**13)[...,None]
    color+=rand.standard_normal((H,W,1))*2.5
    save('silk',color,z,80)
paper()
dunes()
silk()
