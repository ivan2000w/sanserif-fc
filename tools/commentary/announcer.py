# The stadium announcer calling every player by full name, two takes each.
# Keep the best take of each player as speaker/<ID>.wav for terrace.py.
# surnames.json spells each surname the way it should be said.
# usage: announcer.py takes (needs the VoiceDesign model in ./design)
import torch,soundfile as sf,os,sys,json,pathlib
from qwen_tts import Qwen3TTSModel
here=pathlib.Path(__file__).parent;out=sys.argv[1];os.makedirs(out,exist_ok=True)
last=json.load(open(here/'surnames.json'));said={'Mederic':'Médéric','Severus':'Sévérusse','Theodore':'Théodore','Matteo':'Mattéo','Aiko':'Aïko'}
torch.set_num_threads(4);torch.manual_seed(31)
m=Qwen3TTSModel.from_pretrained('design',device_map='cpu',dtype=torch.bfloat16,attn_implementation='sdpa')
who="Speaker de stade, homme de 40 ans, voix grave et puissante, il annonce le buteur au micro avec énormément d'enthousiasme : le prénom, puis le nom de famille crié plus fort et allongé."
players=json.load(open(here/'../../src/roster.json'));jobs=[]
for take in (0,1):
 for p in players:
  name=p['full'].split()[0];jobs.append((f"{p['id']}_{take}",f"{said.get(name,name)} ! {last[str(p['id'])]} !"))
for i in range(0,len(jobs),8):
 part=jobs[i:i+8];w,sr=m.generate_voice_design(text=[t for _,t in part],language=['French']*len(part),instruct=[who]*len(part),max_new_tokens=48)
 for (key,_),y in zip(part,w):sf.write(f'{out}/{key}.wav',y,sr)
