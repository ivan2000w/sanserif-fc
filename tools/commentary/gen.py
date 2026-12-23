# usage: gen.py jobs.json outdir seed ; jobs: [[key,text,ref]]
import torch,soundfile as sf,time,json,sys,os
from qwen_tts import Qwen3TTSModel
jobs,out,seed=json.load(open(sys.argv[1])),sys.argv[2],int(sys.argv[3])
os.makedirs(out,exist_ok=True)
torch.set_num_threads(int(os.environ.get('T','4')));torch.manual_seed(seed)
m=Qwen3TTSModel.from_pretrained('base',device_map='cpu',dtype=torch.bfloat16,attn_implementation='sdpa')
refs=json.load(open('refs.json'))
pr={k:m.create_voice_clone_prompt(ref_audio=v[0],ref_text=v[1]) for k,v in refs.items()}
jobs=[j for j in jobs if not os.path.exists(f'{out}/{j[0]}.wav')]
jobs.sort(key=lambda j:(j[2],len(j[1])))
i=0
while i<len(jobs):
  r=jobs[i][2];b=[j for j in jobs[i:i+8] if j[2]==r];i+=len(b);a=time.time()
  w,sr=m.generate_voice_clone(text=[j[1] for j in b],language=['French']*len(b),voice_clone_prompt=pr[r]*len(b),max_new_tokens=int(20+max(len(j[1]) for j in b)*1.6))
  for j,x in zip(b,w): sf.write(f'{out}/{j[0]}.wav',x,sr)
  print(i,len(jobs),round(time.time()-a),[round(len(x)/sr,1) for x in w],flush=True)
