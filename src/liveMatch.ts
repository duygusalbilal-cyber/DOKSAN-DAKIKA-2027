import {simulatedAttributes} from './engine';
import type {Career, Match} from './engine';
import {management,positionForSlot} from './management';
export type Side=0|1;
export interface PlayerMatch { goals:number; assists:number; yellow:number; red:boolean; injured:boolean }
export interface MatchEvent { minute:number; side:Side; player:number; assist?:number; kind:"goal"|"penalty"|"yellow"|"red"|"injury" }
export type MatchSummary=Pick<Live,"players"|"minutes"|"timeline"|"fouls"|"xg"|"passes"|"shots"|"target"|"possession">;

export interface Live {minute:number; minutes:Record<number,number>; timeline:MatchEvent[]; players:Record<number,PlayerMatch>; fouls:[number,number]; score:[number,number]; shots:[number,number]; target:[number,number]; possession:[number,number]; xg:[number,number]; passes:[number,number]; ball:[number,number]; side:Side; events:string[]}
export function startLive():Live{return {minute:0,minutes:{},timeline:[],players:{},fouls:[0,0],score:[0,0],shots:[0,0],target:[0,0],possession:[0,0],xg:[0,0],passes:[0,0],ball:[50,50],side:0,events:[]}}
const byRoster=new WeakMap<Career["players"],{clubs:Map<number,Career["players"]>;names:Map<number,string>}>();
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
   index={clubs,names};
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
 const strength=squads.map((list,side)=>list.reduce((sum,p)=>{
   const slot=mg.lineup.indexOf(p.id);
   const role=side===own?mg.roles?.[slot]:undefined;
   const roleBonus=role==="Oyun kurucu"&&p.position==="OS"?3:role==="Bitirici"&&p.position==="FV"?3:role==="Markajcı"&&p.position==="DF"?3:0;
   const fit=side===own?(mg.fitness[p.id]??100):100;
   const desired=positionForSlot(mg.formation,slot);
   const attribute=simulatedAttributes(p);
   const compatibility=side===own&&desired!==p.position?(attribute.alternative.includes(desired)?-2:-6):0;
   return sum+(p.ability*.7+(attribute.technical+attribute.physical+attribute.mental)*.1+roleBonus+compatibility)*(.7+.3*fit/100);
 },0)/11);
 const ownEdge=own===0?1:own===1?-1:0;
 const captain=own>=0&&squads[own].some(p=>p.id===mg.captain)?2:0;
 const edge=Math.max(.2,Math.min(.8,.53+(strength[0]-strength[1]+ownEdge*(captain+(mg.morale-70)/7))/160+ownEdge*(press-50)/500));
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
 const chance=.23+(side===own?(tempo-50)/400+attitude:0);
 if(attackers.length&&(penalty||rng()<chance)){
   n.shots[side]++;
   const corner=!penalty&&!setPiece&&rng()<.13;
   const preferred=side===own?(penalty?mg.penalty:setPiece?mg.freeKick:corner?mg.corner:undefined):undefined;
   const taker=attackers.find(p=>p.id===preferred);
   const scorer=!corner&&taker?taker:attackers[Math.floor(rng()*attackers.length)];
   const quality=penalty?.76:Math.max(.04,Math.min(.55,.1+(strength[side]-strength[other])/250+(scorer.ability-50)/500+rng()*.14+(taker?.id===preferred&&preferred!==undefined?.025:0)));
   n.xg[side]+=quality;n.ball=[side===0?92:8,40+rng()*20];
   const accurate=Math.max(.4,quality);
   if(rng()<accurate){
     n.target[side]++;
     if(rng()<quality/accurate){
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
