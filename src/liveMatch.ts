import {formationPoints,moveFrame} from "./pitchEngine";
import type {PitchFrame} from "./pitchEngine";
import {tactics} from "./matchTactics";
import {attributesFor,roleFit} from './playerRatings';
import type {Attribute,Attributes} from './playerRatings';
import {matchVenue} from './stadium';
import type {Career, Match} from './engine';
import {management,positionForSlot,formations} from './management';
export type Side=0|1;
export interface PlayerMatch { goals:number; assists:number; yellow:number; red:boolean; injured:boolean }
export interface MatchEvent { minute:number; side:Side; player:number; assist?:number; kind:"goal"|"penalty"|"yellow"|"red"|"injury"|"offside"|"save"|"corner"|"freeKick"|"header" }
export type MatchSummary=Pick<Live,"players"|"minutes"|"timeline"|"fouls"|"xg"|"passes"|"shots"|"target"|"possession"|"shootout">;

export interface Live {minute:number; momentum?:number[]; halfEnd?:number; firstHalfStoppages?:number; extraTime?:boolean; seed?:number; shootout?:[number,number]; highlights?:{minute:number;frame:PitchFrame}[]; aiChanges?:[Record<number,number>,Record<number,number>]; endMinute?:number; stoppages?:number; pitch?:PitchFrame; opponentPlan?:string; minutes:Record<number,number>; timeline:MatchEvent[]; players:Record<number,PlayerMatch>; fouls:[number,number]; score:[number,number]; shots:[number,number]; target:[number,number]; possession:[number,number]; xg:[number,number]; passes:[number,number]; ball:[number,number]; side:Side; events:string[]}
export function matchOver(live:Live){return live.minute>=(live.endMinute??90);}
export function startLive(seed?:number):Live{return {minute:0,seed,endMinute:90,stoppages:0,minutes:{},timeline:[],players:{},fouls:[0,0],score:[0,0],shots:[0,0],target:[0,0],possession:[0,0],xg:[0,0],passes:[0,0],ball:[50,50],side:0,events:[]}}
export function displayMinute(live:Live){
 const added=(live.halfEnd??45)-45;
 if(live.minute>45&&live.minute<=(live.halfEnd??45))return `45+${live.minute-45}`;
 const minute=live.minute-added;
 return minute>90&&!live.extraTime?`90+${minute-90}`:Math.max(0,minute).toString();
}
export function penalties(probabilities:[number,number],random:()=>number):[number,number]{
 const score:[number,number]=[0,0];
 for(let round=0;round<20;round++){
   for(const side of [0,1] as const)if(random()<probabilities[side])score[side]++;
   if(round>=4&&score[0]!==score[1])return score;
 }
 score[random()<probabilities[0]/(probabilities[0]+probabilities[1])?0:1]++;
 return score;
}

const cardCache=new WeakMap<Career["players"][number],Attributes>();
function card(player:Career["players"][number]){
 let value=cardCache.get(player);
 if(!value){value=attributesFor(player);cardCache.set(player,value);}
 return value;
}

function average(attributes:Attributes,keys:Attribute[]){
 return keys.reduce((sum,key)=>sum+attributes[key],0)/keys.length;
}
const byRoster=new WeakMap<Career["players"],{clubs:Map<number,Career["players"]>;names:Map<number,string>;venues:Map<number,ReturnType<typeof matchVenue>>}>();
function roster(c:Career){
 let index=byRoster.get(c.players);
 if(!index){
   const clubs=new Map<number,Career["players"]>(), names=new Map<number,string>();
   for(const player of c.players){
     const list=clubs.get(player.clubId)??[];
     list.push(player);clubs.set(player.clubId,list);
     names.set(player.id,player.name);
   }
   clubs.forEach(list=>list.sort((a,b)=>b.ability-a.ability));
   index={clubs,names,venues:new Map()};
   byRoster.set(c.players,index);
 }
 return index;
}
export function tick(s:Live,c:Career,m:Match,tempo:number,press:number,rng=Math.random):Live{
 if(matchOver(s))return s;
 const n:Live={...s,minute:s.minute+1,minutes:{...s.minutes},players:{...s.players},timeline:[...s.timeline],events:[...s.events],
   score:[...s.score],shots:[...s.shots],target:[...s.target],possession:[...s.possession],xg:[...s.xg],passes:[...s.passes],fouls:[...s.fouls]};
 if(s.seed!==undefined)rng=()=>{
   n.seed=(Math.imul(n.seed!,1664525)+1013904223)>>>0;
   return n.seed/4294967296;
 };
 const mg=management(c);
 const ids=[m.home,m.away];
 const own=m.home===c.clubId?0:m.away===c.clubId?1:-1;
 const playerStats=(id:number)=>n.players[id]=n.players[id]?{...n.players[id]}:{goals:0,assists:0,yellow:0,red:false,injured:false};
 const index=roster(c);
 const strategy=ids.map((_,side)=>{
   if(side===own){
     const plan=tactics(mg,tempo,press);
     if(mg.passing==="Kısa")plan.direct=Math.max(.02,plan.direct-.13);
     if(mg.passing==="Direkt")plan.direct=Math.min(.88,plan.direct+.19);
     return plan;
   }
   const behind=s.score[1-side]-s.score[side];
   const plan=s.minute>=54&&behind>0?"Gegenpress":s.minute>=63&&behind<0?"Kontratak":c.clubs.find(club=>club.id===ids[side])?.coachPlan??"Dengeli";
   if(own>=0&&s.opponentPlan!==plan){
     n.opponentPlan=plan;
     if(s.minute>=54)n.events.unshift(`${n.minute}′ Rakip taktiğini değiştirdi: ${plan}.`);
   }
   return tactics({plan,line:behind>0?60:45,timeWasting:s.minute>74&&behind<0?55:0});
 }) as [ReturnType<typeof tactics>,ReturnType<typeof tactics>];
 const formation=ids.map((_,side)=>side===own?mg.formation:s.minute>=54&&s.score[side]<s.score[1-side]?"4-3-3":"4-4-2");
 const entries=ids.map((id,side)=>{
   const players=index.clubs.get(id)??[];
   const lineup=side===own?mg.lineup.map(id=>players.find(p=>p.id===id)):
     [...players.filter(p=>p.position==="KL").slice(0,1),...["DF","OS","FV"].flatMap(pos=>{
       const count=Array.from({length:11},(_,slot)=>positionForSlot("4-4-2",slot)).filter(p=>p===pos).length;
       return players.filter(p=>p.position===pos).slice(0,count);
     })];
   const selected=new Set(lineup.map(p=>p?.id));
   if(side!==own&&lineup.length<11)lineup.push(...players.filter(p=>!selected.has(p.id)&&p.position!=="KL").slice(0,11-lineup.length));
   if(side!==own){
     const changes={...s.aiChanges?.[side as Side]};
     const used=new Set([...selected,...Object.values(changes)]);
     const count=Object.keys(changes).length;
     const replace= lineup.findIndex((starter,slot)=>{
       if(!starter||changes[slot]!==undefined||n.players[starter.id]?.red)return false;
       return n.players[starter.id]?.injured||(n.minute>=57&&n.minute%7===1&&slot>0&&
         (n.minutes[starter.id]??0)>48&&card(starter).stamina<74);
     });
     if(replace>=0&&count<5){
       const outgoing=lineup[replace]!;
       const replacement=players.find(p=>!used.has(p.id)&&!n.players[p.id]?.red&&!n.players[p.id]?.injured&&
         (replace===0?p.position==="KL":p.position===outgoing.position));
       if(replacement){
         changes[replace]=replacement.id;
         n.events.unshift(`${n.minute}′ Oyuncu değişikliği · ${outgoing.name} → ${replacement.name}`);
         n.stoppages=(n.stoppages??0)+1;
       }
     }
     n.aiChanges??=[{},{}];
     if(n.aiChanges===s.aiChanges)n.aiChanges=[...n.aiChanges];
     n.aiChanges[side as Side]=changes;
     Object.entries(changes).forEach(([slot,id])=>{lineup[+slot]=players.find(p=>p.id===id);});
   }
   return lineup.flatMap((p,slot)=>p&&!n.players[p.id]?.red&&!n.players[p.id]?.injured?[{player:p,slot}]:[]);
 }) as [{player:Career["players"][number];slot:number}[],{player:Career["players"][number];slot:number}[]];
 const squads=entries.map(team=>team.map(({player})=>player));
 for(const p of squads.flat())n.minutes[p.id]=(n.minutes[p.id]??0)+1;
 const units=squads.map((list,side)=>{
   const keeper=list.find(p=>p.position==="KL");
   let control=0,attack=0,defense=0;
   for(const p of list){
     if(p===keeper)continue;
     const attributes=card(p);
     const slot=mg.lineup.indexOf(p.id);
     const role=side===own?mg.roles?.[slot]:undefined;
     const instruction=strategy[side].duties[slot];
     const fit=side===own?roleFit(p,positionForSlot(mg.formation,slot)):1;
     const fitness=side===own?(mg.fitness[p.id]??100):100;
     const fatigue=Math.max(.65,.70+.30*fitness/100+(side===own?((mg.playerMorale?.[p.id]??70)-70)/500:0)-(n.minutes[p.id]??0)*(100-attributes.stamina)/27000);
     const weight=fit*fatigue;
     control+=(average(attributes,["passing","longPassing","vision","control","technique","decisions","teamwork"])+(role==="Oyun kurucu"?5:0))*weight;
     attack+=(average(attributes,["pace","acceleration","agility","dribbling","shooting","creativity","finishing"])+(role==="Bitirici"?5:0)+(instruction==="Hücum"?4:0))*weight;
     defense+=(average(attributes,["defending","marking","tackling","strength","heading","positioning"])+(role==="Markajcı"?5:0)+(instruction==="Savunma"?4:0)+(strategy[side].man?1.5:0))*weight;
   }
   return {control:control/10,attack:attack/10,defense:defense/10,
     saves:keeper?average(card(keeper),["goalkeeping","reflexes","positioning","composure"]):22};
 });
 const ownEdge=own===0?1:own===1?-1:0;
 const captain=own>=0?squads[own].find(p=>p.id===mg.captain):undefined;
 const leadership=captain?(card(captain).leadership-40)/10:0;
 let venue=index.venues.get(m.home);
 if(!venue){venue=matchVenue(c,m,own===0?mg.fans:undefined);index.venues.set(m.home,venue);}
 const edge=Math.max(.2,Math.min(.8,.5+venue.homeEdge+(units[0].control-units[1].control+ownEdge*(leadership+(mg.morale-70)/7))/160+ownEdge*(press-50)/500));
 const retention=s.pitch?.carrier!==undefined?(s.side===0?.08:-.08):0;
 const restart=s.pitch?.action==="Ofsayt"||s.pitch?.action==="Gol"?s.pitch.side:undefined;
 const side:Side=restart??(rng()<Math.max(.12,Math.min(.88,edge+retention+(strategy[0].press-strategy[1].press)/420))?0:1);
 const other:Side=side===0?1:0;
 const shape=[formationPoints(formations[formation[0]]??formations["4-4-2"],0),
   formationPoints(formations[formation[1]]??formations["4-4-2"],1)] as const;
 n.pitch=moveFrame(s.pitch,entries,[...shape],strategy,side,rng);
 n.ball=n.pitch.ball;n.side=side;n.possession[side]++;
 const action=n.pitch.action;
 if(n.pitch.target!==undefined&&action!=="Ofsayt")n.passes[side]+=1+Math.round(strategy[side].tempo/13);
 if(action&&n.pitch.actor!==undefined&&n.pitch.target!==undefined&&n.minute%3===0)
   n.events.unshift(`${n.minute}′ ${action} · ${index.names.get(n.pitch.actor)??""} → ${index.names.get(n.pitch.target)??""}`);
 function event(kind:MatchEvent["kind"],team:Side,id:number,assist?:number){
   n.timeline.push({minute:n.minute,side:team,player:id,assist,kind});
   const label={goal:"Gol",penalty:"Penaltı golü",yellow:"Sarı kart",red:"Kırmızı kart",injury:"Sakatlık",offside:"Ofsayt",save:"Kaleci kurtardı",corner:"Korner",freeKick:"Frikik",header:"Kafa vuruşu"}[kind];
   n.events.unshift(`${n.minute}′ ${label} · ${index.names.get(id)??""}`);
 }
 const defend=squads[other];
 const foul=rng()<.14+(strategy[other].press-50)/700&&defend.length>0;
 const penalty=foul&&rng()<.08;
 const setPiece=foul&&!penalty;
 if(foul){
   n.fouls[other]++; n.stoppages=(n.stoppages??0)+1;
   const offender=defend[Math.floor(rng()*defend.length)];
   if(rng()<.25){
     const data=playerStats(offender.id);
     data.yellow++;event("yellow",other,offender.id);
     if(data.yellow>=2||rng()<.04){data.red=true;event("red",other,offender.id);}
   }
   const victim=squads[side][Math.floor(rng()*squads[side].length)];
   if(victim&&n.minute>15&&rng()<.018){playerStats(victim.id).injured=true;event("injury",side,victim.id);}
 }
 const attackers=squads[side].filter(p=>p.position!=="KL");
 const attitude=side===own?(mg.attitude==="Hücum"?.05:mg.attitude==="Savunma"?-.05:0):0;
 const progress=(side===0?n.ball[0]:100-n.ball[0])/100;
 const chance=Math.max(.06,Math.min(.52,.18+progress*.17+(units[side].attack-units[other].defense)/340+
   (strategy[side].tempo-50)/370+attitude-strategy[side].slow/850+(action==="Kontratak"?.08:0)));
 if(action==="Ofsayt"&&n.pitch.actor!==undefined){
   event("offside",side,n.pitch.actor);
   n.pitch={...n.pitch,side:other,carrier:undefined};
 }
 if(action!=="Ofsayt"&&attackers.length&&(penalty||rng()<chance)){
   n.shots[side]++;
   const cross=action==="Orta";
   const corner=!penalty&&!setPiece&&(s.pitch?.action==="Kurtarış"||rng()<.08);
   const preferred=side===own?(penalty?mg.penalty:setPiece?mg.freeKick:corner?mg.corner:undefined):undefined;
   const taker=attackers.find(p=>p.id===preferred);
   const receiver=attackers.find(p=>p.id===n.pitch?.carrier);
   const scorer=!corner&&taker?taker:receiver??attackers[Math.floor(rng()*attackers.length)];
   if(corner)event("corner",side,taker?.id??scorer.id);
   if(setPiece)event("freeKick",side,scorer.id);
   if(cross)event("header",side,scorer.id,n.pitch?.actor);
   const source=penalty?([side===0?83:17,50] as [number,number]):(n.pitch.players.find(p=>p.id===scorer.id)?.point??n.ball);
   const attributes=card(scorer);
   const technique=penalty?attributes.penalties:setPiece?attributes.freeKicks:corner||cross?
     (taker?card(taker).corners*.45+attributes.heading*.55:attributes.heading):
     average(attributes,progress<.65?["longShots","shotPower","composure"]:["finishing","shooting","shotPower","composure","weakFoot"]);
   const baseline=penalty?.71:.07+progress*.09+(units[side].attack-units[other].defense)/360+rng()*.13;
   const quality=Math.max(.025,Math.min(penalty?.94:.6,baseline+(technique-55)/(penalty?235:420)));
   n.xg[side]+=quality;n.ball=[side===0?97:3,43+rng()*14];
   n.pitch={...n.pitch,ball:n.ball,carrier:undefined,action:cross?"Kafa vuruşu":"Şut",actor:scorer.id,from:source,to:n.ball};
   const accurate=Math.max(quality,Math.min(.88,.38+(technique-50)/220));
   const keeperFactor=Math.max(.65,Math.min(1.28,1-(units[other].saves-55)/150));
   if(rng()<accurate){
     n.target[side]++;
     if(rng()<Math.min(1,quality*keeperFactor/accurate)){
       const candidates=attackers.filter(p=>p.id!==scorer.id);
       const assist=penalty||setPiece||!candidates.length?undefined:candidates.find(p=>p.id===s.pitch?.actor||p.id===n.pitch?.target)?.id??(corner&&taker?.id!==scorer.id?taker?.id:undefined)??candidates[Math.floor(rng()*candidates.length)].id;
       playerStats(scorer.id).goals++;
       if(assist!==undefined)playerStats(assist).assists++;
       n.score[side]++;n.stoppages=(n.stoppages??0)+3;event(penalty?"penalty":"goal",side,scorer.id,assist);
       n.pitch={...n.pitch,action:"Gol",side:other};n.ball=[50,50];
     }else{
       const keeper=defend.find(p=>p.position==="KL");
       if(keeper)event("save",other,keeper.id);
       n.pitch={...n.pitch,action:"Kurtarış",target:keeper?.id,side:other};
     }
   }else n.events.unshift(`${n.minute}′ Şut dışarıda.`);
 }
 if(n.minute===44){
   n.firstHalfStoppages=n.stoppages??0;
   n.halfEnd=45+Math.min(4,Math.max(1,Math.floor(n.firstHalfStoppages/6)));
   n.endMinute=90+n.halfEnd-45;
 }
 if(n.minute===89+(n.halfEnd??45)-45)n.endMinute=90+(n.halfEnd??45)-45+
   Math.min(6,Math.max(1,Math.floor(((n.stoppages??0)-(n.firstHalfStoppages??0))/6)));
 if(n.pitch&&(n.pitch.action==="Gol"||n.pitch.action==="Kurtarış")){
   n.highlights=[...(n.highlights??[]),{minute:n.minute,frame:n.pitch}].slice(-10);
 }
 if(n.minute===n.endMinute&&m.competition?.startsWith("cup:")&&n.score[0]===n.score[1]){
   if(!n.extraTime){n.extraTime=true;n.endMinute+=30;n.events.unshift("Uzatma devreleri başladı.");}
   else{
     const probabilities=squads.map((list,side)=>Math.max(.56,Math.min(.89,.69+
       (list.reduce((sum,p)=>sum+card(p).penalties,0)/Math.max(1,list.length)-50)/270-(units[1-side].saves-50)/380)));
     n.shootout=penalties([probabilities[0],probabilities[1]],rng);
     n.events.unshift(`Seri penaltılar: ${n.shootout.join(" - ")}.`);
   }
 }
 return n;
}

export function summary(live:Live):MatchSummary{
 const {players,minutes,timeline,fouls,xg,passes,shots,target,possession}=live;
 return {players,minutes,timeline,fouls,xg,passes,shots,target,possession,shootout:live.shootout};
}

export function performance(stats:PlayerMatch|undefined,minutes:number){
 return Math.max(1,Math.min(10,6+minutes/180+(stats?.goals??0)*1.25+
   (stats?.assists??0)*.7-(stats?.yellow??0)*.35-(stats?.red?2:0)));
}

/** Canlı oyuncu puanı: gol/asist/kart üstüne kurtarış, yenilen gol ve skor etkisi. */
export function liveRating(live:Live,player:Career["players"][number],side:0|1){
 const minutes=live.minutes[player.id]??0;
 if(!minutes)return undefined;
 const base=performance(live.players[player.id],minutes);
 const saves=live.timeline.filter(e=>e.kind==="save"&&e.player===player.id).length;
 const conceded=live.score[side===0?1:0], diff=live.score[side]-live.score[side===0?1:0];
 const exposure=Math.min(1,minutes/90);
 const defensive=player.position==="KL"?.32:player.position==="DF"?.14:0;
 return Math.max(3,Math.min(10,base+saves*.3-conceded*defensive*exposure+Math.max(-2,Math.min(2,diff))*.12*exposure));
}
