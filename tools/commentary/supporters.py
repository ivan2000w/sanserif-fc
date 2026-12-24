# Every surname shouted by 24 invented supporters. stand.py turns them into a crowd.
# usage: supporters.py takes [id ...]   surnames, or: supporters.py takes chants
# (needs the VoiceDesign model in ./design)
import torch,soundfile as sf,os,sys,time,json,pathlib
from qwen_tts import Qwen3TTSModel
out=sys.argv[1];names=json.load(open(pathlib.Path(__file__).parent/'surnames.json'))
if sys.argv[2:]==['chants']:names={'sans':'Sans-Sérif','allez':'Allez ! Allez ! Allez','nous':'On est chez nous','allezsans':'Allez Sans-Sérif'}
torch.set_num_threads(4);torch.manual_seed(77)
m=Qwen3TTSModel.from_pretrained('design',device_map='cpu',dtype=torch.bfloat16,attn_implementation='sdpa')
who=["Homme de 20 ans, voix claire et nasale",
 "Homme de 25 ans, voix éraillée, cassée",
 "Homme de 30 ans, voix ronde et chaude",
 "Homme de 35 ans, voix grave et puissante",
 "Homme de 40 ans, voix rauque de fumeur",
 "Homme de 45 ans, voix de baryton",
 "Homme de 50 ans, voix grave et rocailleuse",
 "Homme de 60 ans, voix usée et rauque",
 "Homme de 65 ans, vieux supporter à la voix enrouée",
 "Jeune homme de 18 ans, voix fine et tendue",
 "Homme corpulent, voix très grave, basse profonde",
 "Homme mince, voix de ténor perçante",
 "Homme du sud de la France, voix chantante et forte",
 "Homme parisien, voix sèche et agressive",
 "Femme de 20 ans, voix claire et aiguë",
 "Femme de 25 ans, voix cassée",
 "Femme de 35 ans, voix puissante",
 "Femme de 45 ans, voix grave et rauque",
 "Femme de 60 ans, voix éraillée",
 "Adolescent de 14 ans, voix qui mue",
 "Fille de 12 ans, voix perçante",
 "Garçon de 10 ans, voix aiguë",
 "Homme de 28 ans, voix tendue, à bout de souffle",
 "Homme de 38 ans, voix pleine, meneur de tribune"]
style=["il hurle un nom à pleins poumons dans un stade de football, en allongeant la voyelle, fou de joie.","il crie de toutes ses forces, voix saturée, cri long et rauque de supporter."]
seen={}
for id,text in names.items():
 if text in seen or sys.argv[2:] and sys.argv[2]!='chants' and id not in sys.argv[2:]:continue
 seen[text]=1;d=f'{out}/{id}';os.makedirs(d,exist_ok=True);a=time.time()
 for i in range(0,24,12):
  if os.path.exists(f'{d}/{i+11:02d}.wav'):continue
  w,sr=m.generate_voice_design(text=[text+' !']*12,language=['French']*12,instruct=[who[k]+', '+style[k%2] for k in range(i,i+12)],max_new_tokens=36)
  for k,x in enumerate(w):sf.write(f'{d}/{i+k:02d}.wav',x,sr)
 print(id,text,round(time.time()-a),flush=True)
