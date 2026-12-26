// Angles and modelling notes based on fcsanserif photo posts. No Instagram
// media is downloaded by the game. A slide number is one-based.
const winter='DhLiIwuhEqQ',opening='Dcq-r72ionr',rain='DQXEtLMiHI8'
export const clubViews={
 2:['Dg8AD8LIcfA',2,2.98,.04,'Longueur des cheveux · dos'],
 4:['DUGimDqiIEn',1,-.78,-.16,'Dégradé et moustache'],
 6:[winter,6,.88,.04,'Chignon et ligne du menton'],
 8:['DUJHaGxjCXe',1,-.05,-.2,'Mèches et pommettes'],
 9:[winter,1,.43,-.15,'Sourire et contour du visage'],
 10:['DdUFvvTjQxh',1,-1.45,.11,'Profil et frange'],
 12:['Dfb-D2AiOQm',1,1.14,0,'Tresses et profil'],
 13:[winter,6,-.61,.05,'Boucles et barbe'],
 14:[winter,3,-.62,.02,'Crâne et barbe'],
 15:[opening,4,-1.03,.13,'Profil et boucles'],
 16:[null,0,.43,.01,'Ondulations et mâchoire · photo de profil'],
 18:['DPeUWiHiZvX',3,.04,-.19,'Raie et menton'],
 19:[rain,5,1.27,0,'Nez et barbe · profil'],
 21:[opening,6,-.14,.29,'Coupe et barbe'],
 22:['DP8W_f7gWvn',1,1.27,.23,'Arête du nez et front'],
 24:['DeHpE2LFWcX',1,-.24,.03,'Frange et sourire'],
 26:['C_7-BZkNxOQ',6,-.62,-.07,'Menton et pommettes'],
 28:['DCPgiAnNLuY',6,-1.35,.02,'Profil et mèches'],
 29:['C_7-BZkNxOQ',8,-1.02,.05,'Dégradé et profil'],
 30:['DGQxI-Xgx-D',1,-.34,-.15,'Mâchoire et menton'],
 31:['DP_vv-ciMA-',1,.47,-.25,'Barbe et sourire']
}
export function postLink(id){
 const [post,n]=clubViews[id]
 if(!post)return null
 return 'https://www.instagram.com/fcsanserif/p/'+post+'/'+(n>1?'?img_index='+n:'')
}
