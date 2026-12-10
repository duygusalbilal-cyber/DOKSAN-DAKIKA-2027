import type {Career, Match} from './engine';
import {management} from './management';
export type Side=0|1;
export interface Live {minute:number; minutes:Record<number,number>; score:[number,number]; shots:[number,number]; target:[number,number]; possession:[number,number]; xg:[number,number]; passes:[number,number]; ball:[number,number]; side:Side; events:string[]}
export function startLive():Live{return {minute:0,minutes:{},score:[0,0],shots:[0,0],target:[0,0],possession:[0,0],xg:[0,0],passes:[0,0],ball:[50,50],side:0,events:[]}}
export function tick(s:Live,c:Career,m:Match,tempo:number,press:number,rng=Math.random):Live{
 if(s.minute>=90)return s;
 const n:Live=JSON.parse(JSON.stringify(s)); n.minute++;
 const mg=management(c); for(const id of mg.lineup)n.minutes[id]=(n.minutes[id]??0)+1; const ids=[m.home,m.away];
 const strength=ids.map(id=>{const p=c.players.filter(p=>p.clubId===id&&(id!==c.clubId||mg.lineup.includes(p.id))).sort((a,b)=>b.ability-a.ability).slice(0,11);return p.length?p.reduce((a,b)=>a+b.ability*(.7+.3*(mg.fitness[b.id]??100)/100),0)/p.length:50});
 const own:Side=m.home===c.clubId?0:1;
 const edge=Math.max(.2,Math.min(.8,.53+(strength[0]-strength[1])/160+(own===0?1:-1)*(press-50)/500));
 const side:Side=rng()<edge?0:1; n.side=side;n.possession[side]++;
 n.passes[side]+=2+Math.floor(rng()*7); const direction=side===0?1:-1;
 n.ball=[Math.max(5,Math.min(95,s.ball[0]+direction*(8+rng()*25))),15+rng()*70];
 const chance=.23+(side===own?(tempo-50)/400:0);
 if(rng()<chance){n.shots[side]++;const quality=Math.max(.04,Math.min(.55,.12+(strength[side]-strength[1-side])/250+rng()*.14));n.xg[side]+=quality;n.ball=[side===0?92:8,40+rng()*20];if(rng()<Math.max(.4,quality)){n.target[side]++;if(rng()<quality/Math.max(.4,quality)){n.score[side]++;n.events.unshift(`${n.minute}′ GOL! ${c.clubs.find(x=>x.id===ids[side])?.name}`);n.ball=[50,50];}else n.events.unshift(`${n.minute}′ Kaleci kurtardı.`);}else n.events.unshift(`${n.minute}′ Şut dışarıda.`);}
 return n;
}
