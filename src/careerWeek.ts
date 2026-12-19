/**
 * Aşama 5 haftalık kariyer işlemleri: finans (forma, gider, defter, bütçe), taraftar, yönetim,
 * teknik direktör kaydı ve teklifleri, dinamik dünya, haber akışı ve gelen kutusu.
 * management.advance tarafından haftanın sonunda çağrılır.
 */
import {bookLedger,seasonBudgets,shirtSales,upkeep,wageBill} from "./finance";
import type {LedgerLine} from "./finance";
import {fanWeek} from "./fans";
import {boardWeek} from "./board";
import {backfill,closeSpell,clubOfferCandidate,managerWage,recordWeek} from "./managerCareer";
import {resultNews,worldWeek} from "./world";
import type {NewsItem} from "./world";
import {syncInbox} from "./inbox";
import {squadStrength,standings} from "./engine";
import type {Career,Match} from "./engine";
import {management as managementOf} from "./management";
import type {ManagedCareer,Management} from "./management";

export interface WeekContext {
 match?:Match;
 result:number;
 attendance?:number;
 occupancy?:number;
 played:(id:number)=>number;
 window:boolean;
 rng:()=>number;
 offers:(c:Career)=>number[];
 objectiveTarget:number;
}

const clamp=(v:number)=>Math.max(0,Math.min(100,Math.round(v)));

export function careerWeek(prev:ManagedCareer,next:ManagedCareer,ctx:WeekContext):ManagedCareer{
 const m0=managementOf(prev), m=next.management!;
 const season=prev.season, week=prev.week, fw=m.financeWeek??(m0.financeWeek??0)+1;
 const club=next.clubs.find(x=>x.id=== next.clubId)!;
 const news:string[]=[];
 const worldNews:NewsItem[]=[];
 const ledger:LedgerLine[]=[];
 let clubs=next.clubs, players=next.players;
 const capacity=(club.stadiumCapacity??15000)+(m.stadiumUpgrade??0)*2200;

 // --- Sezonluk yönetim bütçeleri ve ikincil hedefler ---
 let {transferBudget,wageBudget,budgetSeason}=m;
 let boardState=m.boardState??{};
 if(budgetSeason!==season){
  const b=seasonBudgets(club.budget,wageBill(next,m),m0.board??65);
  transferBudget=b.transferBudget;wageBudget=Math.max(b.wageBudget,wageBill(next,m));budgetSeason=season;
  const youthPlayers=players.filter(p=>p.clubId===next.clubId&&p.age>0&&p.age<=21).length;
  boardState={...boardState,goals:{season,finance:club.budget>0,youth:youthPlayers>=3},youthMinutes:0,youthSeason:season};
  news.push(`Yönetim · ${season}/${season+1} bütçesi: transfer ${transferBudget.toLocaleString("tr-TR")} €, haftalık maaş ${wageBudget.toLocaleString("tr-TR")} €.`+
   `${boardState.goals?.finance?" Ek hedef: sezonu kârla kapatmak.":""}${boardState.goals?.youth?" Ek hedef: 21 yaş altı oyunculara en az 1000 dakika.":""}`);
 }
 if(boardState.youthSeason===season){
  const mins=players.filter(p=>p.clubId===next.clubId&&p.age>0&&p.age<=21).reduce((s,p)=>s+ctx.played(p.id),0);
  boardState={...boardState,youthMinutes:(boardState.youthMinutes??0)+mins};
 }

 // --- Teknik direktör sözleşmesi ve maaşı ---
 const contract=m.managerContract??{wage:managerWage(club.strength,m0.reputation??30),until:season+2};
 const nationalWage=m.nationalTeam?Math.round(2500+(m.reputation??30)*60):0;
 const managerEarnings=(m.managerEarnings??0)+contract.wage+nationalWage;

 // --- Taraftar ---
 const ownSignings=(m.transferHistory??[]).filter(t=>t.season===season&&t.week===week);
 const squadNow=players.filter(p=>p.clubId===next.clubId&&!p.retired);
 const topThree=squadNow.map(p=>p.ability).sort((a,b)=>b-a)[2]??0;
 const star=ownSignings.filter(t=>t.to===next.clubId).map(t=>players.find(p=>p.id===t.playerId)).find(p=>p&&p.ability>=topThree);
 const soldStar=ownSignings.filter(t=>t.from===next.clubId&&t.fee>0).map(t=>prev.players.find(p=>p.id===t.playerId))
  .find(p=>p&&p.ability>=(prev.players.filter(x=>x.clubId===prev.clubId).map(x=>x.ability).sort((a,b)=>b-a)[2]??99));
 const own=squadStrength(prev,prev.clubId);
 const oppId=ctx.match?(ctx.match.home===prev.clubId?ctx.match.away:ctx.match.home):undefined;
 const opponentRatio=oppId!==undefined?squadStrength(prev,oppId)/Math.max(1,own):1;
 const derby=oppId!==undefined&&!!club.city&&club.city===next.clubs.find(x=>x.id===oppId)?.city;
 const nextMatch=next.fixtures[next.week]?.find(x=>x.home===next.clubId||x.away===next.clubId);
 const nextOpp=nextMatch?next.clubs.find(x=>x.id===(nextMatch.home===next.clubId?nextMatch.away:nextMatch.home)):undefined;
 const table=standings(next);
 const position=table.findIndex(r=>r.id===next.clubId)+1||table.length;
 const fan=fanWeek(m.fanState??{},{fans:m0.fans??65,result:ctx.match?ctx.result:null,goalDiff:ctx.result,derby,nextDerby:!!club.city&&club.city===nextOpp?.city,
  opponentRatio,home:ctx.match?.home===prev.clubId,occupancy:ctx.occupancy,attendance:ctx.attendance,starSigning:star?.name,starSold:soldStar?.name,
  position,target:ctx.objectiveTarget,week:fw});
 news.push(...fan.news);
 for(const t of fan.news)worldNews.push({season,week,cat:"Taraftar",text:t.replace(/^Taraftar · /,"")});

 // --- Ek gelir ve giderler: forma, stadyum, tesis, teknik direktör maaşı ---
 const starPower=Math.min(100,Math.max(0,(squadNow.map(p=>p.ability).sort((a,b)=>b-a).slice(0,3).reduce((s,v)=>s+v,0)/3-50)*2.5));
 const shirts=shirtSales(fan.fans,m.reputation??30,capacity,fan.state.hype??0,starPower);
 const costs=upkeep(capacity,m.stadiumUpgrade??0,m.facilities??1,m.trainingUpgrade??0);
 ledger.push({label:"Forma ve ürün satışları",amount:shirts,cat:"forma"},
  {label:"Stadyum giderleri (bakım, güvenlik, enerji)",amount:-costs.stadium,cat:"stadyum"},
  {label:"Tesis giderleri",amount:-costs.facility,cat:"tesis"},
  {label:"Teknik direktör maaşı",amount:-contract.wage,cat:"ekip"});
 const extra=shirts-costs.stadium-costs.facility-contract.wage;
 clubs=clubs.map(x=>x.id===next.clubId?{...x,budget:x.budget+extra}:x);
 const fanState={...fan.state,shirtWeek:shirts,shirtSeason:(fan.state.shirtSeasonId===season?fan.state.shirtSeason??0:0)+shirts,shirtSeasonId:season};

 // --- Yönetim güveni ---
 const before=new Set(m0.ledger);
 const weeklyNet=[...m.ledger.filter(l=>!before.has(l)),...ledger].reduce((s,l)=>s+l.amount,0);
 const bw=boardWeek(boardState,{board:m0.board??65,result:ctx.match?ctx.result:null,opponentRatio,position,target:ctx.objectiveTarget,week:fw,
  seasonWeek:week,season,balance:clubs.find(x=>x.id===next.clubId)!.budget,weeklyNet,fans:fan.fans,pressure:m.pressure??25});
 boardState=bw.state;
 news.push(...bw.news);
 let unemployed=m0.unemployed, jobOffers=m0.jobOffers;
 let record0=recordWeek(m.career??backfill(prev,m.formation),{...next,week},m.formation);
 // advance()'in eski eşiği yerine yönetim kararı geçerlidir.
 if(!m0.unemployed){
  unemployed=false;jobOffers=m0.jobOffers;
  if(bw.sacked&&next.clubs.length>1){
   const list=ctx.offers({...next,clubs,players});
   if(list.length){unemployed=true;jobOffers=list;
    news.unshift("Yönetim teknik direktörün görevine son verdi. Gelen kutusunda iş teklifleri bulunuyor.");
    record0=closeSpell(record0,season,"Görevden alındı");
    worldNews.push({season,week,cat:"Teknik direktör",text:`${club.name}, teknik direktör ${prev.manager} ile yollarını ayırdı.`});}
  }
 }
 const cleanNews=m.news.filter(t=>t!=="Yönetim teknik direktörün görevine son verdi. Gelen kutusunda iş teklifleri bulunuyor."||!!unemployed&&!m0.unemployed);

 // --- Teknik direktör kariyer kaydı ---
 const record=record0;

 // --- Teklifler (çalışırken başka kulüp) ---
 let offers=(m.careerOffers??[]).filter(o=>o.expires>fw);
 for(const o of m.careerOffers??[])if(o.expires<=fw&&o.kind!=="sözleşme")news.push(`Teklif süresi doldu · ${o.text}`);
 if(!unemployed&&week>=8&&(position<=ctx.objectiveTarget||(m.reputation??30)>=60)){
  const offer=clubOfferCandidate({...next,clubs,players},m.reputation??30,fw,ctx.rng,offers);
  if(offer){offers=[offer,...offers];news.unshift(`İş teklifi · ${offer.text} (3 hafta içinde yanıt verin)`);}
 }

 // --- Yönetim onaylı projeler ---
 let {stadiumUpgrade,trainingUpgrade}=m;
 const projects=(m.boardProjects??[]).filter(p=>{
  if(p.done>fw)return true;
  if(p.kind==="stadyum"){stadiumUpgrade=(stadiumUpgrade??0)+1;news.push("Yönetim · Stadyum genişletmesi tamamlandı (+2.200 kapasite).");}
  else{trainingUpgrade=(trainingUpgrade??0)+1;news.push("Yönetim · Antrenman tesisi projesi tamamlandı.");}
  return false;
 });

 // --- Dinamik dünya ---
 const world=worldWeek({...next,clubs,players},m.world??{},week,ctx.window,ctx.rng);
 clubs=world.clubs;players=world.players;
 worldNews.push(...world.news);
 let transferHistory=m.transferHistory;
 for(const t of world.transfers)transferHistory=[{season,week,playerId:t.playerId,player:t.player,from:t.from,to:t.to,fee:t.fee,kind:"Rakip kulüp satışı (mali sıkıntı)"},...(transferHistory??[])].slice(0,500);
 const name=(id:number)=>next.clubs.find(x=>x.id===id)?.name??"Serbest";
 if(ctx.match&&ctx.match.hg!==undefined){
  const home=ctx.match.home===prev.clubId;
  worldNews.push({season,week,cat:"Maç",text:`${name(ctx.match.home)} ${ctx.match.hg}-${ctx.match.ag} ${name(ctx.match.away)}${derby?" (derbi)":""}${home?"":" · deplasman"}`});
 }
 worldNews.push(...resultNews(next,week));
 for(const t of (m.transferHistory??[]).filter(t=>t.season===season&&t.week===week))
  worldNews.push({season,week,cat:"Transfer",text:`${t.player}: ${name(t.from)} → ${name(t.to)}${t.fee?` (${Math.round(t.fee/1000).toLocaleString("tr-TR")} bin €)`:""}`});
 for(const [id,w] of Object.entries(m.injuries??{}))if(w>0&&!(m0.injuries?.[+id]))
  worldNews.push({season,week,cat:"Sakatlık",text:`${players.find(p=>p.id===+id)?.name??"Oyuncu"} sakatlandı: ${m.injuryInfo?.[+id]?.type??"sakatlık"}, ${w} hafta.`});
 news.push(...world.news.filter(n=>n.cat==="Teknik direktör").map(n=>`Rakip kulüp · ${n.text}`));

 // --- Finans defteri ve gelen kutusu ---
 // Aşama 5 öncesi kayıt: yalnızca önceki haftalardan kalan satırlar "önceki kayıt" olarak işaretlenir.
 const old=new Set(m0.financeBook?[]:m0.ledger);
 const allLedger=[...ledger,...m.ledger].map(l=>old.has(l)&&l.season===undefined?{...l,legacy:true}:l);
 const booked=bookLedger(allLedger,m.financeBook,season,week,prev.fixtures.length,false);
 const mergedNews=[...news,...cleanNews].slice(0,100);
 const baseInbox=m0.inbox??syncInbox(undefined,m0.news,season,week,fw,true);
 const fresh=mergedNews.filter(t=>!m0.news.includes(t));
 const inbox=syncInbox(baseInbox,fresh,season,week,fw,false);

 const managementNext:Management={...m,news:mergedNews,ledger:booked.ledger.slice(0,200),financeBook:booked.book,fans:fan.fans,fanState,
  board:bw.board,boardState,unemployed,jobOffers,career:record,careerOffers:offers,managerContract:contract,managerEarnings,
  transferBudget,wageBudget,budgetSeason,boardProjects:projects,stadiumUpgrade,trainingUpgrade,world:world.state,transferHistory,
  worldNews:[...worldNews,...(m.worldNews??[])].slice(0,250),inbox};
 return {...next,clubs,players,management:managementNext};
}

export {clamp as clampPercent};
