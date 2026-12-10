import {playWeek} from './engine';
import type {Career} from './engine';
export interface Management { lineup:number[]; formation:string; tempo:number; press:number; training:string; fitness:Record<number,number>; morale:number; news:string[]; ledger:{label:string;amount:number}[]; contracts?:Record<number,{wage:number;until:number}>; injuries?:Record<number,number>; sponsor?:number }
export type ManagedCareer=Career & {management?:Management};
export function management(c:ManagedCareer):Management {return c.management??{lineup:c.players.filter(p=>p.clubId===c.clubId).sort((a,b)=>Number(b.position==='KL')-Number(a.position==='KL')||b.ability-a.ability).slice(0,11).map(p=>p.id),formation:'4-4-2',tempo:50,press:50,training:'Dengeli',fitness:{},morale:70,news:[],ledger:[]};}
export function configure(c:ManagedCareer,patch:Partial<Management>):ManagedCareer{return {...c,management:{...management(c),...patch}};}
export function matchLineup(c:ManagedCareer, lineup=management(c).lineup) {
 const m=management(c);
 const selected=c.players.filter(p=>p.clubId===c.clubId&&lineup.includes(p.id));
 if(lineup.length!==11||selected.length!==11||!selected.some(p=>p.position==='KL'))
   throw Error('�lk 11 ve en az bir kaleci se�in.');
 if(selected.some(p=>(m.injuries?.[p.id]??0)>0))
   throw Error('Sakat futbolcular� ilk 11�den ��kar�n.');
 return selected;
}

export function canRelease(c:Career,id:number) {
 const player=c.players.find(p=>p.id===id);
 if(!player||player.clubId===-1)return true;
 const remaining=c.players.filter(p=>p.clubId===player.clubId&&p.id!==id);
 return remaining.length>=11&&remaining.some(p=>p.position==='KL');
}

export function advance(c:ManagedCareer,rng=Math.random, liveScore?:[number,number], minutes?:Record<number,number>):ManagedCareer {
 if(c.week>=c.fixtures.length)return c;
 const m=management(c), squad=c.players.filter(p=>p.clubId===c.clubId), selected=squad.filter(p=>m.lineup.includes(p.id));
 if(selected.length!==11||!selected.some(p=>p.position==='KL'))throw Error('İlk 11 ve en az bir kaleci seçin.');
 const avg=selected.reduce((s,p)=>s+p.ability*(.65+.35*(m.fitness[p.id]??100)/100),0)/Math.max(1,selected.length);
 const original=c.clubs.find(x=>x.id===c.clubId)!;
 const next=playWeek({...c,clubs:c.clubs.map(x=>x.id===c.clubId&&selected.length?{...x,strength:avg+(m.morale-70)/10+(m.tempo+m.press-100)/40+(m.formation==='4-3-3'?1:m.formation==='3-5-2'?-1:0)}:x)},rng);
 const match=next.fixtures[c.week].find(x=>x.home===c.clubId||x.away===c.clubId);
 if(match&&liveScore){match.hg=liveScore[0];match.ag=liveScore[1];}
 const result=match?(match.home===c.clubId?match.hg!-match.ag!:match.ag!-match.hg!):0;
 const wages=squad.reduce((s,p)=>s+(m.contracts?.[p.id]?.wage??Math.max(100,p.ability*45)),0), income=(match?.home===c.clubId?120000:0)+(m.sponsor??0);
 const played=(id:number)=>match?(minutes?minutes[id]??0:m.lineup.includes(id)?90:0):0;
 const fitness={...m.fitness};for(const p of squad)fitness[p.id]=Math.max(30,Math.min(100,(fitness[p.id]??100)+(m.training==='Dinlenme'?15:8)-((12+m.press/10)*played(p.id)/90)));
 const injuries:Record<number,number>={}; for(const p of squad){const remaining=Math.max(0,(m.injuries?.[p.id]??0)-1);if(remaining)injuries[p.id]=remaining;else if(played(p.id)>0&&rng()<(.012+(100-fitness[p.id])/2500)*played(p.id)/90)injuries[p.id]=1+Math.floor(rng()*4);}
 const players=next.players.map(p=>p.clubId===c.clubId&&p.age<25&&!injuries[p.id]&&m.training==='Gelişim'&&rng()<.22?{...p,ability:Math.min(p.potential,p.ability+1)}:p);
 return {...next,players,clubs:next.clubs.map(x=>x.id===c.clubId?{...x,strength:original.strength,budget:x.budget+income-wages}:x),management:{...m,fitness,injuries,morale:Math.max(0,Math.min(100,m.morale+Math.sign(result)*5)),news:[`Hafta ${next.week}: ${match?`${match.hg} - ${match.ag}`:'Bay hafta'}`, ...m.news].slice(0,100),ledger:[{label:'Haftalık maç geliri ve maaşlar',amount:income-wages},...m.ledger].slice(0,200)}};
}
export function buy(c:ManagedCareer,id:number,offer?:number,wage?:number,years=2):ManagedCareer {const p=c.players.find(x=>x.id===id),club=c.clubs.find(x=>x.id===c.clubId)!;if(!p||p.clubId===c.clubId)throw Error('Geçersiz oyuncu');if(!canRelease(c,p.id))throw Error('Satıcı kadrosu yetersiz');const asking=Math.max(10000,p.value||p.ability*10000);const fee=offer??asking;if(!Number.isFinite(fee)||fee<asking*.9)throw Error("Kulüp teklifi reddetti");const salary=wage??p.ability*45;if(!Number.isFinite(salary)||salary<p.ability*40||!Number.isInteger(years)||years<1||years>5)throw Error("Oyuncu sözleşmeyi reddetti");if(club.budget<fee)throw Error('Bütçe yetersiz');const m=management(c);return {...c,players:c.players.map(x=>x.id===id?{...x,clubId:c.clubId}:x),clubs:c.clubs.map(x=>({...x,budget:x.budget+(x.id===c.clubId?-fee:x.id===p.clubId?fee:0)})),management:{...m,contracts:{...m.contracts,[id]:{wage:salary,until:c.season+years}},news:[`${p.name} transfer edildi.`,...m.news],ledger:[{label:p.name,amount:-fee},...m.ledger]}};}

export function renew(c:ManagedCareer,id:number,wage:number,years:number):ManagedCareer {const p=c.players.find(p=>p.id===id&&p.clubId===c.clubId);if(!p||!Number.isFinite(wage)||wage<p.ability*40||!Number.isInteger(years)||years<1||years>5)throw Error('Sözleşme reddedildi');const m=management(c);return configure(c,{contracts:{...m.contracts,[id]:{wage,until:c.season+years}}});}
