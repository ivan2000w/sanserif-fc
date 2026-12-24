"""Grass, jersey cloth and skies for the game, from public-domain scans.

python3 -I tools/graphics/make.py SOURCES
SOURCES holds the files named in README.md. Writes assets/decor/*.webp.
"""
import sys
from pathlib import Path
import numpy as np
from PIL import Image
Image.MAX_IMAGE_PIXELS=None

src=Path(sys.argv[1]);out=Path(__file__).parents[2]/'assets'/'decor';out.mkdir(parents=True,exist_ok=True)
SUN=np.array([39,57,23])/np.linalg.norm([39,57,23])  # as in src/scene.js

def load(name,mode='RGB'):
    return np.asarray(Image.open(src/name).convert(mode)).astype('f4')/255
def save(a,name,q):
    im=Image.fromarray((np.clip(a,0,1)*255+.5).astype('u1'));im.save(out/name,quality=q,method=6)
    print(name,im.size,(out/name).stat().st_size//1024,'KB')
def blur(a,s):
    # Wraps round, so that a repeating picture still repeats.
    f=np.fft.rfft2(a);y=np.fft.fftfreq(a.shape[0])[:,None];x=np.fft.rfftfreq(a.shape[1])[None]
    return np.fft.irfft2(f*np.exp(-2*(np.pi*s)**2*(x*x+y*y)),a.shape)

# Grass: how each point differs from the average, with the light of the
# afternoon sun on the blades. The sun never moves, so it can be painted in.
c=load('Grass005_Color.jpg')**2.2;n=load('Grass005_NormalGL.jpg')*2-1
n/=np.linalg.norm(n,axis=2,keepdims=True)
light=np.clip(n[...,0]*SUN[0]-n[...,1]*SUN[2]+n[...,2]*SUN[1],0,1)/SUN[1]
c*=(.35+.65*light)[...,None]
low=np.stack([blur(c[...,i],90) for i in range(3)],-1)
c=c/low
grey=c.mean(2,keepdims=True)
save((.5*(grey+.3*(c-grey)))**(1/2.2),'herbe.webp',50)

# Jersey cloth: only its relief, without the large waves of the scan.
h=load('Fabric070_Height.png','L')
h=h-blur(h,40);h=.5+h/(6*h.std())
save(np.asarray(Image.fromarray((np.clip(h,0,1)*255).astype('u1')).resize((1024,1024),Image.LANCZOS))/255.,'maille.webp',45)

# Skin: pores in red, the finer grain of arms and legs in green.
def relief(name):
    h=load(name,'L');h=h-blur(h,30);return np.clip(.5+h/(6*h.std()),0,1)
g=[np.asarray(Image.fromarray((relief(n)*255).astype('u1')).resize((512,512),Image.LANCZOS))/255. for n in ('HumanSkin005_Height.png','HumanSkin003_Height.png')]
save(np.stack([g[0],g[1],(g[0]+g[1])/2],-1),'peau.webp',70)

# Skies: the upper half of a panorama, turned and coloured, on the dome of
# src/weather.js, which reaches a little below the horizon.
def sky(a,turn,name,grade,size=(2048,512)):
    w,h=size;up=int(h*.5/.53)
    a=np.roll(a[:a.shape[0]//2],int(turn*a.shape[1]),1)
    a=np.stack([np.asarray(Image.fromarray(a[...,i]).resize((w,up),Image.LANCZOS)) for i in range(3)],-1)
    a=grade(np.clip(a,0,None))
    a=np.concatenate([a,np.repeat(a[-1:],h-up,0)])
    # A little noise keeps the soft gradients free of steps.
    save(a+np.random.default_rng(4).normal(0,.006,(h,w,1)),name,93)
def day(a):
    a=a/np.percentile(a,93);a=a/(1+.32*a)*1.12
    grey=a.mean(2,keepdims=True)
    return np.clip((grey+1.55*(a-grey))*np.array([.92,1.06,1.22]),0,1)**(1/2.2)
def dusk(a):
    grey=a.mean(2,keepdims=True);a=np.clip(grey+1.35*(a-grey),0,None)
    return (a**1.25)*np.array([.52,.5,.62])
def storm(a):
    grey=a.mean(2,keepdims=True)
    return np.clip(grey+.6*(a-grey),0,1)**1.35*np.array([.4,.47,.56])
import OpenEXR
e=OpenEXR.File(str(src/'DaySkyHDRI037B.exr')).channels()['RGBA'].pixels[::2,::2,:3].astype('f4')
e=np.nan_to_num(e,nan=50.,posinf=50.).clip(0,50)
sky(e,.415-.501,'ciel-0.webp',day)
sky(load('EveningSkyHDRI022B.jpg'),.27,'ciel-1.webp',dusk)
sky(load('EveningSkyHDRI028B.jpg'),0,'ciel-2.webp',storm)
