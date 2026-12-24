# Lists every clip to record: [key, spoken text, reference voice].
import json,sys,pathlib
here=pathlib.Path(__file__).parent
lines=json.load(open(here/'lines.json'));names=json.load(open(here/'names.json'))
roster=json.load(open(here/'../../src/roster.json'))
loud={'goal','after','level','lead','far','late','hat','brace','win','champion','pkGoal','pkSave','saveUs','redThem','penFor','freeGoal','penGoal'}
say=lambda s:s.replace('Sanserif','Sans-Sérif')
jobs=[[f'{k}{i}',say(t),'goal' if k in loud else 'hot'] for k,v in lines.items() for i,t in enumerate(v)]
short={7:'Daniel Lopes',18:'Daniel Pereira'}
calls=['{} ! Vas-y !','Allez, {} !','{}, il y va, il y va !','Oh, {} !']
goals=['But ! But {de0} ! {1} !','{0} ! Oui ! But {de1} !','Et c\'est {0} ! Quel but {de1} !']
# Spelt the way they should be said.
said={'Mederic':'Médéric','Severus':'Sévérusse','Theodore':'Théodore','Matteo':'Mattéo','Aiko':'Aïko','Weiss':'Vaïss'}
def name(s):
 for a,b in said.items():s=s.replace(a,b)
 return s
de=lambda s:("d'" if s[0] in 'AEIOUYÉ' else 'de ')+s
for p in roster:
 i=p['id'];first=p['full'].split()[0];full=name(short.get(i,p['full']));first=name(first)
 pair=(full,first) if i%3!=1 and i!=15 else (first,full)
 jobs.append([f'g{i}',goals[{13:2,15:1}.get(i,i%3)].format(*pair,de0=de(pair[0]),de1=de(pair[1])),'goal'])
 jobs.append([f'n{i}',calls[i%4].format(first),'hot'])
to=['à Papa Ours','au Lièvre','à la Tortue','à Humpty Dumpty','à Petit Cochon','au Grand Méchant Loup',"à Pain d'Épice",'au Chat Botté','à Prince Grenouille','à Chantecler','au Père Noël']
for i,(name,line) in enumerate(names['tales']):
 jobs.append([f'tg{i}',line,'hot']);jobs.append([f'tn{i}',f'Attention {to[i]} !','hot'])
json.dump(jobs,open(sys.argv[1],'w'),ensure_ascii=False)
print(len(jobs),sum(len(j[1]) for j in jobs))
