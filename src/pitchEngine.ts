import type {Player} from "./engine";
import type {Duty} from "./matchTactics";

export type Point=[number,number];
export type Team=0|1;
export interface PitchPlayer {id:number;side:Team;slot:number;point:Point}
export type Action="Pas"|"Ara pası"|"Uzun top"|"Top sürme"|"Kanat oyunu"|"Orta"|"Top kapma"|"Kontratak"|"Ofsayt"|"Şut"|"Kafa vuruşu"|"Kurtarış"|"Korner"|"Frikik"|"Gol";
export interface PitchFrame {players:PitchPlayer[];ball:Point;side:Team;carrier?:number;action?:Action;actor?:number;target?:number;from?:Point;to?:Point}
interface Plan {wide:number;line:number;press:number;direct:number;transition:number;tempo:number;slow:number;man:boolean;duties:Record<number,Duty>;push?:number;offsets?:Record<number,{in:[number,number];out:[number,number]}>}
export interface Entry {player:Player;slot:number}
const bound=(value:number,low=3,high=97)=>Math.min(high,Math.max(low,value));
const distance=(a:Point,b:Point)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
const direction=(side:Team)=>side===0?1:-1;

export function formationPoints(rows:number[],side:Team):Point[]{
 const points:Point[]=[[5,50],...rows.flatMap((count,row)=>Array.from({length:count},(_,index):Point=>[
   22+row*37/Math.max(1,rows.length-1),100*(index+1)/(count+1)
 ]))];
 return points.map(([x,y])=>[side===0?x:100-x,y]);
}

export function moveFrame(previous:PitchFrame|undefined, entries:[Entry[],Entry[]], shapes:[Point[],Point[]],
                          plans:[Plan,Plan], possession:Team, random:()=>number):PitchFrame {
 const lastBall:Point=previous?.action==="Gol"?[50,50]:previous?.ball??[50,50];
 const previousPositions=new Map(previous?.players.map(p=>[p.id,p.point]));
 const opposing=previous?.players??[];
 const players:PitchPlayer[]=entries.flatMap((team,index)=>team.map(({player,slot})=>{
   const side=index as Team, plan=plans[side], sign=direction(side), base=shapes[side][slot]??[50,50];
   const cursor=previousPositions.get(player.id)??base;
   if(slot===0){
     const target:Point=[base[0]+sign*bound(Math.abs(lastBall[0]-base[0])/24,0,5),bound(50+(lastBall[1]-50)*.28,27,73)];
     return {id:player.id,side,slot,point:[cursor[0]+(target[0]-cursor[0])*.6,cursor[1]+(target[1]-cursor[1])*.55]};
   }
   const duty=plan.duties[slot]==="Hücum"?6:plan.duties[slot]==="Savunma"?-6:0;
   const near=distance(cursor,lastBall)<22;
   const marking=plan.man&&side!==possession?opposing.filter(p=>p.side!==side)
     .sort((a,b)=>distance(a.point,cursor)-distance(b.point,cursor))[0]?.point:undefined;
   // Topa sahipken / değilken farklı konum: hücumda "push" ve rol kayması, savunmada savunma çizgisi.
   const holding=side===possession, off=plan.offsets?.[slot]?.[holding?"in":"out"]??[0,0];
   const roleDuty=plan.offsets?.[slot]?0:duty;
   const targetX=base[0]+(lastBall[0]-50)*.22+sign*((holding?((plan.push??50)-50)/6+8:(plan.line-50)/5-3)+roleDuty+off[0]);
   const flank=Math.sign(base[1]-50)||0;
   const targetY=50+(base[1]-50)*(.65+(holding?plan.wide:50+(plan.wide-50)*.4)/100)+(lastBall[1]-50)*.15+flank*off[1];
   const challenge=near&&side!==possession?plan.press/210:0;
   const x=targetX+(lastBall[0]-targetX)*challenge+(marking?(marking[0]-targetX)*.28:0);
   const y=targetY+(lastBall[1]-targetY)*challenge+(marking?(marking[1]-targetY)*.28:0);
   const pace=.53+player.ability/270;
   return {id:player.id,side,slot,point:[bound(cursor[0]+(x-cursor[0])*pace),bound(cursor[1]+(y-cursor[1])*pace)]};
 }));
 const attackers=players.filter(p=>p.side===possession&&p.slot!==0);
 const defense=players.filter(p=>p.side!==possession&&p.slot!==0);
 const carrier=attackers.find(p=>p.id===previous?.carrier)??attackers.slice().sort((a,b)=>distance(a.point,lastBall)-distance(b.point,lastBall))[0];
 const plan=plans[possession],sign=direction(possession);
 if(!carrier)return {players,ball:lastBall,side:possession};
 const origin=carrier.point;
 const available=attackers.filter(p=>p.id!==carrier.id);
 const progress=sign*(origin[0]-50);
 const roll=random();
 const turnover=previous!==undefined&&previous.side!==possession;
 const wide=Math.abs(origin[1]-50)>24;
 const action:Action=turnover&&progress<16&&roll<.12+plan.transition?"Kontratak":
   turnOverTackle(turnover,roll)?"Top kapma":
   wide&&progress>13&&roll<.5?"Orta":
   roll<plan.direct?"Uzun top":
   roll<plan.direct+.12+plan.wide/400&&progress>1?"Kanat oyunu":
   roll>.72&&plan.slow<65?"Top sürme":roll>.55?"Ara pası":"Pas";
 const targets=available.map(p=>{
   const forward=sign*(p.point[0]-origin[0]);
   const spacing=distance(p.point,origin);
   const approach=p.point[1]-50;
   const score=action==="Orta"?forward-Math.abs(approach)*1.4:
     action==="Kanat oyunu"?Math.abs(approach)+forward*.6:
     action==="Uzun top"||action==="Ara pası"||action==="Kontratak"?forward:9-Math.abs(spacing-15)+(plan.tempo-50)*forward/130;
   return {p,score};
 }).sort((a,b)=>b.score-a.score);
 const receiver=targets[0]?.p;
 const defensiveLine=players.filter(p=>p.side!==possession).map(p=>sign*p.point[0]).sort((a,b)=>b-a)[1];
 const offside=receiver&&(action==="Ara pası"||action==="Uzun top")&&defensiveLine!==undefined&&
   sign*receiver.point[0]>Math.max(defensiveLine,sign*origin[0],sign*50)+2;
 if(offside)return {players,ball:receiver.point,side:possession,action:"Ofsayt",actor:receiver.id,target:receiver.id,from:origin,to:receiver.point};
 if(action==="Top sürme"||action==="Top kapma"||!receiver){
   const ball:Point=[bound(origin[0]+sign*(action==="Top kapma"?0:9+plan.tempo/14)),origin[1]];
   carrier.point=ball;
   return {players,ball,side:possession,carrier:carrier.id,action,actor:carrier.id,from:origin,to:ball};
 }
 return {players,ball:receiver.point,side:possession,carrier:receiver.id,action,actor:carrier.id,target:receiver.id,from:origin,to:receiver.point};
}

function turnOverTackle(turnover:boolean,roll:number){return turnover&&roll>.64;}
