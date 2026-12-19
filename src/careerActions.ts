import {pressEffect,pressQuestions,skipEffect} from "./press";
import type {PressContext,PressQuestion} from "./press";
import {boardRequestKinds,evaluateBoardRequest,wageBill} from "./finance";
import type {BoardRequestKind} from "./finance";
import {seasonTicketSale} from "./fans";
import {closeSpell,emptyRecord,managerWage,openSpell} from "./managerCareer";
import {markRead,pendingItems} from "./inbox";
import type {InboxItem} from "./inbox";
import {squadStrength,standings} from "./engine";
import {performance} from "./liveMatch";
import {configure,ensureContracts,management,seasonObjective} from "./management";
import type {ManagedCareer,Management} from "./management";
import type {NewsItem} from "./world";

const clamp=(v:number)=>Math.max(0,Math.min(100,Math.round(v)));
const ownMatch=(c:ManagedCareer,week:number)=>c.fixtures[week]?.find(x=>x.home===c.clubId||x.away===c.clubId);

export type PressKind="once"|"sonra";
export function pressKey(c:ManagedCareer,kind:PressKind){return `${c.season}:${kind==="once"?c.week:c.week-1}:${kind}`;}

/** Basın toplantısı yapılabilir mi? Maç öncesi: bu haftanın maçı oynanmadıysa. Maç sonrası: son haftanın maçı oynandıysa. */
export function pressAvailable(c:ManagedCareer,kind:PressKind){
 const m=management(c);
 if(m.unemployed)return false;
 const week=kind==="once"?c.week:c.week-1;
 const match=ownMatch(c,week);
 if(!match||(kind==="once"?match.hg!==undefined:match.hg===undefined))return false;
 return !(m.pressDone??[]).includes(pressKey(c,kind));
}

export function pressContextFor(c:ManagedCareer,kind:PressKind):PressContext{
 const m=management(c);
 const week=kind==="once"?c.week:c.week-1;
 const match=ownMatch(c,week)!;
 const home=match.home===c.clubId, oppId=home?match.away:match.home;
 const own=c.clubs.find(x=>x.id===c.clubId), opp=c.clubs.find(x=>x.id===oppId);
 const squad=c.players.filter(p=>p.clubId===c.clubId&&!p.retired);
 const table=standings(c);
 const position=table.findIndex(r=>r.id===c.clubId)+1||table.length;
 const objective=m.objective?.season===c.season?m.objective:seasonObjective(c);
 let star:PressContext["star"],poor:PressContext["poor"],refereeIssue:string|undefined,result:number|undefined,score:string|undefined;
 if(kind==="sonra"&&match.hg!==undefined){
  result=home?match.hg-match.ag!:match.ag!-match.hg;
  score=home?`${match.hg}-${match.ag}`:`${match.ag}-${match.hg}`;
  const rep=match.report;
  const rated=squad.map(p=>({p,mins:rep?.minutes?.[p.id]??0})).filter(x=>x.mins>=45)
   .map(x=>({id:x.p.id,name:x.p.name,rating:performance(rep?.players[x.p.id],x.mins)})).sort((a,b)=>b.rating-a.rating);
  if(rated[0]?.rating>=7.4)star=rated[0];
  if(rated.at(-1)&&rated.at(-1)!.rating<=5.6)poor=rated.at(-1);
  const reds=squad.filter(p=>rep?.players[p.id]?.red).length;
  const vars=rep?.varReviews??0, pens=(rep?.penaltiesAwarded?.[0]??0)+(rep?.penaltiesAwarded?.[1]??0);
  refereeIssue=reds?"kırmızı kart kararı":vars?"VAR incelemesi":Math.abs(result)<=1&&pens?"penaltı kararı":undefined;
 }else{
  const recent=squad.map(p=>({p,form:p.formHistory?.slice(-3)??[]})).filter(x=>x.form.length>=2)
   .map(x=>({id:x.p.id,name:x.p.name,rating:x.form.reduce((s,v)=>s+v,0)/x.form.length})).sort((a,b)=>b.rating-a.rating);
  if(recent[0]?.rating>=7.3)star=recent[0];
 }
 const rumorText=(m.rumors??[]).find(r=>squad.some(p=>r.includes(p.name)));
 const rumorPlayer=rumorText?squad.find(p=>rumorText.includes(p.name)):undefined;
 const rumorClub=rumorText?c.clubs.find(x=>rumorText.startsWith(x.name)):undefined;
 const injured=squad.filter(p=>(m.injuries?.[p.id]??0)>0).sort((a,b)=>b.ability-a.ability).map(p=>p.name);
 let form=0;
 for(let w=Math.max(0,c.week-3);w<c.week;w++){const x=ownMatch(c,w);if(x?.hg!==undefined){const d=x.home===c.clubId?x.hg-x.ag!:x.ag!-x.hg;form+=Math.sign(d);}}
 return {kind,opponent:opp?.name??"Rakip",result,score,derby:!!own?.city&&own.city===opp?.city,refereeIssue,star,poor,
  rumor:rumorPlayer&&rumorClub?{id:rumorPlayer.id,name:rumorPlayer.name,club:rumorClub.name}:undefined,
  injured,objective:objective.label,position,target:objective.target,board:m.board??65,formation:m.formation,plan:m.plan,form,seed:c.season*53+week*7+(kind==="once"?1:2)};
}

export function pressQuestionsFor(c:ManagedCareer,kind:PressKind):PressQuestion[]{return pressQuestions(pressContextFor(c,kind));}

function applyEffects(m:Management,e:{morale:number;fans:number;board:number;reputation:number;pressure:number},players:Record<number,number>={}){
 const playerMorale={...m.playerMorale};
 for(const [id,d] of Object.entries(players))playerMorale[+id]=clamp((playerMorale[+id]??m.morale)+d);
 const board=clamp((m.board??65)+e.board);
 return {morale:clamp(m.morale+e.morale),fans:clamp((m.fans??65)+e.fans),board,boardState:{...m.boardState,exact:board},
  reputation:clamp((m.reputation??30)+e.reputation),pressure:clamp((m.pressure??25)+e.pressure),playerMorale};
}

const describe=(e:{morale:number;fans:number;board:number;reputation:number;pressure:number})=>
 ([["Takım morali",e.morale],["Taraftar",e.fans],["Yönetim",e.board],["İtibar",e.reputation],["Baskı",e.pressure]] as const)
 .filter(([,v])=>v).map(([k,v])=>`${k} ${v>0?"+":""}${v}`).join(", ")||"Belirgin etki yok";

export function holdPress(c:ManagedCareer,kind:PressKind,answers:Record<string,string>):ManagedCareer{
 if(!pressAvailable(c,kind))throw Error("Bu basın toplantısı şu an yapılamaz.");
 const m=management(c);
 const questions=pressQuestionsFor(c,kind);
 const effect=pressEffect(questions,answers);
 const key=pressKey(c,kind);
 const week=kind==="once"?c.week:c.week-1;
 const headline=`${kind==="once"?"Maç öncesi":"Maç sonrası"} basın toplantısı · ${effect.chosen.map(x=>x.tone).join(" / ")} · ${describe(effect)}`;
 const item:NewsItem={season:c.season,week,cat:"Basın",text:`${c.manager}: “${effect.chosen[0].answer}”`};
 return configure(c,{...applyEffects(m,effect,effect.players),pressDone:[key,...(m.pressDone??[])].slice(0,80),
  pressLog:[{season:c.season,week,kind,lines:effect.chosen.map(x=>`${x.question} → ${x.answer}`)},...(m.pressLog??[])].slice(0,40),
  news:[`Basın · ${headline}`,...m.news].slice(0,100),worldNews:[item,...(m.worldNews??[])].slice(0,250)});
}

export function skipPress(c:ManagedCareer,kind:PressKind):ManagedCareer{
 if(!pressAvailable(c,kind))throw Error("Bu basın toplantısı şu an yapılamaz.");
 const m=management(c);
 return configure(c,{...applyEffects(m,skipEffect),pressDone:[pressKey(c,kind),...(m.pressDone??[])].slice(0,80),
  news:[`Basın · Basın toplantısına yardımcı antrenör katıldı. ${describe(skipEffect)}.`,...m.news].slice(0,100)});
}

/** Yönetim talebi: her tür sezonda bir kez. */
export function requestFromBoard(c:ManagedCareer,kind:BoardRequestKind):ManagedCareer{
 const m=management(c);
 if(m.unemployed)throw Error("Bir kulüpte görevli değilsiniz.");
 if(m.boardRequests?.[kind]===c.season)throw Error("Bu talep bu sezon zaten yapıldı.");
 if((kind==="tesis"||kind==="stadyum")&&(m.boardProjects??[]).some(p=>p.kind===kind))throw Error("Bu alanda süren bir proje var.");
 const club=c.clubs.find(x=>x.id===c.clubId)!;
 const recentNet=m.ledger.filter(l=>l.season===c.season&&(l.week??0)>=c.week-4).reduce((s,l)=>s+l.amount,0);
 const r=evaluateBoardRequest(kind,{board:m.board??65,balance:club.budget,transferBudget:m.transferBudget??0,wageBudget:m.wageBudget??wageBill(c,m),
  wages:wageBill(c,m),recentNet,stadiumLevel:m.stadiumUpgrade??0,trainingLevel:m.trainingUpgrade??0,capacity:club.stadiumCapacity??15000});
 const boardRequests={...m.boardRequests,[kind]:c.season};
 const text=`Yönetim kurulu · ${boardRequestKinds[kind]} talebi ${r.ok?"kabul edildi":"reddedildi"}. ${r.reason}`;
 if(!r.ok){const board=clamp((m.board??65)-2);return configure(c,{boardRequests,board,boardState:{...m.boardState,exact:board},news:[text,...m.news].slice(0,100)});}
 if(kind==="transfer")return configure(c,{boardRequests,transferBudget:(m.transferBudget??0)+r.amount!,news:[text,...m.news].slice(0,100)});
 if(kind==="maas")return configure(c,{boardRequests,wageBudget:(m.wageBudget??wageBill(c,m))+r.amount!,news:[text,...m.news].slice(0,100)});
 const cost=r.cost!;
 const next={...c,clubs:c.clubs.map(x=>x.id===club.id?{...x,budget:x.budget-cost}:x)};
 return configure(next,{boardRequests,boardProjects:[...(m.boardProjects??[]),{kind:kind as "tesis"|"stadyum",done:(m.financeWeek??0)+r.weeks!,cost}],
  ledger:[{label:kind==="tesis"?"Antrenman tesisi projesi (yönetim onaylı)":"Stadyum genişletme projesi (yönetim onaylı)",amount:-cost,cat:kind==="tesis"?"tesis":"stadyum"},...m.ledger],
  news:[text,...m.news].slice(0,100)});
}

/** Kombine satışı: sezon başına bir kez, sezonun ilk yarısında. Geç satışta fiyat kalan iç saha maçlarına göre düşer. */
export function sellSeasonTickets(c:ManagedCareer):ManagedCareer{
 const m=management(c);
 if(m.fanState?.seasonTicketSeason===c.season||m.seasonTickets===c.season)throw Error("Kombine satışı bu sezon tamamlandı.");
 const total=c.fixtures.length, left=Math.max(0,total-c.week);
 if(c.week>total/2)throw Error("Kombine satış dönemi sezonun ilk yarısında sona erer.");
 const club=c.clubs.find(x=>x.id===c.clubId)!;
 const capacity=(club.stadiumCapacity??15000)+(m.stadiumUpgrade??0)*2200;
 const sale=seasonTicketSale(capacity,m.fans??65,m.reputation??30,club.strength);
 const revenue=Math.round(sale.revenue*left/Math.max(1,total));
 const next={...c,clubs:c.clubs.map(x=>x.id===club.id?{...x,budget:x.budget+revenue}:x)};
 return configure(next,{seasonTickets:c.season,fanState:{...m.fanState,seasonTickets:sale.sold,seasonTicketSeason:c.season},
  ledger:[{label:`Kombine satışı (${sale.sold.toLocaleString("tr-TR")} adet)`,amount:revenue,cat:"kombine"},...m.ledger],
  news:[`Finans · ${sale.sold.toLocaleString("tr-TR")} kombine satıldı (${revenue.toLocaleString("tr-TR")} €). Kombine sahipleri iç saha maçlarında bilet ödemez.`,...m.news].slice(0,100)});
}

/** Kulüp değiştirme (iş teklifi kabulü): dünya, sezon geçmişi ve oyuncu gelişimleri korunur. */
export function moveToClub(c:ManagedCareer,clubId:number,reason:string,wage?:number,until?:number):ManagedCareer{
 const m=management(c);
 const target=c.clubs.find(x=>x.id===clubId);
 if(!target)throw Error("Kulüp bulunamadı.");
 let record=m.career??emptyRecord(c);
 if(record.history.at(-1)?.to===undefined)record=closeSpell(record,c.season,reason);
 record=openSpell(record,c,clubId);
 const hired={...c,clubId,management:undefined};
 const defaults=management(hired);
 return ensureContracts(configure(hired,{...defaults,reputation:m.reputation,contracts:m.contracts,loans:m.loans,
  transferHistory:m.transferHistory,financeWeek:m.financeWeek,debts:m.debts,releaseClauses:m.releaseClauses,goalBonuses:m.goalBonuses,
  scoutShortlist:m.scoutShortlist,scoutAssignments:m.scoutAssignments,scoutRegion:m.scoutRegion,knowledge:m.knowledge,
  career:record,managerEarnings:m.managerEarnings,nationalTeam:m.nationalTeam,inbox:m.inbox,worldNews:m.worldNews,world:m.world,pressLog:m.pressLog,
  financeBook:{},reviews:m.reviews,
  managerContract:{wage:wage??managerWage(target.strength,m.reputation??30),until:until??c.season+2},
  news:[`${target.name} iş teklifini kabul ettiniz.`,...m.news].slice(0,100)}));
}

/** Yanıtlanan teklifin gelen kutusu mesajı okunmuş ve karar gerektirmeyen hale gelir. */
function settleInbox(m:Management,text:string){return (m.inbox??[]).map(i=>i.text.includes(text)?{...i,read:true,priority:1 as const}:i);}

export function acceptOffer(c:ManagedCareer,id:string):ManagedCareer{
 const m0=management(c);
 const offer=(m0.careerOffers??[]).find(o=>o.id===id);
 if(!offer)throw Error("Teklif bulunamadı veya süresi doldu.");
 c=configure(c,{inbox:settleInbox(m0,offer.text)});
 const m=management(c);
 const rest=(m.careerOffers??[]).filter(o=>o.id!==id);
 if(offer.kind==="kulüp"){
  const left=c.clubs.find(x=>x.id===c.clubId)?.name??"kulüp";
  const moved=moveToClub(configure(c,{careerOffers:[]}),offer.clubId!,"Başka kulübe geçti",offer.wage,offer.until);
  const mm=management(moved);
  return configure(moved,{careerOffers:rest.filter(o=>o.kind==="milli"),news:[`Teknik direktör · ${left} görevinden ayrılıp ${c.clubs.find(x=>x.id===offer.clubId)?.name} ile anlaştınız.`,...mm.news].slice(0,100)});
 }
 if(offer.kind==="sözleşme")return configure(c,{careerOffers:rest,managerContract:{wage:offer.wage,until:offer.until!},
  news:[`Sözleşme · Yeni sözleşme imzalandı: haftalık ${offer.wage.toLocaleString("tr-TR")} €, ${offer.until} sezonu sonuna kadar.`,...m.news].slice(0,100)});
 const board=clamp((m.board??65)-3);
 return configure(c,{careerOffers:rest,nationalTeam:{country:offer.country!,since:c.season},reputation:clamp((m.reputation??30)+4),board,boardState:{...m.boardState,exact:board},
  news:[`Milli takım · ${offer.country} milli takımı teknik direktörlüğünü kabul ettiniz. Yönetim çift görevden pek memnun değil.`,...m.news].slice(0,100)});
}

export function declineOffer(c:ManagedCareer,id:string):ManagedCareer{
 const m0=management(c);
 const offer=(m0.careerOffers??[]).find(o=>o.id===id);
 if(!offer)throw Error("Teklif bulunamadı.");
 c=configure(c,{inbox:settleInbox(m0,offer.text)});
 const m=management(c);
 const loyal=offer.kind==="kulüp";
 const board=clamp((m.board??65)+(loyal?2:0));
 return configure(c,{careerOffers:(m.careerOffers??[]).filter(o=>o.id!==id),board,boardState:{...m.boardState,exact:board},fans:clamp((m.fans??65)+(loyal?2:0)),
  news:[`Teklif reddedildi · ${offer.text}${loyal?" Yönetim ve taraftar bağlılığınızı takdir etti.":""}`,...m.news].slice(0,100)});
}

export function leaveNationalTeam(c:ManagedCareer):ManagedCareer{
 const m=management(c);
 if(!m.nationalTeam)throw Error("Milli takım görevi yok.");
 return configure(c,{nationalTeam:undefined,news:[`Milli takım · ${m.nationalTeam.country} milli takımı görevinden ayrıldınız.`,...m.news].slice(0,100)});
}

export function updateInbox(c:ManagedCareer,ids:string[],patch:Partial<InboxItem>):ManagedCareer{
 const m=management(c);
 const pending=pendingItems(m.inbox,m.news,c.season,c.week);
 return configure(c,{inbox:markRead(m.inbox??[],pending,ids,patch)});
}

/** Yönetimin haftalık değerlendirmesi için ekranda gösterilen göstergeler. */
export function boardOverview(c:ManagedCareer){
 const m=management(c);
 const table=standings(c);
 const position=table.findIndex(r=>r.id===c.clubId)+1||table.length;
 const objective=m.objective?.season===c.season?m.objective:seasonObjective(c);
 const strength=squadStrength(c,c.clubId);
 return {position,objective,strength,board:m.board??65,fans:m.fans??65,reputation:m.reputation??30};
}
