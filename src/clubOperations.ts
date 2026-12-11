import {weeklyWage} from "./playerRatings";
import type {Career,Player} from "./engine";
import type {Management,ManagedCareer} from "./management";

export interface ContractTerms {agentFee?:number;signing:number;goalBonus:number;release:number;installments:number;buyObligation:number}
export interface Payment {buyer:number;seller:number;amount:number;remaining:number;nextWeek:number;player:string;seasonDue?:number}
export interface ScoutAssignment {started:number;weeks:number;quality:number}
export interface ClubOperations {
  scoutAssignments?:Record<number,ScoutAssignment>; transferQuotes?:Record<number,{fee:number;expires:number}>; scoutRegion?:string;

  financeWeek?:number; scoutShortlist?:number[]; debts?:Payment[]; goalBonuses?:Record<number,number>; releaseClauses?:Record<number,number>;
  seasonTickets?:number; stadiumUpgrade?:number; trainingUpgrade?:number; pressure?:number;
  playerMorale?:Record<number,number>; meetingWeek?:number; rumors?:string[];
}
const bound=(v:number)=>Math.max(0,Math.min(100,v));
export function transferTerms(input:Partial<ContractTerms>={}):ContractTerms{
 const terms={agentFee:0,signing:0,goalBonus:0,release:0,installments:1,buyObligation:0,...input};
 if(Object.values(terms).some(v=>!Number.isSafeInteger(v)||v<0||v>250000000)||terms.installments<1||terms.installments>6)
   throw Error("Geçersiz sözleşme maddesi.");
 return terms;
}

export function transferInterest(c:Career,m:Management,p:Player,wage:number){
 const club=c.clubs.find(x=>x.id===c.clubId);
 const depth=c.players.filter(x=>x.clubId===c.clubId&&x.position===p.position).length;
 return bound(52+(m.reputation??30)/3+((club?.strength??60)-p.ability)*.7+
   (wage/weeklyWage(p)-1)*37-Math.max(0,depth-4)*3);
}

export function requestQuote(c:ManagedCareer,m:Management,id:number):ManagedCareer {
 const target=c.players.find(player=>player.id===id);
 if(!target||target.retired||target.clubId<0||target.clubId===c.clubId)throw Error("Bu oyuncudan teklif alınamıyor.");
 const club=c.clubs.find(item=>item.id===target.clubId);
 const roleDepth=c.players.filter(player=>player.clubId===target.clubId&&player.position===target.position).length;
 const fee=Math.round(Math.max(10000,target.value)*(roleDepth<4?1.16:.94)*(club&&club.budget<0?.95:1));
 return {...c,management:{...m,transferQuotes:{...m.transferQuotes,[id]:{fee,expires:(m.financeWeek??0)+2}}}};
}

export function assignScout(c:ManagedCareer,m:Management,id:number,weeks:number):ManagedCareer{
 const club=c.clubs.find(x=>x.id===c.clubId),player=c.players.find(p=>p.id===id);
 const level=m.staff?.scout??0;
 if(!club||!player||player.retired||!level||!Number.isInteger(weeks)||weeks<1||weeks>4)
   throw Error("Gözlem için çalışan bir gözlemci ve uygun oyuncu gerekli.");
 const current=m.scoutAssignments?.[id];
 if(current&&(m.financeWeek??0)<current.started+current.weeks)throw Error("Bu oyuncunun gözlem görevi sürüyor.");
 const targetClub=c.clubs.find(x=>x.id===player.clubId);
 const targetCountry=c.leagues?.find(x=>x.id===targetClub?.leagueId)?.countryId;
 const regional=!!targetCountry&&targetCountry===m.scoutRegion;
 const cost=weeks*(regional?3500:5000);
 if(club.budget-reserves(m,club.id)<cost)throw Error("Gözlem bütçesi yetersiz.");
 return {...c,clubs:c.clubs.map(x=>x.id===club.id?{...x,budget:x.budget-cost}:x),
   management:{...m,scoutAssignments:{...m.scoutAssignments,[id]:{started:m.financeWeek??0,weeks,quality:level+Number(regional)}},
    ledger:[{label:player.name+" gözlem gideri",amount:-cost},...m.ledger]}};
}

export function scoutReport(m:ClubOperations,p:Player){
 const assignment=m.scoutAssignments?.[p.id];
 if(!assignment)return undefined;
 const elapsed=Math.max(0,(m.financeWeek??0)-assignment.started);
 const ready=elapsed>=assignment.weeks;
 const confidence=ready?Math.min(96,30+assignment.weeks*10+assignment.quality*7):0;
 const margin=Math.ceil((100-confidence)/5);
 return {ready,remaining:Math.max(0,assignment.weeks-elapsed),confidence,
   low:Math.max(1,p.potential-margin),high:Math.min(99,p.potential+margin)};
}

export function reserves(m:ClubOperations,id:number){
 return (m.debts??[]).filter(d=>d.buyer===id).reduce((sum,d)=>sum+d.amount*d.remaining,0);
}

export function collectPayments(c:Career,m:ClubOperations){
 const financeWeek=(m.financeWeek??0)+1;
 const balance=new Map<number,number>();
 const ledger:{label:string;amount:number}[]=[];
 const debts:Payment[]=[];
 for(const debt of m.debts??[]){
   if(debt.nextWeek>financeWeek||c.season<(debt.seasonDue??0)){debts.push(debt);continue;}
   balance.set(debt.buyer,(balance.get(debt.buyer)??0)-debt.amount);
   balance.set(debt.seller,(balance.get(debt.seller)??0)+debt.amount);
   if(debt.buyer===c.clubId)ledger.push({label:debt.player+" bonservis taksiti",amount:-debt.amount});
   if(debt.seller===c.clubId)ledger.push({label:debt.player+" bonservis alacağı",amount:debt.amount});
   if(debt.remaining>1)debts.push({...debt,remaining:debt.remaining-1,nextWeek:financeWeek+4});
 }
 return {financeWeek,debts,balance,ledger};
}

export function clubAction(c:ManagedCareer,m:Management,kind:"basın"|"konuşma"|"görüşme"|"kombine"|"stadyum"|"tesis",choice=0,player?:number):ManagedCareer{
 const club=c.clubs.find(x=>x.id===c.clubId);
 if(!club)throw Error("Kulüp bulunamadı.");
 const week=m.financeWeek??0;
 if(kind==="basın"||kind==="konuşma"||kind==="görüşme"){
   if(m.meetingWeek===week)throw Error("Bu hafta bir görüşme yapıldı.");
   if(kind==="görüşme"&&!c.players.some(p=>p.id===player&&p.clubId===c.clubId))throw Error("Kadrodan futbolcu seçin.");
   const pressure=m.pressure??25;
   const delta=choice===1?(m.morale>=58?6:-4):3;
   const patch:Partial<Management>={meetingWeek:week,pressure:bound(pressure+(choice===1?9:-5)),
     morale:bound(m.morale+delta),fans:bound((m.fans??65)+(kind==="basın"?(choice===1?5:1):0)),
     playerMorale:kind==="görüşme"?{...m.playerMorale,[player!]:bound((m.playerMorale?.[player!]??m.morale)+delta*2)}:m.playerMorale,
     news:[`${kind==="basın"?"Basın toplantısı":kind==="konuşma"?"Soyunma odası":c.players.find(p=>p.id===player)?.name}: ${choice===1?"yüksek beklenti mesajı":"sakin ve destekleyici mesaj"}.`,...m.news].slice(0,100)};
   return {...c,management:{...m,...patch}};
 }
 if(kind==="kombine"){
   if(m.seasonTickets===c.season)throw Error("Kombine satışı bu sezon tamamlandı.");
   const revenue=Math.round((club.stadiumCapacity??15000)*(m.fans??65)/100*45);
   return {...c,clubs:c.clubs.map(x=>x.id===club.id?{...x,budget:x.budget+revenue}:x),
     management:{...m,seasonTickets:c.season,ledger:[{label:"Kombine geliri",amount:revenue},...m.ledger]}};
 }
 const field=kind==="stadyum"?"stadiumUpgrade":"trainingUpgrade";
 const level=m[field]??0,cost=(level+1)*(kind==="stadyum"?650000:280000);
 if(level>=4||club.budget-reserves(m,club.id)<cost)throw Error("Yatırım için kullanılabilir bütçe veya seviye yetersiz.");
 return {...c,clubs:c.clubs.map(x=>x.id===club.id?{...x,budget:x.budget-cost}:x),
  management:{...m,[field]:level+1,ledger:[{label:kind==="stadyum"?"Stadyum yatırımı":"Antrenman tesisi yatırımı",amount:-cost},...m.ledger]}};
}
