# The speaker's first names (voice 5) and the supporters' surnames (voices 0-4).
# surnames.json spells each surname the way it should be shouted.
# usage: namevoice.py outdir (needs the VoiceDesign model in ./design)
import torch,soundfile as sf,os,sys,json,pathlib
from qwen_tts import Qwen3TTSModel
here=pathlib.Path(__file__).parent;out=sys.argv[1];os.makedirs(out,exist_ok=True)
said={'Mederic':'Médéric','Severus':'Sévérusse','Theodore':'Théodore','Matteo':'Mattéo','Aiko':'Aïko'}
torch.set_num_threads(4);torch.manual_seed(8)
m=Qwen3TTSModel.from_pretrained('design',device_map='cpu',dtype=torch.bfloat16,attn_implementation='sdpa')
who=["Jeune homme français, voix claire","Homme de 50 ans, voix grave et rauque","Femme de 30 ans, voix puissante","Adolescent, voix aiguë","Homme de 35 ans, voix très grave et forte","Speaker de stade, homme de 40 ans, voix grave et puissante"]
I=[w+", supporter de football dans un stade, il hurle un nom à pleins poumons avec toute la tribune." for w in who]
I[5]=who[5]+", il lance le prénom du buteur au micro avec énormément d'enthousiasme, en allongeant la dernière syllabe."
roster=json.load(open(here/'../../src/roster.json'));last=json.load(open(here/'surnames.json'))
jobs=[(p['full'].split()[0],said.get(p['full'].split()[0],p['full'].split()[0]),[5]) for p in roster]
jobs+=[(f"s{p['id']}",last[str(p['id'])],[0,1,2,3,4]) for p in roster]
# Extra takes: namevoice.py outdir s22 s0 ... records five more for those.
redo=sys.argv[2:]
if redo:torch.manual_seed(21);jobs=[j for j in jobs if j[0] in redo]
shift=5 if redo else 0
for key,text,voices in jobs:
 if os.path.exists(f'{out}/{key}{voices[-1]}.wav' if voices==[5] else f'{out}/{key}_{voices[-1]+shift}.wav'):continue
 w,sr=m.generate_voice_design(text=[text+' !']*len(voices),language=['French']*len(voices),instruct=[I[v] for v in voices],max_new_tokens=34)
 for v,x in zip(voices,w):sf.write(f'{out}/{key}{v}.wav' if voices==[5] else f'{out}/{key}_{v+shift}.wav',x,sr)
 print(key,text,[round(len(x)/sr,1) for x in w],flush=True)
