import * as T from 'three'
const TAU=Math.PI*2
// Each ring lists height above the local pivot, width, depth and optional forward offset.
function form(rings,n=12){
 const xyz=[],idx=[]
 for(let [y,w,d,z=0] of rings){
 let j=xyz.length/3
 for(let k=0;k<n;k++){
 let a=TAU*k/n,u=j+k,v=j+(k+1)%n
 xyz.push(w*Math.sin(a),y,d*Math.cos(a)+z)
 if(j)idx.push(u-n,v-n,u,v-n,v,u)
 }}
 let g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(xyz,3));g.setIndex(idx);g.computeVertexNormals();return g
}
const styles=["4dc", "3dl", "3dl", "4al", "4bc", "2dl", "3dt", "4dk", "1db", "4bh", "4bc", "4dc", "2dc", "3db", "2ds", "3ds", "4dc", "4dc", "3dc", "3dc", "3db", "3dc", "4bc", "3ds", "4dc", "3dc", "4ds", "3ac", "4ac", "1db", "2dl", "3dl"]
export function buildTeam({make,scene,tex,flat,dark,people,roster}){
 let shapes=[
 form([[-.06,0,0],[-.045,.165,.112],[.045,.177,.121],[.12,.16,.107],[.239,.17,.108],[.382,.213,.129],[.476,.226,.115],[.523,.166,.09],[.55,.076,.073],[.554,0,0]],20),
 form([[-.126,.03,.036,.05],[-.097,.072,.087,.022],[-.02,.097,.111,.005],[.046,.096,.112],[.1,.074,.08],[.128,0,0]],16),
 form([[-.085,.01,.02,-.067],[-.052,.08,.058,-.05],[.024,.1,.11,-.009],[.067,.106,.115],[.12,.092,.108],[.145,.05,.063],[.151,0,0]],16),
 new T.SphereGeometry(1,10,7),
 form([[-.28,.107,.115],[-.262,.115,.122],[-.12,.125,.129],[.044,.104,.117],[.065,.018,.01]]),
 form([[-.475,.051,.058],[-.408,.064,.069],[-.296,.085,.092],[-.127,.101,.097],[0,.04,.051]]),
 form([[-.433,.039,.044],[-.32,.044,.05],[-.175,.067,.078,-.018],[-.104,.064,.067],[-.06,.057,.061],[-.04,.053,.059]]),
 form([[-.211,.061,.068],[-.18,.072,.077],[-.039,.081,.08],[.015,.065,.07],[.041,.04,.04],[.05,0,0]]),
 form([[-.31,.036,.037],[-.245,.043,.044],[-.116,.057,.061],[-.015,.045,.049],[.012,.015,.02]]),
 form([[-.068,0,0],[-.064,.061,.138,.069],[-.024,.064,.143,.063],[.007,.058,.116,.035],[.052,.048,.059],[.061,0,0]]),
 new T.CylinderGeometry(1,1,1,12)
 ]
 let mat=new T.MeshStandardMaterial({roughness:.78})
 let jersey=mat.clone()
 jersey.onBeforeCompile=fx=>{
 fx.vertexShader='varying vec3 coords;\n'+fx.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\ncoords=position;')
 fx.fragmentShader='varying vec3 coords;\n'+fx.fragmentShader.replace('#include <color_fragment>','#include <color_fragment>\nfloat wave=coords.x*170.+.3*sin(coords.y*22.);float stripe=smoothstep(.91,.99,cos(wave));diffuseColor.rgb+=.012*stripe;diffuseColor.rgb*=.93+.07*sin(coords.y*46.+2.*sin(coords.x*17.));')
 }
 let pools=shapes.map((g,index)=>{let a=new T.InstancedMesh(g,index===0?jersey:mat,520);a.castShadow=true;a.frustumCulled=false;a.instanceMatrix.setUsage(T.DynamicDrawUsage);scene.add(a);return a})
 const dummy=new T.Object3D(),color=new T.Color()
 let numbers=tex(2048,1024,c=>{c.fillStyle='white';c.textAlign='center';c.font='900 94px Arial';for(let i=0;i<100;i++)c.fillText(i,i%16*128+64,Math.floor(i/16)*128+103,118)})
 let names=tex(1024,512,c=>{c.fillStyle='white';c.textAlign='center';c.font='bold 38px Arial';for(let p of roster)c.fillText(p.name.toUpperCase(),p.id%4*256+128,Math.floor(p.id/4)*64+47,240)})
 let chest=tex(512,256,c=>{c.fillStyle='white';c.textAlign='center';c.font='bold 84px Arial';c.fillText('SANSERIF',256,210);c.beginPath();c.arc(405,59,46,0,TAU);c.fill();c.fillStyle='#bb9450';c.font='bold 25px Arial';c.fillText('SFC',405,68)})
 const badge=(map,w,h)=>make(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map,transparent:true,depthWrite:false}),0,0,0)
 let vs=people.map(()=>({num:badge(numbers,.245,.25),surname:badge(names,.296,.069),front:badge(chest,.325,.162),shadow:flat(.84,.49,.011,dark),last:-1}))
 function draw(p,i,show){
 let v=vs[i];v.num.visible=v.shadow.visible=show;v.surname.visible=show&&(!p.side||p.club);v.front.visible=show&&(!p.side||p.club)&&!!p.slot
 if(!show)return
 let {ang,x,z,side,id,no}=p,cs=Math.cos(ang),sn=Math.sin(ang)
 let k=side&&!p.club?(i*3)%32:roster[id].k,st=styles[k]
 let skin=[0,0x673926,0x905334,0xc48760,0xe1ac85][+st[0]],hair={d:0x221916,b:0x70402b,a:0xb3864d}[st[1]]
 let shirt=!p.slot?(side?0xfac019:0x04ad91):side?0xd52033:0x122445
 let trim=side?0xffedcd:0xf2f4f7,shorts=p.slot&&side?0xe9e7dd:shirt,socks=p.slot&&side?0xb9182a:shirt,boots=[0xff9e25,0xe3e6f2,0x202026,0x54dfd0,0xff4e56][k%5]
 const run=Math.min(1,Math.hypot(p.vx,p.vz)/6),a=p.phase,slide=Math.min(1,(p.slide||0)*5),dive=p.dive||0,tilt=dive*1.3
 const ht=1+((k*13)%7-3)*.014,base=.93+.056*run*Math.sin(2*a)-slide*.65-Math.abs(dive)*.4,lean=.08+run*.22-p.kick*.26-slide*.84
 const H=base*ht+(p.lift||0)
 function piece(j,l,y,f,c,rx=0,rz=0,w=1,h=1,d=1){
 let L=l*Math.cos(tilt)-(y-base)*Math.sin(tilt),Y=(y-base)*Math.cos(tilt)+l*Math.sin(tilt)
 dummy.position.set(x+L*cs+f*sn,H+Y*ht,z+f*cs-L*sn)
 dummy.rotation.set(rx,ang,rz+tilt,'YZX');dummy.scale.set(w,h*ht,d);dummy.updateMatrix()
 let b=pools[j];b.setMatrixAt(b.count,dummy.matrix);b.setColorAt(b.count++,color.set(c))
 }
 function body(j,l,y,f,c,w=1,h=1,d=1){
 piece(j,l,base+y*Math.cos(lean)-f*Math.sin(lean),y*Math.sin(lean)+f*Math.cos(lean),c,lean,0,w,h,d)}
 body(0,0,0,0,shirt);body(10,0,.552,0,skin,.066,.144,.065);body(10,0,.547,.003,trim,.087,.022,.082)
 body(1,0,.71,.019,skin)
 for(let s of [-1,1]){
 body(3,.094*s,.706,.015,skin,.015,.034,.021)
 body(3,.038*s,.716,.125,0x33221c,.013,.006,.005)
 body(3,.037*s,.733,.125,hair,.023,.004,.006)}
 body(3,0,.691,.13,skin,.016,.025,.016);body(3,0,.655,.119,0x824d3d,.025,.003,.003)
 if(st[2]!=='s')body(2,0,.709,.015,hair,1.02,st[2]==='b'?1.24:1,1.02)
 if(st[2]==='l'||st[2]==='t')body(3,0,st[2]==='t'?.862:.63,-.084,hair,.088,st[2]==='t'?.057:.126,.071)
 if(st[2]==='b')for(let u=-2;u<=2;u++)body(3,.037*u,.797,.091,hair,.031,.044,.04)
 if([0,1,2,6,7,11,12,14,15,16,17,18,23,25,31].includes(k))body(3,0,.634,.061,hair,.077,.053,.064)
 if(k===9||k===20)body(10,0,.766,.013,trim,.108,.032,.124)
 if(k===5)body(3,0,.791,.009,0x12131c,.111,.098,.125)
 for(let s of [-1,1]){
 let phase=a+(s>0?0:Math.PI),wave=Math.sin(phase)*run
 let thigh=-.108-.64*wave-(s===1?p.kick*1.27:-p.kick*.16)-slide*(s>0?1.2:1.69)
 let shin=thigh+.19+run*(.41+.48*Math.cos(phase))+slide*(s>0?0:1.18)
 let l=s*.109,ky=base-.426*Math.cos(thigh),kf=-.426*Math.sin(thigh),ay=ky-.427*Math.cos(shin),af=kf-.427*Math.sin(shin)
 piece(4,l,base,0,shorts,thigh);piece(5,l,base,0,skin,thigh)
 piece(3,l,ky,kf,skin,0,0,.065,.068,.07)
 piece(6,l,ky,kf,socks,shin);piece(10,l,ky-.086*Math.cos(shin),kf-.086*Math.sin(shin),trim,shin,0,.066,.024,.069)
 piece(9,l,Math.max(.074,ay),af,boots,Math.max(-.4,Math.min(.68,shin*.6)),0)
 let shoulder=.454,uy=base+shoulder*Math.cos(lean),uf=shoulder*Math.sin(lean),upper=wave*.86+.20+s*p.kick*.47,bend=upper-.47-run*.91,spread=s*(.23+p.kick*.79+Math.abs(dive)*1.69)
 let ex=s*.206+.30*Math.sin(spread),ey=uy-.3*Math.cos(upper)*Math.cos(spread),ef=uf-.3*Math.sin(upper)
 piece(7,.206*s,uy,uf,shirt,upper,spread)
 piece(10,s*.206+.19*Math.sin(spread),uy-.19*Math.cos(upper)*Math.cos(spread),uf-.19*Math.sin(upper),trim,upper,spread,.068,.024,.075)
 piece(8,s*.206,uy,uf,skin,upper,spread,1.18,1,1.18)
 piece(3,ex,ey,ef,skin,0,0,.049,.054,.053)
 let yaw=spread*.8
 piece(8,ex,ey,ef,skin,bend,yaw,1,.93,1)
 piece(3,ex+.298*Math.sin(yaw),ey-.3*Math.cos(bend)*Math.cos(yaw),ef-.30*Math.sin(bend),p.slot?skin:trim,bend,yaw,.043,.078,.05)
 }
 if(v.last!==no){v.last=no;let u=v.num.geometry.attributes.uv;for(let j=0;j<4;j++)u.setXY(j,(no%16+j%2)/16,1-(Math.floor(no/16)+Math.floor(j/2))/8);u.needsUpdate=true}
 if((!side||p.club)&&v.identity!==id){v.identity=id;let u=v.surname.geometry.attributes.uv;for(let j=0;j<4;j++)u.setXY(j,(id%4+j%2)/4,1-(Math.floor(id/4)+Math.floor(j/2))/8);u.needsUpdate=true}
 v.num.material.color.set(!p.slot&&side?0x132542:0xfff7e3)
 for(let [obj,s] of [[v.num,-1],[v.front,1],[v.surname,-1]]){
 let dy=(obj===v.surname?.474:.321)*Math.cos(lean)-s*.137*Math.sin(lean),f=(obj===v.surname?.474:.321)*Math.sin(lean)+s*.137*Math.cos(lean),l=-dy*Math.sin(tilt)
 obj.position.set(x+cs*l+sn*f,H+ht*dy*Math.cos(tilt),z+cs*f-sn*l);obj.rotation.set(lean,ang,tilt,'YZX');if(s<0)obj.rotateY(Math.PI)
 }
 v.shadow.position.set(x,.011,z)
 }
 return (team,duel)=>{
 pools.forEach(m=>m.count=0)
 team.forEach((p,i)=>draw(p,i,!duel||p===duel.kicker||p===duel.keeper))
 pools.forEach(m=>{m.instanceMatrix.needsUpdate=true;if(m.instanceColor)m.instanceColor.needsUpdate=true})
 }
}
