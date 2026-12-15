from PIL import Image
import numpy as np
import subprocess
a=Image.open('site/assets/alpine-height.png').resize((300,200),Image.Resampling.BILINEAR)
a=np.asarray(a)
a.tofile('/tmp/base.raw')
subprocess.run(['node','tools/headwater.mjs'],check=True)
w=np.fromfile('site/assets/springs.bin','uint8').reshape(200,300)
print(np.percentile(w,[80,85,90,95,99,100]))
Image.fromarray(w).resize((900,600)).save('/tmp/checkwater.png')
