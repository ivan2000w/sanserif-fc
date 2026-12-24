# Takes the music out of a song and keeps the voices, with Kim_Vocal_2.onnx (MIT).
# usage: voices.py song.wav voices.wav
import sys, onnxruntime as ort,torch,numpy as np,soundfile as sf
F,H,D,T=7680,1024,3072,256;s=ort.InferenceSession('Kim_Vocal_2.onnx')
y,sr=sf.read(sys.argv[1],dtype='float32');y=torch.tensor(y.T);n=y.shape[1];chunk=H*(T-1);trim=F//2;gen=chunk-2*trim;w=torch.hann_window(F)
pad=torch.nn.functional.pad(y,(trim,gen+trim));out=torch.zeros(2,n+gen)
for a in range(0,n,gen):
 x=pad[:,a:a+chunk]
 if x.shape[1]<chunk:x=torch.nn.functional.pad(x,(0,chunk-x.shape[1]))
 S=torch.view_as_real(torch.stft(x,F,H,window=w,center=True,return_complex=True)).permute(0,3,1,2).reshape(1,4,F//2+1,T)[:,:,:D]
 S[:,:,:3]*=0
 o=torch.tensor(s.run(None,{s.get_inputs()[0].name:S.numpy()})[0])
 o=torch.nn.functional.pad(o,(0,0,0,F//2+1-D)).reshape(2,2,F//2+1,T).permute(0,2,3,1).contiguous()
 z=torch.istft(torch.view_as_complex(o),F,H,window=w,center=True)[:,trim:trim+gen];out[:,a:a+gen]=z[:,:out.shape[1]-a]
sf.write(sys.argv[2],out[:,:n].T.numpy()*1.009,sr)
