import {startLive,tick,summary} from './liveMatch';

import type {MatchSummary} from './liveMatch';
import type {Career} from './engine';

export interface Management { lineup:number[]; formation:string; tempo:number; press:number; training:string; fitness:Record<number,number>; morale:number; news:string[]; ledger:{label:string;amount:number}[]; contracts?:Record<number,{wage:number;until:number}>; injuries?:Record<number,number>; sponsor?:number; board?:number; fans?:number; reputation?:number; facilities?:number; academy?:Career['players']; listed?:number[]; transferHistory?:{player:string;from:number;to:number;fee:number;season:number;week:number;kind:string}[]; bench?:number[]; captain?:number; penalty?:number; freeKick?:number; corner?:number; attitude?:string; passing?:string; roles?:Record<number,string>; suspensions?:Record<number,number> }

export type ManagedCareer=Career & {management?:Management};

export function management(c:ManagedCareer):Management {return c.management??{lineup:c.players.filter(p=>p.clubId===c.clubId).sort((a,b)=>Number(b.position==='KL')-Number(a.position==='KL')||b.ability-a.ability).slice(0,11).map(p=>p.id),formation:'4-4-2',tempo:50,press:50,training:'Dengeli',fitness:{},morale:70,news:[],ledger:[]};}

export function configure(c:ManagedCareer,patch:Partial<Management>):ManagedCareer{return {...c,management:{...management(c),...patch}};}

export const formations:Record<string,number[]>={"4-4-2":[4,4,2],"4-3-3":[4,3,3],"4-2-3-1":[4,2,3,1],"3-5-2":[3,5,2]};
export function positionForSlot(formation:string,slot:number){
 const rows=formations[formation]??formations["4-4-2"];
 return slot===0?"KL":slot<=rows[0]?"DF":slot>10-rows[rows.length-1]?"FV":"OS";
}
export function unavailable(m:Management,id:number){
 return (m.injuries?.[id]??0)>0||(m.suspensions?.[id]??0)>0;
}

export function matchLineup(c:ManagedCareer, lineup=management(c).lineup) {

 const m=management(c);

 const selected=c.players.filter(p=>p.clubId===c.clubId&&lineup.includes(p.id));

 if(lineup.length!==11||selected.length!==11||!selected.some(p=>p.position==='KL'))

   throw Error('İlk 11 ve en az bir kaleci seçin.');

 if(selected.some(p=>unavailable(m,p.id)))

   throw Error('Sakat veya cezalı futbolcuları ilk 11’den çıkarın.');

 return selected;

}



export function canRelease(c:Career,id:number) {

 const player=c.players.find(p=>p.id===id);

 if(!player||player.clubId===-1)return true;

 const remaining=c.players.filter(p=>p.clubId===player.clubId&&p.id!==id);

 return remaining.length>=11&&remaining.some(p=>p.position==='KL');

}



export function advance(c:ManagedCareer,rng=Math.random, liveScore?:[number,number], minutes?:Record<number,number>, report?:MatchSummary, simultaneous?:Record<number,{score:[number,number];report:MatchSummary}>):ManagedCareer {

 if(c.week>=c.fixtures.length)return c;

 const m=management(c), squad=c.players.filter(p=>p.clubId===c.clubId);
 if(c.fixtures[c.week].some(x=>x.home===c.clubId||x.away===c.clubId))matchLineup(c);
 const next:ManagedCareer={...c,week:c.week+1,fixtures:c.fixtures.map((round,index)=>index!==c.week?round:round.map(match=>{
   const own=match.home===c.clubId||match.away===c.clubId;
   const completed=simultaneous?.[match.home];
   if(!own&&completed)return {...match,hg:completed.score[0],ag:completed.score[1],report:completed.report};
   if(own&&liveScore)return {...match,hg:liveScore[0],ag:liveScore[1],report};
   let live=startLive();
   for(let minute=0;minute<90;minute++)live=tick(live,c,match,own?m.tempo:50,own?m.press:50,rng);
   if(own){minutes=live.minutes;report=summary(live);}
   return {...match,hg:live.score[0],ag:live.score[1],report:summary(live)};
 }))};
 const match=next.fixtures[c.week].find(x=>x.home===c.clubId||x.away===c.clubId);
 const result=match?(match.home===c.clubId?match.hg!-match.ag!:match.ag!-match.hg!):0;

 const wages=squad.reduce((s,p)=>s+(m.contracts?.[p.id]?.wage??Math.max(100,p.ability*45)),0), gate=match?.home===c.clubId?Math.round(Math.min(100000,c.clubs.find(x=>x.id===c.clubId)?.stadiumCapacity??15000)*(.45+(m.fans??65)/200)*16):0;
 const broadcast=match?25000:0, prize=match&&result>0?18000:0, income=gate+broadcast+prize+(m.sponsor??0);
 const clamp=(value:number)=>Math.max(0,Math.min(100,value));

 const played=(id:number)=>match?(minutes?minutes[id]??0:m.lineup.includes(id)?90:0):0;

 const fitness={...m.fitness};for(const p of squad)fitness[p.id]=Math.max(30,Math.min(100,(fitness[p.id]??100)+(m.training==='Dinlenme'?15:8)-((12+m.press/10)*played(p.id)/90)));

 const injuries:Record<number,number>={}; for(const p of squad){const remaining=Math.max(0,(m.injuries?.[p.id]??0)-1);if(remaining)injuries[p.id]=remaining;else if(played(p.id)>0&&rng()<(.012+(100-fitness[p.id])/2500)*played(p.id)/90)injuries[p.id]=1+Math.floor(rng()*4);}

 const suspensions={...m.suspensions};
 for(const p of squad){
   if(match)suspensions[p.id]=report?.players[p.id]?.red?1:Math.max(0,(suspensions[p.id]??0)-1);
   if(report?.players[p.id]?.injured)injuries[p.id]=Math.max(2,injuries[p.id]??0);
 }
 const players=next.players.map(p=>p.clubId===c.clubId&&p.age<25&&!injuries[p.id]&&m.training==='Gelişim'&&rng()<.22?{...p,ability:Math.min(p.potential,p.ability+1)}:p);

 return {...next,players,clubs:next.clubs.map(x=>x.id===c.clubId?{...x,budget:x.budget+income-wages}:x),management:{...m,fitness,injuries,suspensions,board:clamp((m.board??65)+Math.sign(result)*3+(income<wages?-1:0)),fans:clamp((m.fans??65)+Math.sign(result)*4),reputation:clamp((m.reputation??30)+Math.sign(result)),morale:Math.max(0,Math.min(100,m.morale+Math.sign(result)*5)),news:[`Hafta ${next.week}: ${match?`${match.hg} - ${match.ag}`:'Bay hafta'}`, ...m.news].slice(0,100),ledger:[{label:'Bilet geliri',amount:gate},{label:'Yayın geliri',amount:broadcast},{label:'Galibiyet primi',amount:prize},{label:'Sponsorluk',amount:m.sponsor??0},{label:'Maaş giderleri',amount:-wages},...m.ledger].slice(0,200)}};

}

export function buy(c:ManagedCareer,id:number,offer?:number,wage?:number,years=2):ManagedCareer {const p=c.players.find(x=>x.id===id),club=c.clubs.find(x=>x.id===c.clubId)!;if(!p||p.clubId===c.clubId)throw Error('Geçersiz oyuncu');if(!canRelease(c,p.id))throw Error('Satıcı kadrosu yetersiz');const asking=Math.max(10000,p.value||p.ability*10000);const fee=offer??asking;if(!Number.isFinite(fee)||fee<asking*.9)throw Error("Kulüp teklifi reddetti");const salary=wage??p.ability*45;if(!Number.isFinite(salary)||salary<p.ability*40||!Number.isInteger(years)||years<1||years>5)throw Error("Oyuncu sözleşmeyi reddetti");if(club.budget<fee)throw Error('Bütçe yetersiz');const m=management(c);return {...c,players:c.players.map(x=>x.id===id?{...x,clubId:c.clubId}:x),clubs:c.clubs.map(x=>({...x,budget:x.budget+(x.id===c.clubId?-fee:x.id===p.clubId?fee:0)})),management:{...m,contracts:{...m.contracts,[id]:{wage:salary,until:c.season+years}},news:[`${p.name} transfer edildi.`,...m.news],ledger:[{label:p.name,amount:-fee},...m.ledger]}};}



export function renew(c:ManagedCareer,id:number,wage:number,years:number):ManagedCareer {const p=c.players.find(p=>p.id===id&&p.clubId===c.clubId);if(!p||!Number.isFinite(wage)||wage<p.ability*40||!Number.isInteger(years)||years<1||years>5)throw Error('Sözleşme reddedildi');const m=management(c);return configure(c,{contracts:{...m.contracts,[id]:{wage,until:c.season+years}}});}
