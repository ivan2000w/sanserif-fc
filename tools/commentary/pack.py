# Packs clips into one file the game can fetch in one go.
# usage: pack.py out.bin kbps channels clip.wav...
import sys,json,struct,subprocess,pathlib,soundfile as sf
out,kbps,ch=sys.argv[1:4];index={};data=b''
for f in sorted(sys.argv[4:]):
 name=pathlib.Path(f).stem
 rate='44100' if ch=='2' else '24000'
 b=subprocess.run(['ffmpeg','-v','error','-i',f,'-ac',ch,'-ar',rate,'-map_metadata','-1','-c:a','libmp3lame','-b:a',kbps+'k','-f','mp3','-'],capture_output=True,check=True).stdout
 index[name]=[len(data),len(b),round(sf.info(f).duration,2)];data+=b
head=json.dumps(index,separators=(',',':')).encode()
open(out,'wb').write(struct.pack('<I',len(head))+head+data)
print(out,len(index),'clips',round(sum(v[2] for v in index.values())),'s',round((len(data)+len(head))/1e6,2),'MB')
