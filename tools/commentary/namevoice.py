# The stadium speaker calling each first name.
# usage: namevoice.py outdir (needs the VoiceDesign model in ./design)
import torch,soundfile as sf,os,sys,json,pathlib
from qwen_tts import Qwen3TTSModel
out=sys.argv[1];os.makedirs(out,exist_ok=True)
said={'Mederic':'Médéric','Severus':'Sévérusse','Theodore':'Théodore','Matteo':'Mattéo','Aiko':'Aïko'}
torch.set_num_threads(4);torch.manual_seed(8)
m=Qwen3TTSModel.from_pretrained('design',device_map='cpu',dtype=torch.bfloat16,attn_implementation='sdpa')
who="Speaker de stade, homme de 40 ans, voix grave et puissante, il lance le prénom du buteur au micro avec énormément d'enthousiasme, en allongeant la dernière syllabe."
for p in json.load(open(pathlib.Path(__file__).parent/'../../src/roster.json')):
 name=p['full'].split()[0]
 if os.path.exists(f'{out}/{name}5.wav'):continue
 w,sr=m.generate_voice_design(text=[said.get(name,name)+' !'],language=['French'],instruct=[who],max_new_tokens=34)
 sf.write(f'{out}/{name}5.wav',w[0],sr);print(name,round(len(w[0])/sr,1),flush=True)
