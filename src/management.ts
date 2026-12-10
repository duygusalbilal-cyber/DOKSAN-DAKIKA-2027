import {startLive,tick,summary} from './liveMatch';

import type {MatchSummary} from './liveMatch';
import type {Career} from './engine';

export interface Management { lineup:number[]; formation:string; tempo:number; press:number; training:string; fitness:Record<number,number>; morale:number; news:string[]; ledger:{label:string;amount:number}[]; contracts?:Record<number,{wage:number;until:number}>; injuries?:Record<number,number>; sponsor?:number; board?:number; fans?:number; reputation?:number; facilities?:number; academy?:Career['players']; intakeSeason?:number; listed?:number[]; loans?:Record<number,{from:number;until:number;option:number}>; transferHistory?:{player:string;from:number;to:number;fee:number;season:number;week:number;kind:string}[]; bench?:number[]; captain?:number; penalty?:number; freeKick?:number; corner?:number; attitude?:string; passing?:string; roles?:Record<number,string>; suspensions?:Record<number,number> }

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

 const loans=management(c).loans;
 const remaining=c.players.filter(p=>p.clubId===player.clubId&&p.id!==id&&!loans?.[p.id]);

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

export function buy(c:ManagedCareer,id:number,offer?:number,wage?:number,years=2,loan=false):ManagedCareer {const p=c.players.find(x=>x.id===id),club=c.clubs.find(x=>x.id===c.clubId)!;if(!p||p.retired||p.clubId===c.clubId||management(c).loans?.[id]||(loan&&p.clubId===-1))throw Error('Geçersiz oyuncu');if(!transferWindow(c))throw Error('Transfer dönemi kapalı.');if(!canRelease(c,p.id))throw Error('Satıcı kadrosu yetersiz');const value=Math.max(10000,p.value||p.ability*10000);const asking=p.clubId===-1?0:loan?Math.ceil(value*.12):value;const fee=offer??asking;if(!Number.isFinite(fee)||fee<asking*.9||(p.clubId===-1&&fee!==0))throw Error("Kulüp teklifi reddetti");const salary=wage??p.ability*45;if(!Number.isFinite(salary)||salary<p.ability*40||!Number.isInteger(years)||years<1||years>5)throw Error("Oyuncu sözleşmeyi reddetti");if(club.budget<fee)throw Error('Bütçe yetersiz');const m=management(c);return {...c,players:c.players.map(x=>x.id===id?{...x,clubId:c.clubId}:x),clubs:c.clubs.map(x=>({...x,budget:x.budget+(x.id===c.clubId?-fee:x.id===p.clubId?fee:0)})),management:{...m,contracts:{...m.contracts,[id]:{wage:salary,until:c.season+(loan?1:years)}},
 loans:loan?{...m.loans,[id]:{from:p.clubId,until:c.season+1,option:value}}:m.loans,
 transferHistory:recordTransfer(c,p.name,p.clubId,c.clubId,fee,loan?"Kiralama":p.clubId===-1?"Serbest transfer":"Bonservis"),
 news:[`${p.name} ${loan?"kiralandı":"transfer edildi"}.`,...m.news],ledger:[{label:p.name,amount:-fee},...m.ledger]}};}



export function renew(c:ManagedCareer,id:number,wage:number,years:number):ManagedCareer {const p=c.players.find(p=>p.id===id&&p.clubId===c.clubId);if(!p||!Number.isFinite(wage)||wage<p.ability*40||!Number.isInteger(years)||years<1||years>5)throw Error('Sözleşme reddedildi');const m=management(c);return configure(c,{contracts:{...m.contracts,[id]:{wage,until:c.season+years}}});}


export function transferWindow(c:Career){
 return c.week<4||Math.abs(c.week-Math.floor(c.fixtures.length/2))<=1;
}

function recordTransfer(c:ManagedCareer,player:string,from:number,to:number,fee:number,kind:string){
 return [{player,from,to,fee,season:c.season,week:c.week,kind},...(management(c).transferHistory??[])].slice(0,500);
}

export function listForTransfer(c:ManagedCareer,id:number){
 const p=c.players.find(p=>p.id===id&&p.clubId===c.clubId);
 if(!p||management(c).loans?.[id])throw Error("Futbolcu transfer listesine eklenemiyor.");
 const listed=management(c).listed??[];
 return configure(c,{listed:listed.includes(id)?listed.filter(player=>player!==id):[...listed,id]});
}

export function sell(c:ManagedCareer,id:number){
 const m=management(c), p=c.players.find(p=>p.id===id&&p.clubId===c.clubId);
 if(!p||!m.listed?.includes(id)||m.loans?.[id]||!canRelease(c,id))throw Error("Futbolcu satılamıyor. Kadro yeterliliğini kontrol edin.");
 if(!transferWindow(c))throw Error("Transfer dönemi kapalı.");
 const fee=Math.max(10000,Math.round(p.value*.85));
 const buyer=c.clubs.filter(club=>club.id!==c.clubId&&club.budget>=fee)
   .sort((a,b)=>b.budget-a.budget)[0];
 if(!buyer)throw Error("Bütçesi yeterli alıcı bulunamadı.");
 const contracts={...m.contracts}; delete contracts[id];
 const next={...c,players:c.players.map(player=>player.id===id?{...player,clubId:buyer.id}:player),
   clubs:c.clubs.map(club=>({...club,budget:club.budget+(club.id===buyer.id?-fee:club.id===c.clubId?fee:0)}))};
 return configure(next,{contracts,lineup:m.lineup.filter(player=>player!==id),listed:m.listed.filter(player=>player!==id),
   transferHistory:recordTransfer(c,p.name,c.clubId,buyer.id,fee,"Satış"),news:[`${p.name}, ${buyer.name} kulübüne satıldı.`,...m.news],
   ledger:[{label:`${p.name} satış geliri`,amount:fee},...m.ledger]});
}

export function exerciseOption(c:ManagedCareer,id:number){
 const m=management(c), loan=m.loans?.[id], club=c.clubs.find(x=>x.id===c.clubId);
 const player=c.players.find(p=>p.id===id&&p.clubId===c.clubId);
 if(!loan||!player||!club||club.budget<loan.option)throw Error("Satın alma opsiyonu uygulanamıyor.");
 if(!transferWindow(c))throw Error("Transfer dönemi kapalı.");
 const loans={...m.loans};delete loans[id];
 const clubs=c.clubs.map(x=>({...x,budget:x.budget+(x.id===loan.from?loan.option:x.id===c.clubId?-loan.option:0)}));
 return configure({...c,clubs},{loans,contracts:{...m.contracts,[id]:{wage:m.contracts?.[id]?.wage??player.ability*45,until:c.season+2}},
   transferHistory:recordTransfer(c,player.name,loan.from,c.clubId,loan.option,"Satın alma opsiyonu"),
   ledger:[{label:`${player.name} satın alma opsiyonu`,amount:-loan.option},...m.ledger]});
}

export function settleSeason(c:ManagedCareer):ManagedCareer{
 const m=management(c);
 const loans={...m.loans}, contracts={...m.contracts};
 let working=c;
 const messages:string[]=[];
 for(const p of c.players){
   const loan=loans[p.id];
   if(loan&&loan.until<=c.season){
     working={...working,players:working.players.map(x=>x.id===p.id?{...x,clubId:loan.from}:x)};
     messages.push(`${p.name} kiralıktan döndü.`);
     delete loans[p.id];delete contracts[p.id];
   }else if(contracts[p.id]?.until<=c.season&&p.clubId===c.clubId){
     if(canRelease(working,p.id)){
       working={...working,players:working.players.map(x=>x.id===p.id?{...x,clubId:-1}:x)};
       delete contracts[p.id];
       messages.push(`${p.name} sözleşmesi bitti ve serbest kaldı.`);
     }else{
       contracts[p.id]={...contracts[p.id],until:c.season+1};
       messages.push(`${p.name} kadro yeterliliği için bir sezonluk simülasyon sözleşmesi imzaladı.`);
     }
   }else if(p.age>=39&&p.clubId>=0&&!loan&&canRelease(working,p.id)){
     working={...working,players:working.players.map(x=>x.id===p.id?{...x,clubId:-1,retired:true}:x)};
     delete contracts[p.id];
     messages.push(`${p.name} emekli oldu.`);
   }
 }
 const ids=new Set(working.players.filter(p=>p.clubId===c.clubId).map(p=>p.id));
 const academy=(m.academy??[]).map(p=>({...p,age:p.age+1,ability:Math.min(p.potential,p.ability+2)}));
 return configure(working,{loans,contracts,academy,lineup:m.lineup.filter(id=>ids.has(id)),bench:m.bench?.filter(id=>ids.has(id)),
   listed:m.listed?.filter(id=>ids.has(id)),news:[...messages,...m.news].slice(0,100)});
}

export function invest(c:ManagedCareer){
 const m=management(c), level=m.facilities??1;
 const cost=level*350000;
 const club=c.clubs.find(x=>x.id===c.clubId);
 if(!club||level>=5||club.budget<cost)throw Error("Tesis yatırımı yapılamıyor.");
 const clubs=c.clubs.map(x=>x.id===club.id?{...x,budget:x.budget-cost}:x);
 return configure({...c,clubs},{facilities:level+1,ledger:[{label:"Altyapı tesis yatırımı",amount:-cost},...m.ledger]});
}

export function academyIntake(c:ManagedCareer,rng=Math.random){
 const m=management(c);
 if(m.intakeSeason===c.season)throw Error("Bu sezonun altyapı seçmeleri tamamlandı.");
 const start=Math.max(-1,...c.players.map(p=>p.id),...(m.academy??[]).map(p=>p.id))+1;
 const count=2+(m.facilities??1);
 const intake=Array.from({length:count},(_,i)=>{
   const ability=35+Math.floor(rng()*15)+(m.facilities??1)*2;
   return {id:start+i,clubId:c.clubId,name:`Akademi oyuncusu ${c.season}-${i+1}`,age:16+i%3,position:["KL","DF","OS","FV"][i%4],
     ability,potential:Math.min(97,ability+15+Math.floor(rng()*20)),value:ability**3*3,simulated:true};
 });
 return configure(c,{academy:[...(m.academy??[]),...intake],intakeSeason:c.season});
}

export function promoteAcademy(c:ManagedCareer,id:number){
 const m=management(c), player=m.academy?.find(p=>p.id===id);
 if(!player)throw Error("Altyapı oyuncusu bulunamadı.");
 return configure({...c,players:[...c.players,player]},{
   academy:m.academy?.filter(p=>p.id!==id),
   contracts:{...m.contracts,[id]:{wage:player.ability*40,until:c.season+2}},
   news:[`${player.name} A takıma yükseldi.`,...m.news]});
}
