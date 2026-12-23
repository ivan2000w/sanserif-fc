# Shouts for the club chant, by several invented voices.
import torch,soundfile as sf,os
from qwen_tts import Qwen3TTSModel
torch.set_num_threads(4);torch.manual_seed(5);os.makedirs('chantsrc',exist_ok=True)
m=Qwen3TTSModel.from_pretrained('design',device_map='cpu',dtype=torch.bfloat16,attn_implementation='sdpa')
who=["Jeune homme français, voix claire","Homme de 50 ans, voix grave et rauque","Femme de 30 ans, voix puissante","Adolescent, voix aiguë","Homme de 35 ans, voix très grave et forte","Femme de 45 ans, voix éraillée"]
I=[w+", supporter de football dans un stade, il crie très fort en scandant chaque syllabe avec le groupe." for w in who]
for name,t in [('allez',"Allez ! Allez ! Allez !"),('sans',"Sans-Sérif !")]:
  w,sr=m.generate_voice_design(text=[t]*6,language=['French']*6,instruct=I,max_new_tokens=60)
  for i,x in enumerate(w):sf.write(f'chantsrc/{name}{i}.wav',x,sr)
  print(name,[round(len(x)/sr,1) for x in w],flush=True)
