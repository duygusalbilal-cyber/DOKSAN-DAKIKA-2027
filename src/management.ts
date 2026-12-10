import {playWeek} from './engine';
import type {Career} from './engine';
export interface Management { lineup:number[]; formation:string; tempo:number; press:number; training:string; fitness:Record<number,number>; morale:number; news:string[]; ledger:{label:string;amount:number}[] }
export type ManagedCareer=Career & {management?:Management};
export function management(c:ManagedCareer):Management {return c.management??{lineup:c.players.filter(p=>p.clubId===c.clubId).sort((a,b)=>Number(b.position==='KL')-Number(a.position==='KL')||b.ability-a.ability).slice(0,11).map(p=>p.id),formation:'4-4-2',tempo:50,press:50,training:'Dengeli',fitness:{},morale:70,news:[],ledger:[]};}
export function configure(c:ManagedCareer,patch:Partial<Management>):ManagedCareer{return {...c,management:{...management(c),...patch}};}
export function advance(c:ManagedCareer,rng=Math.random, liveScore?:[number,number]):ManagedCareer {
 if(c.week>=c.fixtures.length)return c;
 const m=management(c), squad=c.players.filter(p=>p.clubId===c.clubId), selected=squad.filter(p=>m.lineup.includes(p.id));
 if(selected.length!==11||!selected.some(p=>p.position==='KL'))throw Error('İlk 11 ve en az bir kaleci seçin.');
 const avg=selected.reduce((s,p)=>s+p.ability*(.65+.35*(m.fitness[p.id]??100)/100),0)/11;
 const original=c.clubs.find(x=>x.id===c.clubId)!;
 const next=playWeek({...c,clubs:c.clubs.map(x=>x.id===c.clubId?{...x,strength:avg+(m.morale-70)/10+(m.tempo+m.press-100)/40+(m.formation==='4-3-3'?1:m.formation==='3-5-2'?-1:0)}:x)},rng);
 const match=next.fixtures[c.week].find(x=>x.home===c.clubId||x.away===c.clubId);
 if(match&&liveScore){match.hg=liveScore[0];match.ag=liveScore[1];}
 const result=match?(match.home===c.clubId?match.hg!-match.ag!:match.ag!-match.hg!):0;
 const wages=squad.reduce((s,p)=>s+Math.max(100,p.ability*45),0), income=match?.home===c.clubId?120000:0;
 const fitness={...m.fitness};for(const p of squad)fitness[p.id]=Math.max(30,Math.min(100,(fitness[p.id]??100)+(m.training==='Dinlenme'?15:8)-(match&&m.lineup.includes(p.id)?12+m.press/10:0)));
 return {...next,clubs:next.clubs.map(x=>x.id===c.clubId?{...x,strength:original.strength,budget:x.budget+income-wages}:x),management:{...m,fitness,morale:Math.max(0,Math.min(100,m.morale+Math.sign(result)*5)),news:[`Hafta ${next.week}: ${match?`${match.hg} - ${match.ag}`:'Bay hafta'}`, ...m.news].slice(0,100),ledger:[{label:'Haftalık maç geliri ve maaşlar',amount:income-wages},...m.ledger].slice(0,200)}};
}
export function buy(c:ManagedCareer,id:number):ManagedCareer {const p=c.players.find(x=>x.id===id),club=c.clubs.find(x=>x.id===c.clubId)!;if(!p||p.clubId===c.clubId)throw Error('Geçersiz oyuncu');if(c.players.filter(x=>x.clubId===p.clubId).length<=11)throw Error('Satıcı kadrosu yetersiz');const fee=Math.max(10000,p.value||p.ability*10000);if(club.budget<fee)throw Error('Bütçe yetersiz');const m=management(c);return {...c,players:c.players.map(x=>x.id===id?{...x,clubId:c.clubId}:x),clubs:c.clubs.map(x=>({...x,budget:x.budget+(x.id===c.clubId?-fee:x.id===p.clubId?fee:0)})),management:{...m,news:[`${p.name} transfer edildi.`,...m.news],ledger:[{label:p.name,amount:-fee},...m.ledger]}};}
