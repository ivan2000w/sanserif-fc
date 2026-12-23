# Halve the render and fill colour under the transparent edge.
import sys,numpy as np;from PIL import Image;from scipy.ndimage import distance_transform_edt as edt
im=Image.open(sys.argv[1]).convert('RGBA');a=np.array(im).astype(np.float32);A=a[...,3:]/255
W,H=im.width//2,im.height//2
pm=np.concatenate([a[...,:3]*A,a[...,3:]],2).reshape(H,2,W,2,4).mean((1,3));al=pm[...,3:]/255;rgb=pm[...,:3]/np.maximum(al,1e-3)
i=edt(al[...,0]<.35,return_distances=False,return_indices=True);rgb=rgb[i[0],i[1]]
d=np.dstack([np.clip(rgb,0,255),pm[...,3]]).round().astype('uint8')
Image.fromarray(d).save(sys.argv[2],quality=82,method=6,exact=True)
