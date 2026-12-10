import {attributesFor,roleFit} from './playerRatings';
import type {Attribute,Attributes} from './playerRatings';
import {matchVenue} from './stadium';
import type {Career, Match} from './engine';
import {management,positionForSlot} from './management';
export type Side=0|1;
export interface PlayerMatch { goals:number; assists:number; yellow:number; red:boolean; injured:boolean }
export interface MatchEvent { minute:number; side:Side; player:number; assist?:number; kind:"goal"|"penalty"|"yellow"|"red"|"injury" }
export type MatchSummary=Pick<Live,"players"|"minutes"|"timeline"|"fouls"|"xg"|"passes"|"shots"|"target"|"possession">;

export interface Live {minute:number; minutes:Record<number,number>; timeline:MatchEvent[]; players:Record<number,PlayerMatch>; fouls:[number,number]; score:[number,number]; shots:[number,number]; target:[number,number]; possession:[number,number]; xg:[number,number]; passes:[number,number]; ball:[number,number]; side:Side; events:string[]}
export function startLive():Live{return {minute:0,minutes:{},timeline:[],players:{},fouls:[0,0],score:[0,0],shots:[0,0],target:[0,0],possession:[0,0],xg:[0,0],passes:[0,0],ball:[50,50],side:0,events:[]}}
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
 if(s.minute>=90)return s;
 const n:Live=JSON.parse(JSON.stringify(s)); n.minute++;
 const mg=management(c);
 const ids=[m.home,m.away];
 const own=m.home===c.clubId?0:m.away===c.clubId?1:-1;
 const playerStats=(id:number)=>n.players[id]??={goals:0,assists:0,yellow:0,red:false,injured:false};
 const index=roster(c);
 const squads=ids.map((id,side)=>{
   const players=index.clubs.get(id)??[];
   const lineup=side===own?players.filter(p=>mg.lineup.includes(p.id)):
     [...players.filter(p=>p.position==="KL").slice(0,1),...players.filter(p=>p.position!=="KL").slice(0,10)];
   return lineup.filter(p=>!n.players[p.id]?.red&&!n.players[p.id]?.injured);
 });
 for(const p of squads.flat())n.minutes[p.id]=(n.minutes[p.id]??0)+1;
 const units=squads.map((list,side)=>{
   const keeper=list.find(p=>p.position==="KL");
   let control=0,attack=0,defense=0;
   for(const p of list){
     if(p===keeper)continue;
     const attributes=card(p);
     const slot=mg.lineup.indexOf(p.id);
     const role=side===own?mg.roles?.[slot]:undefined;
     const fit=side===own?roleFit(p,positionForSlot(mg.formation,slot)):1;
     const fitness=side===own?(mg.fitness[p.id]??100):100;
     const fatigue=Math.max(.65,.70+.30*fitness/100-(n.minutes[p.id]??0)*(100-attributes.stamina)/27000);
     const weight=fit*fatigue;
     control+=(average(attributes,["passing","longPassing","control","technique","decisions","teamwork"])+(role==="Oyun kurucu"?5:0))*weight;
     attack+=(average(attributes,["pace","acceleration","dribbling","shooting","creativity","finishing"])+(role==="Bitirici"?5:0))*weight;
     defense+=(average(attributes,["defending","marking","tackling","strength","heading","positioning"])+(role==="Markajcı"?5:0))*weight;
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
 const side:Side=rng()<edge?0:1;
 const other:Side=side===0?1:0;
 n.side=side;n.possession[side]++;
 n.passes[side]+=2+Math.floor(rng()*7)+(side===own?(mg.passing==="Kısa"?2:mg.passing==="Direkt"?-1:0):0);
 const direction=side===0?1:-1;
 n.ball=[Math.max(5,Math.min(95,s.ball[0]+direction*(8+rng()*25))),15+rng()*70];
 if(side===own&&mg.passing==="Direkt")n.ball[0]=Math.max(5,Math.min(95,n.ball[0]+direction*9));
 function event(kind:MatchEvent["kind"],team:Side,id:number,assist?:number){
   n.timeline.push({minute:n.minute,side:team,player:id,assist,kind});
   const label={goal:"Gol",penalty:"Penaltı golü",yellow:"Sarı kart",red:"Kırmızı kart",injury:"Sakatlık"}[kind];
   n.events.unshift(`${n.minute}′ ${label} · ${index.names.get(id)??""}`);
 }
 const defend=squads[other];
 const foul=rng()<.14+(other===own?(press-50)/700:0)&&defend.length>0;
 const penalty=foul&&rng()<.08;
 const setPiece=foul&&!penalty;
 if(foul){
   n.fouls[other]++;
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
 const chance=Math.max(.08,Math.min(.42,.23+(units[side].attack-units[other].defense)/340+(side===own?(tempo-50)/400+attitude:0)));
 if(attackers.length&&(penalty||rng()<chance)){
   n.shots[side]++;
   const corner=!penalty&&!setPiece&&rng()<.13;
   const preferred=side===own?(penalty?mg.penalty:setPiece?mg.freeKick:corner?mg.corner:undefined):undefined;
   const taker=attackers.find(p=>p.id===preferred);
   const scorer=!corner&&taker?taker:attackers[Math.floor(rng()*attackers.length)];
   const attributes=card(scorer);
   const technique=penalty?attributes.penalties:setPiece?attributes.freeKicks:corner?
     (taker?card(taker).corners*.45+attributes.heading*.55:attributes.heading):
     average(attributes,["finishing","shooting","composure","weakFoot"]);
   const baseline=penalty?.71:.11+(units[side].attack-units[other].defense)/360+rng()*.13;
   const quality=Math.max(.025,Math.min(penalty?.94:.6,baseline+(technique-55)/(penalty?235:420)));
   n.xg[side]+=quality;n.ball=[side===0?92:8,40+rng()*20];
   const accurate=Math.max(quality,Math.min(.88,.38+(technique-50)/220));
   const keeperFactor=Math.max(.65,Math.min(1.28,1-(units[other].saves-55)/150));
   if(rng()<accurate){
     n.target[side]++;
     if(rng()<Math.min(1,quality*keeperFactor/accurate)){
       const candidates=attackers.filter(p=>p.id!==scorer.id);
       const assist=penalty||setPiece||!candidates.length?undefined:(corner&&taker?.id!==scorer.id?taker?.id:undefined)??candidates[Math.floor(rng()*candidates.length)].id;
       playerStats(scorer.id).goals++;
       if(assist!==undefined)playerStats(assist).assists++;
       n.score[side]++;event(penalty?"penalty":"goal",side,scorer.id,assist);n.ball=[50,50];
     }else n.events.unshift(`${n.minute}′ Kaleci kurtardı.`);
   }else n.events.unshift(`${n.minute}′ Şut dışarıda.`);
 }
 return n;
}

export function summary(live:Live):MatchSummary{
 const {players,minutes,timeline,fouls,xg,passes,shots,target,possession}=live;
 return {players,minutes,timeline,fouls,xg,passes,shots,target,possession};
}

export function performance(stats:PlayerMatch|undefined,minutes:number){
 return Math.max(1,Math.min(10,6+minutes/180+(stats?.goals??0)*1.25+
   (stats?.assists??0)*.7-(stats?.yellow??0)*.35-(stats?.red?2:0)));
}
