import {useEffect,useRef,useState} from "react";
import {createPortal} from "react-dom";
import * as THREE from "three";
import type {PitchFrame} from "./pitchEngine";

export interface Clip {minute:number;frame:PitchFrame}
interface Props {clips:Clip[];start?:number;kits:{primary:string;secondary:string}[];nameOf:(id:number)=>string;numberOf:(id:number)=>number|undefined;teams:[string,string];display:(minute:number)=>string;onClose:()=>void}

const L=105,W=68,END=10.5,SHOT=2.6,HIT=3.45;
const wx=(p:[number,number])=>(p[0]/100-.5)*L, wz=(p:[number,number])=>(p[1]/100-.5)*W;
const clamp=(v:number,a=0,b=1)=>Math.min(b,Math.max(a,v)), ease=(t:number)=>t*t*(3-2*t);
const rand=(seed:number)=>()=>((seed=seed*16807%2147483647)/2147483647);

function pitchTexture(){
 const k=16,c=document.createElement("canvas");c.width=(L+10)*k;c.height=(W+10)*k;const g=c.getContext("2d")!;
 for(let i=0;i<23;i++){g.fillStyle=i%2?"#3a8b3f":"#33803a";g.fillRect(i*5*k,0,5*k,c.height);}
 const r=rand(7);for(let i=0;i<26000;i++){g.fillStyle=r()>.5?"#ffffff09":"#0000000f";g.fillRect(r()*c.width,r()*c.height,2,5);}
 g.translate(5*k,5*k);g.scale(k,k);g.strokeStyle="#f2fff2";g.lineWidth=.13;g.fillStyle="#f2fff2";
 g.strokeRect(0,0,L,W);g.beginPath();g.moveTo(L/2,0);g.lineTo(L/2,W);g.stroke();g.beginPath();g.arc(L/2,W/2,9.15,0,7);g.stroke();
 for(const s of [0,1]){g.save();if(s){g.translate(L,0);g.scale(-1,1);}
  g.strokeRect(0,W/2-20.16,16.5,40.32);g.strokeRect(0,W/2-9.16,5.5,18.32);g.beginPath();g.arc(11,W/2,.2,0,7);g.fill();g.beginPath();g.arc(11,W/2,9.15,-.93,.93);g.stroke();g.restore();}
 g.beginPath();g.arc(L/2,W/2,.25,0,7);g.fill();
 const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=4;return t;
}
function crowdTexture(colors:string[]){
 const c=document.createElement("canvas");c.width=512;c.height=256;const g=c.getContext("2d")!,r=rand(31);g.fillStyle="#161b22";g.fillRect(0,0,512,256);
 for(let y=0;y<256;y+=8)for(let x=0;x<512;x+=6){if(r()<.1)continue;const q=r();g.fillStyle=q<.42?colors[0]:q<.6?colors[1]:["#c9a58b","#e8e8e8","#30363f","#5d6b7a"][r()*4|0];g.fillRect(x+r()*2,y+3,4,5);g.fillStyle=["#d9b08c","#a87b58","#f0cdb0"][r()*3|0];g.fillRect(x+1+r()*2,y,2.6,3);}
 const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.wrapS=THREE.RepeatWrapping;return t;
}
function boardTexture(){
 const c=document.createElement("canvas");c.width=2048;c.height=64;const g=c.getContext("2d")!;["DOKSAN DAKİKA","2027","SAHADA YAZILIR","DD27"].forEach((s,i)=>{g.fillStyle=["#0b2f6b","#a3151f","#0d5a3a","#1a1a1a"][i];g.fillRect(i*512,0,512,64);g.fillStyle="#fff";g.font="800 40px Arial";g.textAlign="center";g.fillText(s,i*512+256,46,480);});
 const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.wrapS=THREE.RepeatWrapping;return t;
}
function numberSprite(text:string){
 const c=document.createElement("canvas");c.width=256;c.height=56;const g=c.getContext("2d")!;g.font="700 32px Arial";const w=Math.min(246,g.measureText(text).width+24);
 g.fillStyle="#08120ed0";g.beginPath();g.roundRect(128-w/2,4,w,46,10);g.fill();g.fillStyle="#fff";g.textAlign="center";g.fillText(text,128,38,236);
 const s=new THREE.Sprite(new THREE.SpriteMaterial({map:new THREE.CanvasTexture(c),depthTest:false,transparent:true}));s.scale.set(5.2,1.14,1);return s;
}

/** Oyuncu gövde parçaları tek çizimde (instanced) çizilir; 22 oyuncu 7 çizim çağrısıdır. */
class Squad {
 parts:Record<string,THREE.InstancedMesh>={};group=new THREE.Group();private m=new THREE.Matrix4();private base=new THREE.Matrix4();private part=new THREE.Matrix4();private e=new THREE.Euler();private q=new THREE.Quaternion();private one=new THREE.Vector3(1,1,1);private v=new THREE.Vector3();
 constructor(n:number){
  const add=(k:string,g:THREE.BufferGeometry,rough=.85)=>{const x=new THREE.InstancedMesh(g,new THREE.MeshStandardMaterial({roughness:rough}),n);x.castShadow=true;x.frustumCulled=false;this.parts[k]=x;this.group.add(x);};
  const torso=new THREE.CapsuleGeometry(.2,.34,4,10);torso.scale(1.15,1,.72);add("torso",torso);
  const shorts=new THREE.CylinderGeometry(.21,.25,.3,10);shorts.scale(1.05,1,.8);add("shorts",shorts);
  add("head",new THREE.SphereGeometry(.125,12,10));const hair=new THREE.SphereGeometry(.133,12,8,0,Math.PI*2,0,1.5);add("hair",hair);
  const limb=(r:number,h:number)=>{const g=new THREE.CapsuleGeometry(r,h,3,8);g.translate(0,-h/2,0);return g;};
  for(const s of ["L","R"]){add("arm"+s,limb(.055,.48));add("thigh"+s,limb(.085,.32));add("shin"+s,limb(.065,.36));add("boot"+s,(()=>{const g=new THREE.BoxGeometry(.1,.08,.27);g.translate(0,-.44,.06);return g;})());}
 }
 color(i:number,shirt:string,shorts:string,skin:string,hair:string){const c=new THREE.Color(),set=(k:string,v:string)=>this.parts[k].setColorAt(i,c.set(v));set("torso",shirt);set("shorts",shorts);set("head",skin);set("hair",hair);for(const s of ["L","R"]){set("arm"+s,skin);set("thigh"+s,skin);set("shin"+s,shorts);set("boot"+s,"#15181c");}}
 private put(k:string,i:number,x:number,y:number,z:number,rx=0,rz=0){this.q.setFromEuler(this.e.set(rx,0,rz));this.part.compose(this.v.set(x,y,z),this.q,this.one);this.m.multiplyMatrices(this.base,this.part);this.parts[k].setMatrixAt(i,this.m);return this.m;}
 private child=new THREE.Matrix4();
 pose(i:number,x:number,z:number,yaw:number,speed:number,phase:number,o:{kick?:number;arms?:number;dive?:number;diveSide?:number;jump?:number}={}){
  const run=clamp(speed/6),sw=Math.sin(phase)*(.15+run*.75),dive=o.dive??0,lean=.05+run*.18;
  this.e.set(lean*(1-dive),yaw,dive*1.45*(o.diveSide??1),"YXZ");this.q.setFromEuler(this.e);this.e.order="XYZ";
  this.base.compose(new THREE.Vector3(x,(o.jump??0)+Math.abs(Math.cos(phase))*.05*run+dive*.55*(1-dive)*2,z),this.q,this.one);
  this.put("torso",i,0,1.24,0);this.put("shorts",i,0,.93,0);this.put("head",i,0,1.68,.02);this.put("hair",i,0,1.7,0);
  for(const [s,d] of [["L",1],["R",-1]] as const){
   const up=o.arms??0,arm=dive?-2.9*dive:-sw*d*.95*(1-up)-2.75*up;
   this.put("arm"+s,i,d*.27,1.47,0,arm,d*(.14+up*.25));
   let th=sw*d,kn=Math.max(0,-Math.cos(phase)*d)*run*1.35+.05;if(d<0&&o.kick){th=-o.kick*1.15;kn=o.kick<0?1.2:.05;}
   this.child.copy(this.put("thigh"+s,i,d*.1,.86,0,th,0));
   const q=new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1,0,0),kn),sm=new THREE.Matrix4().compose(new THREE.Vector3(0,-.4,0),q,this.one).premultiply(this.child);
   this.parts["shin"+s].setMatrixAt(i,sm);this.parts["boot"+s].setMatrixAt(i,sm);
  }
 }
 flush(){for(const p of Object.values(this.parts)){p.instanceMatrix.needsUpdate=true;if(p.instanceColor)p.instanceColor.needsUpdate=true;}}
}

export default function Highlight3D({clips,start=0,kits,nameOf,numberOf,teams,display,onClose}:Props){
 const box=useRef<HTMLDivElement>(null),[index,setIndex]=useState(Math.min(start,clips.length-1)),[again,setAgain]=useState(0),[error,setError]=useState(""),[slow,setSlow]=useState(false);
 const idx=useRef(index);idx.current=index;
 const clip=clips[index],goal=clip?.frame.action==="Gol",scorer=clip?.frame.actor;
 const stage=useRef<{r:THREE.WebGLRenderer;scene:THREE.Scene;cam:THREE.PerspectiveCamera;ball:THREE.Mesh;nets:THREE.LineSegments[]}|null>(null);
 useEffect(()=>{
  const el=box.current!;let r:THREE.WebGLRenderer;
  try{r=new THREE.WebGLRenderer({antialias:devicePixelRatio<2.5,powerPreference:"high-performance"});}catch{setError("Bu cihazda 3B görüntü açılamadı.");return;}
  r.setPixelRatio(Math.min(devicePixelRatio,1.75));r.shadowMap.enabled=true;r.shadowMap.type=THREE.PCFShadowMap;r.toneMapping=THREE.ACESFilmicToneMapping;r.toneMappingExposure=1.05;el.prepend(r.domElement);
  const scene=new THREE.Scene();scene.background=new THREE.Color("#0c1626");scene.fog=new THREE.Fog("#0c1626",120,260);
  const cam=new THREE.PerspectiveCamera(32,1,.5,400);
  scene.add(new THREE.HemisphereLight("#dfeaff","#39513b",1.5));const sun=new THREE.DirectionalLight("#fff6e6",2.4);sun.castShadow=true;sun.shadow.mapSize.set(1024,1024);Object.assign(sun.shadow.camera,{left:-26,right:26,top:26,bottom:-26,near:10,far:120});sun.shadow.bias=-.002;scene.add(sun,sun.target);sun.name="sun";
  const ground=new THREE.Mesh(new THREE.PlaneGeometry(L+10,W+10),new THREE.MeshStandardMaterial({map:pitchTexture(),roughness:.95}));ground.rotation.x=-Math.PI/2;ground.receiveShadow=true;scene.add(ground);
  const apron=new THREE.Mesh(new THREE.PlaneGeometry(400,400),new THREE.MeshStandardMaterial({color:"#2c3a35"}));apron.rotation.x=-Math.PI/2;apron.position.y=-.05;scene.add(apron);
  const crowd=crowdTexture([kits[0]?.primary??"#888",kits[1]?.primary??"#555"]),board=boardTexture();
  const stand=(w:number,x:number,z:number,ry:number)=>{const g=new THREE.Group(),t=crowd.clone();t.repeat.set(w/26,1);t.needsUpdate=true;const p=new THREE.Mesh(new THREE.PlaneGeometry(w,26),new THREE.MeshStandardMaterial({map:t,roughness:1}));p.position.set(0,8.8,-11);p.rotation.x=-.92;const wall=new THREE.Mesh(new THREE.BoxGeometry(w,1.6,.4),new THREE.MeshStandardMaterial({color:"#20262e"}));wall.position.y=.8;const roof=new THREE.Mesh(new THREE.BoxGeometry(w+4,.6,15),new THREE.MeshStandardMaterial({color:"#cfd6dd",roughness:.6}));roof.position.set(0,22,-17);
   const bt=board.clone();bt.repeat.set(w/52,1);bt.needsUpdate=true;const b=new THREE.Mesh(new THREE.PlaneGeometry(w,1),new THREE.MeshBasicMaterial({map:bt}));b.position.set(0,.5,4);g.add(p,wall,roof,b);g.position.set(x,0,z);g.rotation.y=ry;scene.add(g);};
  stand(L+24,0,-W/2-12,0);stand(L+24,0,W/2+34,Math.PI);stand(W+20,-L/2-14,0,Math.PI/2);stand(W+20,L/2+14,0,-Math.PI/2);
  const nets:THREE.LineSegments[]=[];
  for(const s of [-1,1]){const g=new THREE.Group(),white=new THREE.MeshStandardMaterial({color:"#fff",roughness:.4});
   for(const z of [-3.66,3.66]){const p=new THREE.Mesh(new THREE.CylinderGeometry(.06,.06,2.44,10),white);p.position.set(0,1.22,z);p.castShadow=true;g.add(p);}
   const b=new THREE.Mesh(new THREE.CylinderGeometry(.06,.06,7.44,10),white);b.rotation.x=Math.PI/2;b.position.y=2.44;g.add(b);
   const v:number[]=[],D=2;for(let z=-3.66;z<=3.67;z+=.305){v.push(D,0,z,D*.55,2.3,z,D*.55,2.3,z,0,2.44,z);}
   for(let k=0;k<=8;k++){const y=2.3*k/8,x=D-(D*.45)*k/8;v.push(x,y,-3.66,x,y,3.66);}for(const z of [-3.66,3.66])for(let k=0;k<=7;k++){v.push(0,2.44*k/7,z,D-(D*.45)*k/7,2.3*k/7,z);}for(let k=1;k<4;k++)v.push(D*.55*k/4,2.41,-3.66,D*.55*k/4,2.41,3.66);
   const net=new THREE.LineSegments(new THREE.BufferGeometry().setAttribute("position",new THREE.Float32BufferAttribute(v,3)),new THREE.LineBasicMaterial({color:"#fff",transparent:true,opacity:.42}));net.name=String(s);nets.push(net);g.add(net);
   g.position.x=s*L/2;if(s<0)g.rotation.y=Math.PI;scene.add(g);}
  const ball=new THREE.Mesh(new THREE.IcosahedronGeometry(.13,2),new THREE.MeshStandardMaterial({color:"#fff",roughness:.35}));{const p=new THREE.Mesh(new THREE.IcosahedronGeometry(.133,0),new THREE.MeshBasicMaterial({color:"#111",wireframe:true}));ball.add(p);}ball.castShadow=true;scene.add(ball);
  const size=()=>{const w=el.clientWidth,h=el.clientHeight;r.setSize(w,h);cam.aspect=w/h;cam.fov=w<h?42:25;cam.updateProjectionMatrix();};size();const ro=new ResizeObserver(size);ro.observe(el);
  stage.current={r,scene,cam,ball,nets};
  return ()=>{ro.disconnect();stage.current=null;scene.traverse(o=>{const m=o as THREE.Mesh;m.geometry?.dispose();const x=m.material as THREE.MeshStandardMaterial|undefined;if(x&&!Array.isArray(x)){x.map?.dispose();x.dispose();}});r.dispose();r.domElement.remove();};
 // eslint-disable-next-line react-hooks/exhaustive-deps
 },[]);
 useEffect(()=>{
  const s=stage.current;if(!s||!clip)return;
  const {frame,minute}=clip,R=rand(minute*977+(frame.actor??1)*13+1);for(let i=0;i<5;i++)R();
  const from:[number,number]=frame.from??[frame.ball[0]>50?84:16,50],aim=frame.to??frame.ball,G=(aim[0]>=50?1:-1),attack=frame.players.find(p=>p.id===frame.actor)?.side??((1-frame.side) as 0|1);
  const isGoal=frame.action==="Gol",src=new THREE.Vector3(clamp(wx(from),-L/2+4,L/2-4),0,wz(from));
  const gz=clamp((aim[1]-50)*.32+(R()-.5)*3,-3.1,3.1),gy=.3+R()*1.75,hit=new THREE.Vector3(G*(L/2+(isGoal?1.25:-.5)),isGoal?gy:clamp(gy,.4,1.9),gz);
  const list=frame.players,n=list.length,squad=new Squad(n);s.scene.add(squad.group);
  const skins=["#e8b98f","#c99468","#8d5a3b","#f1c9a5"],hairs=["#1c1512","#3a2618","#0d0d0d","#6b4a2b"];
  const mates=list.filter(p=>p.side===attack&&p.id!==frame.actor&&p.slot!==0).sort((a,b)=>Math.hypot(wx(a.point)-src.x,wz(a.point)-src.z)-Math.hypot(wx(b.point)-src.x,wz(b.point)-src.z));
  const passer=mates.find(p=>Math.hypot(wx(p.point)-src.x,wz(p.point)-src.z)>7)??mates[0];
  const keeper=list.find(p=>p.side!==attack&&p.slot===0),keeperSide=isGoal?(R()<.7?Math.sign(gz||1):-Math.sign(gz||1)):Math.sign(gz||1);
  const pl=list.map((p,i)=>{
   const home=new THREE.Vector3(wx(p.point),0,wz(p.point)),towards=p.side===attack?G:G*.8,start=new THREE.Vector3(home.x-towards*(5+R()*6),0,home.z+(R()-.5)*7);
   if(p.id===frame.actor){home.copy(src).add(new THREE.Vector3(-G*.45,0,.1));start.set(src.x-G*10,0,src.z+(R()-.5)*7);}
   if(p.id===keeper?.id){home.set(G*(L/2-1.4),0,clamp((src.z)*.12,-1.6,1.6));start.set(G*(L/2-3.5),0,src.z*.1);}
   else if(p.id!==frame.actor&&home.distanceTo(src)<1.6)home.z+=(home.z>=src.z?1:-1)*2;
   const kit=kits[p.side]??{primary:"#ddd",secondary:"#222"},gk=p.slot===0;squad.color(i,gk?(p.side?"#f28c1b":"#c9e265"):kit.primary,gk?"#1b1f24":kit.secondary,skins[(p.id*7)%4],hairs[(p.id*11)%4]);
   return {p,home,start,pos:start.clone(),yaw:0,phase:R()*6,off:R()*.5};});
  const tag=numberSprite(`${numberOf(frame.actor??-1)??""} ${nameOf(frame.actor??-1)}`.trim());s.scene.add(tag);
  const p0=passer?new THREE.Vector3(wx(passer.point),.13,wz(passer.point)):new THREE.Vector3(src.x-G*14,.13,src.z+8);
  const corner=new THREE.Vector3(G*(L/2-3),0,Math.sign(src.z||1)*(W/2-6)),net=s.nets.find(x=>x.name===String(G))!,base=(net.geometry.getAttribute("position") as THREE.BufferAttribute),rest=Float32Array.from(base.array as Float32Array);
  const look=new THREE.Vector3().copy(p0),eye=new THREE.Vector3(),tmp=new THREE.Vector3(),sun=s.scene.getObjectByName("sun") as THREE.DirectionalLight;
  const ballAt=(t:number,o:THREE.Vector3)=>{
   if(t<.9)return o.copy(p0);
   if(t<SHOT){const k=(t-.9)/(SHOT-.9),e=1-(1-k)**1.5;o.lerpVectors(p0,src,e);o.y=.13+Math.sin(Math.PI*k)*(p0.distanceTo(src)>22?3.2:.15);return o;}
   if(t<HIT){const k=(t-SHOT)/(HIT-SHOT);o.lerpVectors(src,hit,k);o.y=.13+(hit.y-.13)*k+Math.sin(Math.PI*k)*.55;o.z+=Math.sin(Math.PI*k)*.7*Math.sign(gz||1);return o;}
   const k=t-HIT;if(isGoal){const y=Math.max(.13,hit.y-4.9*k*k);return o.set(hit.x+G*Math.min(.35,k),y,hit.z*(1-Math.min(.1,k*.1)));}
   return o.set(hit.x-G*Math.min(9,k*7),Math.max(.13,hit.y+2.4*k-4.9*k*k),hit.z+Math.sign(gz||1)*Math.min(10,k*6));};
  let raf=0,last=performance.now(),clock=0,prev=-1;setSlow(false);
  const draw=(now:number)=>{
   raf=requestAnimationFrame(draw);const dt=Math.min(.05,(now-last)/1000);last=now;clock+=dt;
   // 0–6,2 sn canlı; sonra kale arkasından ağır çekim tekrar
   const re=clock>6.2,t=re?Math.min(HIT+1.3,1.9+(clock-6.2)*.62):clock;if(re!==(prev===1)){prev=re?1:0;setSlow(re);}
   if(clock>END){if(idx.current+1<clips.length){cancelAnimationFrame(raf);setIndex(i=>i+1);return;}clock=END;}
   const b=ballAt(t,s.ball.position);s.ball.rotation.x+=dt*9;s.ball.rotation.z+=dt*6;
   pl.forEach((q,i)=>{
    const actor=q.p.id===frame.actor,isK=q===pl.find(x=>x.p.id===keeper?.id);tmp.copy(q.pos);let o:Parameters<Squad["pose"]>[6]={};
    const k=ease(clamp((t-(actor?0:q.off*.4))/(SHOT-.25)));q.pos.lerpVectors(q.start,q.home,k);
    if(t>HIT){const c=t-HIT;
     if(isGoal&&q.p.side===attack&&q.p.slot!==0){const d=actor?corner:tmp.clone().copy(corner).add(new THREE.Vector3((i%5-2)*1.3-G*1.5,0,(i%3-1)*1.4)),far=q.home.distanceTo(d),sp=(actor?7.2:6.4)*Math.max(0,c-(actor?.25:.5+q.off));q.pos.copy(q.home).lerp(d,clamp(sp/far));o.arms=actor?clamp(c*2):clamp(c-.4)*.9;if(sp>=far)o.jump=Math.abs(Math.sin(t*5+i))*.28;}
     else if(!isK){q.pos.copy(q.home).addScaledVector(new THREE.Vector3(isGoal?-G*.5:-G*1.2,0,0),Math.min(2.5,c));}}
    if(isK){const d=clamp((t-SHOT-.22)/.55),reach=isGoal?1.5:Math.min(2.6,Math.abs(gz)+.2);o.dive=ease(d)*(t>HIT+1?1-clamp(t-HIT-1):1);o.diveSide=-keeperSide*G;q.pos.z=q.home.z+keeperSide*reach*ease(d)-(isGoal?0:q.home.z*.8*ease(d));}
    if(actor&&t>SHOT-.35&&t<SHOT+.4){const a=(t-SHOT+.35)/.75;o.kick=a<.45?-a/.45*.8:-.8+1.9*Math.min(1,(a-.45)/.22);}
    const v=tmp.set(q.pos.x-tmp.x,0,q.pos.z-tmp.z),sp=re&&prev===1&&v.length()>3?0:v.length()/Math.max(dt,.001);
    const want=sp>.6?Math.atan2(v.x,v.z):Math.atan2(b.x-q.pos.x,b.z-q.pos.z);let dy=want-q.yaw;dy=Math.atan2(Math.sin(dy),Math.cos(dy));q.yaw=isK?Math.atan2(-G,0):q.yaw+dy*Math.min(1,dt*9);
    q.phase+=dt*(sp>.4?4+sp*1.25:0);squad.pose(i,q.pos.x,q.pos.z,q.yaw,sp,q.phase,o);
    if(actor){tag.position.set(q.pos.x,2.75,q.pos.z);tag.visible=!re;}
   });squad.flush();
   // ağın topla esnemesi
   const bulge=isGoal&&t>HIT-.05?Math.exp(-(t-HIT)*2.2)*.7*Math.abs(Math.cos((t-HIT)*9))+.12:0,arr=base.array as Float32Array;
   for(let i=0;i<rest.length;i+=3){const back=rest[i]/2,dz=rest[i+2]*G-hit.z,dy=rest[i+1]-hit.y;arr[i]=rest[i]+bulge*back*Math.exp(-(dz*dz+dy*dy)*.5);}base.needsUpdate=true;
   if(re){eye.set(G*(L/2+7.5),2.6,gz*.3+(src.z>0?-5.5:5.5));s.cam.position.copy(eye);look.lerpVectors(src,b,clamp((t-1.9)/1.6));look.y=1.1;}
   else{const f=t>HIT&&isGoal?tmp.copy(pl.find(x=>x.p.id===frame.actor)?.pos??b):tmp.copy(b);look.lerp(f.set(clamp(f.x,-L/2+4,L/2+1),.6,f.z*.75),Math.min(1,dt*2.6));const near=t>HIT&&isGoal?clamp((t-HIT)/2.2):0;eye.set(look.x-G*(6-near*2),17-near*9.5,look.z+W/2+4-near*17);s.cam.position.lerp(eye,clock<.1?1:Math.min(1,dt*2.4));}
   s.cam.lookAt(look);sun.position.set(look.x+18,46,look.z+20);sun.target.position.copy(look);
   s.r.render(s.scene,s.cam);
  };
  raf=requestAnimationFrame(draw);
  return ()=>{cancelAnimationFrame(raf);(base.array as Float32Array).set(rest);base.needsUpdate=true;s.scene.remove(squad.group,tag);for(const m of Object.values(squad.parts)){m.geometry.dispose();(m.material as THREE.Material).dispose();m.dispose();}(tag.material as THREE.SpriteMaterial).map?.dispose();tag.material.dispose();};
 // eslint-disable-next-line react-hooks/exhaustive-deps
 },[index,again]);
 useEffect(()=>{const k=(e:KeyboardEvent)=>{if(e.key==="Escape")onClose();};document.addEventListener("keydown",k);return ()=>document.removeEventListener("keydown",k);},[onClose]);
 return createPortal(<div className="hl3d" role="dialog" aria-label="3B maç özeti"><div className="hl3d-stage" ref={box}>
  {slow&&<span className="hl3d-slow">TEKRAR</span>}
  {clip&&<p className="hl3d-cap"><b>{display(clip.minute)}′ {goal?"GOL":clip.frame.action}</b> {scorer!==undefined?nameOf(scorer):""}<small>{teams[clip.frame.players.find(p=>p.id===scorer)?.side??0]}</small></p>}
  {error&&<p className="hl3d-err" role="alert">{error}</p>}</div>
  <div className="hl3d-bar"><button disabled={!index} onClick={()=>setIndex(i=>i-1)}>Önceki</button><button onClick={()=>setAgain(n=>n+1)}>Yeniden</button><button disabled={index>=clips.length-1} onClick={()=>setIndex(i=>i+1)}>Sonraki</button><span>{index+1}/{clips.length}</span><button className="continue-button" onClick={onClose}>Kapat</button></div></div>,document.fullscreenElement??document.body);
}
