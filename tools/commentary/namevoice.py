# Supporters shouting each player's first name, by the six invented voices of
# crowdvoice.py. usage: namevoice.py outdir (needs the VoiceDesign model in ./design)
import torch,soundfile as sf,os,sys,json,pathlib
from qwen_tts import Qwen3TTSModel
here=pathlib.Path(__file__).parent;out=sys.argv[1];os.makedirs(out,exist_ok=True)
said={'Mederic':'Médéric','Severus':'Sévérusse','Theodore':'Théodore','Matteo':'Mattéo','Aiko':'Aïko'}
torch.set_num_threads(4);torch.manual_seed(8)
m=Qwen3TTSModel.from_pretrained('design',device_map='cpu',dtype=torch.bfloat16,attn_implementation='sdpa')
who=["Jeune homme français, voix claire","Homme de 50 ans, voix grave et rauque","Femme de 30 ans, voix puissante","Adolescent, voix aiguë","Homme de 35 ans, voix très grave et forte","Speaker de stade, homme de 40 ans, voix grave et puissante"]
I=[w+", supporter de football dans un stade, il hurle un prénom à pleins poumons avec toute la tribune." for w in who]
I[5]=who[5]+", il lance le prénom du buteur au micro avec énormément d'enthousiasme, en allongeant la dernière syllabe."
for first in sorted({p['full'].split()[0] for p in json.load(open(here/'../../src/roster.json'))}):
 if os.path.exists(f'{out}/{first}5.wav'):continue
 w,sr=m.generate_voice_design(text=[said.get(first,first)+' !']*6,language=['French']*6,instruct=I,max_new_tokens=34)
 for i,x in enumerate(w):sf.write(f'{out}/{first}{i}.wav',x,sr)
 print(first,[round(len(x)/sr,1) for x in w],flush=True)
