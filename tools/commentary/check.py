# Listens back to every clip and lists those that do not match their text.
# usage: check.py jobs.json clips report.json
import json,sys,re,unicodedata,difflib,os,librosa,torch,logging,warnings
warnings.filterwarnings('ignore');logging.disable(50)
from transformers import WhisperProcessor,WhisperForConditionalGeneration as Whisper
jobs,clips,out=json.load(open(sys.argv[1])),sys.argv[2],sys.argv[3]
seen=json.load(open(out)) if os.path.exists(out) else {}
torch.set_num_threads(4)
ears,model=WhisperProcessor.from_pretrained('whisper'),Whisper.from_pretrained('whisper',dtype=torch.float32).eval()
def listen(sounds):
 x=ears(sounds,sampling_rate=16000,return_tensors='pt').input_features
 with torch.no_grad():return ears.batch_decode(model.generate(x,language='french',task='transcribe',max_new_tokens=60),skip_special_tokens=True)
norm=lambda s:re.sub('[^a-z0-9]','',unicodedata.normalize('NFD',s.lower().replace('œ','oe')).encode('ascii','ignore').decode())
todo=[j for j in jobs if os.path.exists(f'{clips}/{j[0]}.wav') and j[0] not in seen]
for at in range(0,len(todo),8):
 part=todo[at:at+8];sound=[librosa.load(f'{clips}/{k}.wav',sr=16000)[0] for k,_,_ in part]
 texts=listen(sound)
 for (key,text,_),y,t in zip(part,sound,texts):
  heard=t;sec=len(y)/16000
  seen[key]=[round(difflib.SequenceMatcher(None,norm(text),norm(heard)).ratio(),2),round(sec,1),round(len(text)/sec),text,heard]
 json.dump(seen,open(out,'w'),ensure_ascii=False,indent=0)
bad={k:v for k,v in seen.items() if v[0]<.72 or v[2]<7 or v[2]>30}
print(len(seen),'checked',len(bad),'to redo')
for k,v in sorted(bad.items(),key=lambda x:x[1][0]):print(k,*v,sep=' | ')
