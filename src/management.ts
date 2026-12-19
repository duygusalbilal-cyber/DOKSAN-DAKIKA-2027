import {trainingLoad} from "./development";
import type {DevelopmentOptions} from "./development";
import {collectPayments,reserves,transferInterest,transferTerms} from "./clubOperations";
import type {ClubOperations,ContractTerms} from "./clubOperations";
import type {TacticalPlan} from "./matchTactics";
import {attributesFor,marketValue,rating,roleFit,weeklyWage} from "./playerRatings";
import {matchVenue} from "./stadium";
import {startLive,tick,summary,matchOver,performance} from './liveMatch';

import type {MatchSummary} from './liveMatch';
import {extendCompetitions,recentForm,squadStrength,standings} from './engine';
import {uniqueName} from "./names";
import {naturalPosition,positionFit,slotPosition,registerFormationSlots} from "./positions";
import {injuryRisk,recoverWeek} from "./fitness";
import {createInjury,earlyReturnAllowed,healWeek,reinjuryChance} from "./health";
import {familiarityKey,trainWeek,weekSchedule} from "./training";
import {cohesionWeek,relationsWeek} from "./relations";
import {scoutWeek} from "./scouting";
import {intakeQuality,loanDevelopment,youthWeek} from "./youth";
import {sellOnDue} from "./negotiation";
import type {InjuryInfo} from "./health";
import {matchDate} from "./calendar";
import type {Career,Match} from './engine';
import type {BoardProject,BoardRequestKind,FinanceBook,LedgerLine} from "./finance";
import type {FanState} from "./fans";
import type {BoardState} from "./board";
import type {CareerOffer,ManagerContract,ManagerRecord} from "./managerCareer";
import type {NewsItem,WorldState} from "./world";
import type {InboxItem} from "./inbox";
import {careerWeek} from "./careerWeek";
import {moveToClub} from "./careerActions";
import {closeSpell,managerWage,nationalOffer,recordTrophies} from "./managerCareer";
import {secondaryReview} from "./board";
import {seasonReport} from "./finance";
import {gateAfterSeasonTickets} from "./fans";
import {wageBill} from "./finance";

export interface Management extends TacticalPlan,ClubOperations,DevelopmentOptions { lineup:number[]; formation:string; tempo:number; press:number; training:string; fitness:Record<number,number>; assistant?:Partial<import('./assistant').AssistantSettings>; pinned?:number[]; customFormations?:CustomFormation[]; sellOn?:Record<number,{club:number;pct:number}>; bonuses?:Record<number,{appearance:number;success:number}>; knowledge?:Record<number,number>; scoutTasks?:import('./scouting').ScoutTask[]; schedule?:import('./training').Session[]; programs?:Record<number,import('./training').Program>; trainingReport?:{week:number;lines:string[]}; cohesion?:number; familiarity?:{key:string;value:number}; matchPrep?:number; setPieceTraining?:number; relationship?:Record<number,number>; recentMinutes?:Record<number,number[]>; promises?:import('./relations').Promise[]; requests?:import('./relations').Request[]; requestCooldown?:Record<number,number>; talkWeek?:Record<number,number>; youthCoach?:number; mentors?:Record<number,number>; youthLoans?:Record<number,{club:number;until:number}>; youthPlans?:Record<number,string>; youthResults?:string[]; injuryInfo?:Record<number,import('./health').InjuryInfo>; injuryCount?:Record<number,number>; earlyReturn?:number[]; savedTactics?:SavedTactic[]; setPieces?:import('./setPieces').SetPieceOrders; var?:boolean; fatigue?:Record<number,number>; sharpness?:Record<number,number>; morale:number; news:string[]; ledger:LedgerLine[]; contracts?:Record<number,{wage:number;until:number}>; injuries?:Record<number,number>; sponsor?:number; board?:number; fans?:number; reputation?:number; unemployed?:boolean; jobOffers?:number[]; facilities?:number; staff?:Partial<Record<StaffRole,number>>; academy?:Career['players']; intakeSeason?:number; listed?:number[]; loans?:Record<number,{from:number;until:number;option:number;obligation?:number}>; transferHistory?:{playerId?:number;player:string;from:number;to:number;fee:number;season:number;week:number;kind:string}[]; bench?:number[]; captain?:number; penalty?:number; freeKick?:number; corner?:number; attitude?:string; passing?:string; roles?:Record<number,string>; suspensions?:Record<number,number>; objective?:SeasonObjective; reviews?:SeasonReview[]; rotation?:Rotation  // Aşama 5
 financeBook?:FinanceBook; transferBudget?:number; wageBudget?:number; budgetSeason?:number; boardRequests?:Partial<Record<BoardRequestKind,number>>; boardProjects?:BoardProject[];
 fanState?:FanState; boardState?:BoardState; career?:ManagerRecord; careerOffers?:CareerOffer[]; managerContract?:ManagerContract; managerEarnings?:number;
 nationalTeam?:{country:string;since:number}; world?:WorldState; worldNews?:NewsItem[]; inbox?:InboxItem[]; pressDone?:string[]; pressLog?:{season:number;week:number;kind:string;lines:string[]}[];
}

export interface SeasonObjective {season:number;target:number;label:string;teams:number}
export interface SeasonReview {season:number;position:number;target:number;label:string;verdict:string;board:number}

export const staffRoles={trainer:"Yardımcı antrenör",physio:"Fizyoterapist",scout:"Gözlemci"} as const;
export type StaffRole=keyof typeof staffRoles;

export function hireStaff(c:ManagedCareer,role:StaffRole){
 const m=management(c),level=(m.staff?.[role]??0)+1;
 const club=c.clubs.find(x=>x.id===c.clubId);
 const fee=level*60000;
 if(!club||level>3||club.budget<fee)throw Error("Teknik ekip yatırımı yapılamıyor.");
 return configure({...c,clubs:c.clubs.map(x=>x.id===club.id?{...x,budget:x.budget-fee}:x)},{
  staff:{...m.staff,[role]:level},ledger:[{label:`${staffRoles[role]} işe alım gideri`,amount:-fee},...m.ledger]
 });
}

export type ManagedCareer=Career & {management?:Management};

export function management(c:ManagedCareer):Management {
 registerCustomFormations((c as {management?:Management}).management?.customFormations);
 if(c.management)return c.management;
 const defaults:Management={lineup:[],formation:"4-4-2",tempo:50,press:50,training:"Dengeli",fitness:{},morale:70,news:[],ledger:[]};
 return {...defaults,lineup:selectLineup(c,defaults)};
}
export function configure(c:ManagedCareer,patch:Partial<Management>):ManagedCareer{return {...c,management:{...management(c),...patch}};}

export const formations:Record<string,number[]>={"4-4-2":[4,4,2],"4-3-3":[4,3,3],"4-2-3-1":[4,2,3,1],"3-5-2":[3,5,2],"3-4-3":[3,4,3],"5-3-2":[5,3,2],"4-1-4-1":[4,1,4,1],
 "4-2-2-2":[4,2,2,2],"4-3-1-2":[4,3,1,2],"3-4-2-1":[3,4,2,1],"5-4-1":[5,4,1],"4-5-1":[4,5,1]};
/** Diziliş adındaki sayılardan satırlar (ör. "4-1-2-1-2"); 10 saha oyuncusu ve 2–5 satır şartı. */
export function parseFormation(name:string):number[]|undefined{
 const rows=name.replace(/^.*?(\d(?:-\d){1,4}).*$/,"$1").split("-").map(Number);
 return rows.length>=2&&rows.length<=5&&rows.every(n=>Number.isInteger(n)&&n>=1&&n<=6)&&rows.reduce((a,b)=>a+b,0)===10?rows:undefined;
}
/** Dizilişin satırları: hazır dizilişler, kayıtlı özel dizilişler veya addan çözülen satırlar. */
export function formationRows(name:string):number[]{return formations[name]??parseFormation(name)??formations["4-4-2"];}
export interface CustomFormation {name:string;rows:number[];slots?:import("./positions").DetailedPosition[]}
/** Kayıtlı özel dizilişleri motor ve arayüz için etkinleştirir (aynı ad tekrar kaydedilirse güncellenir). */
export function registerCustomFormations(list:CustomFormation[]|undefined){
 for(const f of list??[]){formations[f.name]=f.rows;if(f.slots)registerFormationSlots(f.name,f.slots);}
}
export interface SavedTactic extends TacticalPlan {name:string;formation:string;tempo:number;press:number;attitude?:string;passing?:string;roles?:Record<number,string>}
/** Taktiği isimle kaydeder (aynı ad varsa üzerine yazılır). */
export function saveTactic(m:Management,name:string):Management{
 const {formation,tempo,press,attitude,passing,plan,width,line,push,timeWasting,marking,duties,onWin,onLose,roles}=m;
 const entry:SavedTactic={name:name.trim().slice(0,40),formation,tempo,press,attitude,passing,plan,width,line,push,timeWasting,marking,duties,onWin,onLose,roles};
 return {...m,savedTactics:[...(m.savedTactics??[]).filter(t=>t.name!==entry.name),entry]};
}
/** Kayıtlı taktiği uygular; ilk 11 korunur, yalnızca diziliş/talimat/roller değişir. */
export function loadTactic(m:Management,name:string):Partial<Management>{
 const t=m.savedTactics?.find(x=>x.name===name);
 if(!t)return {};
 const {name:_name,...rest}=t;
 return rest;
}

/** Oyuncunun belirli dizilişteki yuvaya uyumu (ayrıntılı mevkiye göre). */
export function slotFit(p:Career["players"][number],formation:string,slot:number){
 return positionFit(p,slotPosition(formation,slot,formationRows(formation)));
}
/** Verilen kadrodan dizilişe en uygun ilk 11 (önce doğal mevki, sonra aynı grup, sonra en iyi uyum). */
export function bestEleven<T extends Career["players"][number]>(roster:T[],formation:string,score:(p:T,slot:number)=>number=(p,slot)=>p.ability*slotFit(p,formation,slot)):number[]{
 const used=new Set<number>(), lineup=Array<number>(11).fill(-1);
 for(const pass of [0,1,2]){
   for(let index=0;index<11;index++){
     if(lineup[index]>=0)continue;
     const detail=slotPosition(formation,index,formationRows(formation)), group=positionForSlot(formation,index);
     let best:T|undefined,bestScore=-Infinity;
     for(const p of roster){
       if(used.has(p.id)||(index===0)!==(p.position==="KL"))continue;
       if(pass===0&&naturalPosition(p)!==detail)continue;
       if(pass===1&&p.position!==group)continue;
       const value=score(p,index);
       if(value>bestScore||(value===bestScore&&best&&p.id<best.id)){best=p;bestScore=value;}
     }
     // Doğal mevki geçişinde yalnızca belirgin biçimde güçlü olmayan bir grup alternatifi varsa doğal oyuncu alınır.
     if(best&&pass===0){
       const alternative=roster.filter(p=>!used.has(p.id)&&p!==best&&p.position===group&&(index===0)===(p.position==="KL"))
         .reduce((top,p)=>Math.max(top,score(p,index)),-Infinity);
       if(alternative>bestScore*1.08)continue;
     }
     if(best){lineup[index]=best.id;used.add(best.id);}
   }
 }
 return lineup;
}
export function positionForSlot(formation:string,slot:number){
 const rows=formationRows(formation);
 return slot===0?"KL":slot<=rows[0]?"DF":slot>10-rows[rows.length-1]?"FV":"OS";
}
export function unavailable(m:Management,id:number){
 // Son haftasındaki sakat oyuncu "erken dönüş" işaretlendiyse oynayabilir (nüksetme riskiyle).
 return ((m.injuries?.[id]??0)>0&&!earlyReturnAllowed(m,id))||(m.suspensions?.[id]??0)>0;
}

export function selectLineup(c:Career,m:Management){
 const roster=c.players.filter(p=>p.clubId===c.clubId&&!unavailable(m,p.id));
 const form=new Map(roster.map(p=>[p.id,recentForm(c,p.id)??6]));
 // Mevki uyumu, güç, kondisyon, son form ve moral birlikte değerlendirilir.
 return bestEleven(roster,m.formation,(p,slot)=>
   p.ability*slotFit(p,m.formation,slot)*(.64+.36*(m.fitness[p.id]??100)/100)+((form.get(p.id)??6)-6)*3+((m.playerMorale?.[p.id]??m.morale)-65)/12);
}

export type Rotation="Yok"|"Az"|"Dengeli"|"Tam"|"Genç"|"Önemli"|"EnIyi";
export const rotations:Record<Rotation,{label:string;hint:string;tired:number;keeper:number;fresh:number;gap:number}>={
 Yok:{label:"Rotasyon yok",hint:"İlk 11 kondisyona bakılmadan korunur (sakat/cezalı oyuncular yine çıkarılır).",tired:0,keeper:0,fresh:100,gap:0},
 Az:{label:"Az rotasyon",hint:"Kondisyonu %70'in altına düşen oyuncular dinlendirilir.",tired:70,keeper:55,fresh:85,gap:8},
 Dengeli:{label:"Dengeli rotasyon",hint:"Kondisyonu %78'in altındaki oyuncular, yakın seviyede dinç bir yedek varsa dinlenir.",tired:78,keeper:60,fresh:87,gap:11},
 Tam:{label:"Tam rotasyon",hint:"Kondisyonu %85'in altındaki oyuncular dinç yedeklerle değişir.",tired:85,keeper:65,fresh:90,gap:15},
 "Genç":{label:"Genç ağırlıklı",hint:"Yorgun oyuncuların yerine öncelikle 21 yaş ve altı oyuncular oynar.",tired:82,keeper:60,fresh:85,gap:20},
 "Önemli":{label:"Önemli maç kadrosu",hint:"Kondisyonu %60'ın üstündeki en güçlü kadro; rotasyon yapılmaz.",tired:60,keeper:45,fresh:70,gap:0},
 EnIyi:{label:"Otomatik en iyi ilk 11",hint:"Mevki uyumu, güç, kondisyon, form ve morale göre en iyi ilk 11 baştan kurulur.",tired:0,keeper:0,fresh:0,gap:0}
};

/** Sıradaki maçın önemi (0–1) ve nedenleri: derbi, rakip gücü, kupa, şampiyonluk/küme yarışı. */
export function matchImportance(c:ManagedCareer):{value:number;reasons:string[];opponentRatio:number}{
 const match=c.fixtures[c.week]?.find(m=>m.home===c.clubId||m.away===c.clubId);
 if(!match)return {value:0,reasons:[],opponentRatio:1};
 const opponent=match.home===c.clubId?match.away:match.home;
 const ratio=squadStrength(c,c.clubId)/Math.max(1,squadStrength(c,opponent));
 const reasons:string[]=[];let value=.35;
 const own=c.clubs.find(x=>x.id===c.clubId), opp=c.clubs.find(x=>x.id===opponent);
 if(own?.city&&own.city===opp?.city){value+=.3;reasons.push("derbi");}
 if(ratio<.97){value+=.2;reasons.push("güçlü rakip");}
 else if(ratio>1.1){value-=.15;reasons.push("rakip daha zayıf");}
 if(match.competition?.startsWith("cup:")){value+=.15;reasons.push("kupa maçı");}
 if(c.week>=c.fixtures.length*.7){
   const table=standings(c), position=table.findIndex(row=>row.id===c.clubId);
   if(position>=0&&(position<3||position>=table.length-4)){value+=.15;reasons.push(position<3?"şampiyonluk yarışı":"küme düşme hattı");}
 }
 return {value:Math.max(0,Math.min(1,value)),reasons,opponentRatio:ratio};
}

/**
 * Maç öncesi yardımcı antrenör rotasyonu. Seçilen rotasyon, maçın önemi ve rakip gücüyle birlikte uygulanır.
 * "İlk 11'de sabitle" ile korunan oyuncular yalnızca sakat/cezalıysa değişir. Her değişikliğin nedeni döner.
 */
export function rotateLineup(c:ManagedCareer,m=management(c)):{lineup:number[];changes:[string,string,string?][]}{
 // Tam otomatik yardımcı antrenöre rotasyon izni verildiyse ve kullanıcı rotasyon seçmediyse dengeli rotasyon uygulanır.
 const auto=m.assistant?.mode==="otomatik"&&m.assistant?.allowRotation;
 const mode=(m.rotation&&m.rotation!=="Yok"?m.rotation:auto?"Dengeli":(m.rotation??"Yok")) as Rotation, rule=rotations[mode]??rotations.Yok;
 const squad=c.players.filter(p=>p.clubId===c.clubId&&!unavailable(m,p.id));
 const changes:[string,string,string?][]=[];
 const named=(id:number)=>c.players.find(p=>p.id===id)?.name??"";
 if(mode==="EnIyi"){
   const best=selectLineup(c,m);
   best.forEach((id,slot)=>{const old=m.lineup[slot];if(old!==undefined&&old!==id&&!best.includes(old))changes.push([named(old),named(id),"en iyi ilk 11"]);});
   return {lineup:best,changes};
 }
 const lineup=[...m.lineup], rested=new Set<number>(), pinned=new Set(m.pinned??[]);
 if(lineup.length!==11)return {lineup,changes};
 const importance=matchImportance(c);
 // Önemli maçta daha az, zayıf rakibe karşı daha çok rotasyon.
 const shift=mode==="Önemli"||mode==="Yok"?0:importance.value>=.7?-8:importance.opponentRatio>1.1?5:0;
 const fit=(id:number)=>m.fitness[id]??100;
 lineup.forEach((id,slot)=>{
   const starter=c.players.find(p=>p.id===id&&p.clubId===c.clubId); if(!starter)return;
   const keeper=slot===0, out=unavailable(m,id);
   const limit=(keeper?rule.keeper:rule.tired)+(rule.tired?shift:0);
   if(!out&&(pinned.has(id)||!rule.tired||fit(id)>=limit))return;
   const value=(p:typeof starter)=>p.ability*slotFit(p,m.formation,slot)+(mode==="Genç"&&p.age<=21?rule.gap*.8:0);
   const best=squad.filter(p=>!lineup.includes(p.id)&&!rested.has(p.id)&&keeper===(p.position==="KL")&&slotFit(p,m.formation,slot)>=.78&&
     (out||fit(p.id)>=rule.fresh&&value(p)>=value(starter)-rule.gap))
     .sort((a,b)=>value(b)-value(a)||a.id-b.id)[0];
   if(best){
     rested.add(id);lineup[slot]=best.id;
     const reason=out?((m.injuries?.[id]??0)>0?"sakat":"cezalı"):mode==="Genç"&&best.age<=21?`kondisyon %${Math.round(fit(id))}, genç oyuncuya süre`:
       `kondisyon %${Math.round(fit(id))}${importance.reasons.length?` · ${importance.reasons.join(", ")}`:""}`;
     changes.push([starter.name,best.name,reason]);
   }
 });
 return {lineup,changes};
}
export function rotationNote(changes:[string,string,string?][]){
 return changes.length?`Rotasyon · ${changes.map(([a,b,why])=>`${a} yerine ${b} oynayacak${why?` (${why})`:""}`).join("; ")}.`:"";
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



function finalScore(match:Match,score:[number,number],report:MatchSummary|undefined,rng:()=>number):Match{
 const [hg,ag]=score;
 const winner=match.competition?.startsWith("cup:")?(hg===ag?(report?.shootout?(report.shootout[0]>report.shootout[1]?match.home:match.away):(rng()<.5?match.home:match.away)):hg>ag?match.home:match.away):undefined;
 return {...match,hg,ag,report,winner};
}

export function advance(c:ManagedCareer,rng=Math.random, liveScore?:[number,number], minutes?:Record<number,number>, report?:MatchSummary, simultaneous?:Record<number,{score:[number,number];report:MatchSummary}>):ManagedCareer {

 if(c.week>=c.fixtures.length)return c;
 if(management(c).unemployed)throw Error("Kariyere devam etmek için iş tekliflerinden birini kabul edin.");

 let assistantNote="";
 if(!liveScore&&c.fixtures[c.week].some(x=>x.home===c.clubId||x.away===c.clubId)){
   try{matchLineup(c);}
   catch{
     // Yardımcı antrenör eksik ilk 11'i sağlıklı oyuncularla tamamlar.
     const current=management(c), lineup=selectLineup(c,current);
     if(lineup.includes(-1))throw Error("İlk 11 için yeterli sağlıklı ve cezasız oyuncu yok.");
     c={...c,management:{...current,lineup}};
     assistantNote="Yardımcı antrenör · Sakat veya cezalı oyuncuların yerine ilk 11'i yeniden düzenledi.";
   }
   const rotated=rotateLineup(c);
   if(rotated.changes.length){c=configure(c,{lineup:rotated.lineup});assistantNote=[assistantNote,rotationNote(rotated.changes)].filter(Boolean).join(" ");}
 }else if(c.fixtures[c.week].some(x=>x.home===c.clubId||x.away===c.clubId))matchLineup(c);
 const m=management(c), squad=c.players.filter(p=>p.clubId===c.clubId);
 const matchCareer={...c,management:m};
 // Kendi ligimiz ve kupalar ayrıntılı (dakika dakika), diğer lig ve gruplar FM gibi hızlı motorla oynanır.
 const ownLeague=c.clubs.find(club=>club.id===c.clubId)?.leagueId;
 const quick=quickSimulator(c);
 const next:ManagedCareer={...c,week:c.week+1,fixtures:c.fixtures.map((round,index)=>index!==c.week?round:round.map(match=>{
   const own=match.home===c.clubId||match.away===c.clubId;
   const completed=simultaneous?.[match.home];
   if(!own&&completed)return finalScore(match,completed.score,completed.report,rng);
   if(own&&liveScore)return finalScore(match,liveScore,report,rng);
   if(!own&&c.leagues&&match.competition&&!match.competition.startsWith("cup:")&&match.competition!==ownLeague){
     const result=quick(match,rng);
     return finalScore(match,result.score,result.report,rng);
   }
   let live=startLive();
   while(!matchOver(live))live=tick(live,matchCareer,match,own?m.tempo:50,own?m.press:50,rng);
   if(own){minutes=live.minutes;report=summary(live,true);}
   return finalScore(match,live.score,summary(live),rng);
 }))};
 const match=next.fixtures[c.week].find(x=>x.home===c.clubId||x.away===c.clubId);
 const result=match?(match.home===c.clubId?match.hg!-match.ag!:match.ag!-match.hg!):0;

 const payment=collectPayments(c,m);
 // Primler: gol primi, maç başı (oynadığı maç) ve galibiyet (başarı) primi.
 const bonuses=squad.reduce((sum,p)=>sum+(report?.players[p.id]?.goals??0)*(m.goalBonuses?.[p.id]??0)+
   ((match?(minutes?minutes[p.id]??0:m.lineup.includes(p.id)?90:0):0)>0?(m.bonuses?.[p.id]?.appearance??0)+(result>0?Math.round((m.bonuses?.[p.id]?.success??0)/20):0):0),0);
 const wages=squad.reduce((s,p)=>s+(m.contracts?.[p.id]?.wage??weeklyWage(p)),0), staffWages=Object.values(m.staff??{}).reduce((sum,level)=>sum+(level??0)*1500,0), venue=match?.home===c.clubId?matchVenue(c,match,m.fans,m.stadiumUpgrade):undefined,
   gate=venue?gateAfterSeasonTickets(venue.gate,venue.attendance,m.fanState?.seasonTicketSeason===c.season?m.fanState.seasonTickets??0:0):0;
 const strength=squad.map(p=>p.ability).sort((a,b)=>b-a).slice(0,11);
 const sportingLevel=strength.reduce((sum,value)=>sum+value,0)/Math.max(1,strength.length);
 const tvRate=squad.some(p=>p.ratingVersion)?Math.round(12000*2**((sportingLevel-52)/7.2)):25000;
 const broadcast=match?tvRate:0, prize=match&&result>0?Math.round(tvRate*.38):0, income=gate+broadcast+prize+(m.sponsor??0);
 const clamp=(value:number)=>Math.max(0,Math.min(100,value));

 const played=(id:number)=>match?(minutes?minutes[id]??0:m.lineup.includes(id)?90:0):0;

 // Kondisyon / birikmiş yorgunluk / maç keskinliği: maç sonu kondisyonu canlı motordan gelir,
 // bir sonraki maça kadar geçen gün sayısına, antrenman yüküne ve fizyoterapiste göre toparlanır.
 const days=Math.max(3,Math.round((matchDate(c.season,c.week+1,c.fixtures.length).getTime()-matchDate(c.season,c.week,c.fixtures.length).getTime())/86400000));
 const fitness={...m.fitness}, fatigue={...m.fatigue}, sharpness={...m.sharpness};
 for(const p of squad){
   const load=trainingLoad(m,p), attributes=attributesFor(p);
   const next=recoverWeek({condition:fitness[p.id]??100,fatigue:fatigue[p.id]??0,sharpness:sharpness[p.id]??75,minutes:played(p.id),
     endCondition:report?.condition?.[p.id],stamina:attributes.stamina,age:p.age||25,keeper:p.position==="KL",press:m.press,
     intensity:load.intensity,recoveryDays:load.recovery,physio:m.staff?.physio??0,days,
     rest:m.training==='Dinlenme'||m.personalTraining?.[p.id]==="Dinlenme"});
   fitness[p.id]=next.condition;fatigue[p.id]=next.fatigue;sharpness[p.id]=next.sharpness;
 }

 // Sağlık: sakatlık türü ve süresi, sağlık ekibi etkisi, erken dönüş riski (nüksetme kesin değil).
 const physio=m.staff?.physio??0, week=(m.financeWeek??0);
 const injuries:Record<number,number>={}, injuryInfo:Record<number,InjuryInfo>={...(m.injuryInfo??{})}, injuryCount={...(m.injuryCount??{})};
 const hurt=(id:number,contact:boolean,minWeeks=1)=>{
   const p=squad.find(x=>x.id===id)!;
   const injury=createInjury(rng,{contact,physio,fatigue:fatigue[id]??0,minWeeks});
   injuries[id]=Math.max(injuries[id]??0,injury.weeks);
   injuryInfo[id]={type:injury.type,total:injuries[id],since:week};injuryCount[id]=(injuryCount[id]??0)+1;
   void p;
 };
 for(const p of squad){
   const before=m.injuries?.[p.id]??0;
   if(before>0&&played(p.id)>0&&rng()<reinjuryChance(played(p.id),physio)){
     // Erken oynatılan oyuncunun sakatlığı nüksetti.
     injuries[p.id]=before+2+Math.floor(rng()*3);injuryInfo[p.id]={...(injuryInfo[p.id]??{type:"Sakatlık",total:before,since:week}),total:injuries[p.id],aggravated:true};
     continue;
   }
   const remaining=before>0?healWeek(before,physio,rng):0;
   if(remaining)injuries[p.id]=remaining;
   else{
     if(before>0)delete injuryInfo[p.id];
     if(played(p.id)>0&&rng()<injuryRisk(fitness[p.id],fatigue[p.id]??0,trainingLoad(m,p).intensity,p.age||25)*played(p.id)/90)hurt(p.id,false);
     // Antrenman sakatlığı: çok yüksek yükte küçük bir olasılık.
     else if(trainingLoad(m,p).intensity>7&&rng()<(trainingLoad(m,p).intensity-7)*.006)hurt(p.id,false);
   }
 }

 const suspensions={...m.suspensions};
 for(const p of squad){
   if(match)suspensions[p.id]=report?.players[p.id]?.red?1:Math.max(0,(suspensions[p.id]??0)-1);
   if(report?.players[p.id]?.injured&&!(injuries[p.id]>=2))hurt(p.id,true,2);
 }
 let players=next.players.map(p=>{
   if(p.clubId!==c.clubId||p.retired)return p;
   const age=p.age||25, line=report?.players[p.id];
   const minutesPlayed=played(p.id);
   const performanceBonus=(line?.goals??0)*.085+(line?.assists??0)*.06-(line?.red ? .16 : 0);
   const training=(m.training==="Gelişim"?.23:m.training==="Dinlenme"?.05:.13)+(m.staff?.trainer??0)*.025+(m.trainingUpgrade??0)*.03+trainingLoad(m,p).technique*.018;
   const maturity=age<=21?1.28:age<=25?1:age<=30?.64:.28;
   const readiness=(.64+.36*(m.playerMorale?.[p.id]??m.morale)/100)*(.65+.35*(fitness[p.id]??100)/100);
   const progress=(p.development??0)+(injuries[p.id]?-0.10:
     (training+Math.min(.35,minutesPlayed/420)+performanceBonus)*maturity*readiness);
   const gain=Math.min(p.potential-p.ability,Math.floor(Math.max(0,progress)));
   const ability=rating(p.ability+Math.max(0,gain));
   const formHistory=minutesPlayed?[...(p.formHistory??[]),Number(performance(line,minutesPlayed).toFixed(2))].slice(-12):p.formHistory;
   const ceiling=age<=26&&formHistory?.length&&progress>=1&&formHistory.slice(-4).every(value=>value>=7)
     ?rating(p.potential+1):p.potential;
   const updated={...p,ability,potential:Math.max(ability,ceiling),formHistory,development:Math.max(-.75,Math.min(1,progress-Math.max(0,gain)))};
   return ability!==p.ability&&p.ratingVersion?{...updated,value:marketValue(updated)}:updated;
 });

 const pressure=clamp((m.pressure??25)+(result<0?5:result>0?-3:0));
 const board=clamp((m.board??65)+Math.sign(result)*3+(income<wages+staffWages+bonuses?-1:0)-(pressure>75?2:0));
 const fans=clamp((m.fans??65)+Math.sign(result)*4);
 const reputation=clamp((m.reputation??30)+Math.sign(result));
 let clubs=next.clubs.map(x=>({...x,budget:x.budget+(payment.balance.get(x.id)??0)+(x.id===c.clubId?income-wages-staffWages-bonuses:0)}));
 const coverageNews:string[]=[];
 if(match){
   const opponent=clubs.find(x=>x.id===(match.home===c.clubId?match.away:match.home));
   const subject=clubs.find(x=>x.id===c.clubId);
   coverageNews.push(`Maç analizi · ${opponent?.name??"Rakip"} karşısında ${result>0?"galibiyet":result<0?"mağlubiyet":"beraberlik"}. ${report?`Toplam ${report.shots[0]+report.shots[1]} şut.`:""}`);
   if(subject?.city&&subject.city===opponent?.city)coverageNews.push("Yerel basın · Şehir derbisi tamamlandı.");
   const stars=Object.entries(report?.players??{}).sort(([,a],[,b])=>(b.goals*3+b.assists)-(a.goals*3+a.assists));
   const star=stars[0];
   if(star&&(star[1].goals||star[1].assists))coverageNews.push(`Maçın öne çıkan futbolcusu · ${players.find(p=>p.id===+star[0])?.name??"Oyuncu"}`);
   for(const p of squad.filter(p=>report?.players[p.id]?.injured))coverageNews.push(`Sağlık ekibi · ${p.name}: ${injuryInfo[p.id]?.type??"sakatlık"}, ${injuries[p.id]} hafta tahmini iyileşme.`);
 }
 const rumors=(m.rumors??[]).slice(0,12);
 const clubName=(id:number)=>c.clubs.find(x=>x.id===id)?.name??"";
 const news=[`Hafta ${next.week}: ${match?`${clubName(match.home)} ${match.hg} - ${match.ag} ${clubName(match.away)}`:"Bay hafta"}`,...coverageNews,...(assistantNote?[assistantNote]:[]),...m.news];
 let transferHistory=m.transferHistory;
 if(transferWindow(c)&&clubs.length>2&&rng()<.25){
   const market=clubs.filter(club=>club.id!==c.clubId);
   const buyer=market[Math.floor(rng()*market.length)];
   const currentSquad=players.filter(p=>p.clubId===buyer.id);
   const needs=["KL","DF","OS","FV"].sort((a,b)=>currentSquad.filter(p=>p.position===a).length-currentSquad.filter(p=>p.position===b).length)[0];
   const prospect=players.filter(p=>p.clubId!==c.clubId&&p.clubId!==buyer.id&&!p.retired&&
     !m.loans?.[p.id]&&p.value>0&&p.value<=(buyer.budget-reserves(m,buyer.id))/4)
     .sort((a,b)=>(b.ability+Number(b.position===needs)*12)-(a.ability+Number(a.position===needs)*12)).find(p=>canRelease({...c,players},p.id));
   if(prospect&&rng()>=.28){
     players=players.map(p=>p.id===prospect.id?{...p,clubId:buyer.id,shirtNumber:undefined}:p);
     clubs=clubs.map(club=>({...club,budget:club.budget+(club.id===buyer.id?-prospect.value:club.id===prospect.clubId?prospect.value:0)}));
     news.unshift(`${prospect.name}, ${buyer.name} kulübüne transfer oldu.`);
     transferHistory=recordTransfer(c,prospect.id,prospect.name,prospect.clubId,buyer.id,prospect.value,"Rakip kulüp transferi");
   }else if(prospect){
     rumors.unshift(`${buyer.name}, ${prospect.name} ile ilgileniyor.`);
   }
 }
 // --- Aşama 4: antrenman, takım uyumu, oyuncu ilişkileri, scout ve altyapı ---
 const nextWeek=(m.financeWeek??0)+1;
 const famKey=familiarityKey(m.formation,m.plan);
 const famStart=m.familiarity?.key===famKey?m.familiarity.value:Math.round((m.familiarity?.value??50)*.5);
 const ownNow=players.filter(p=>p.clubId===c.clubId&&!p.retired);
 const train=trainWeek(ownNow,weekSchedule(m),m.programs??{},{coach:m.staff?.trainer??0,facilities:(m.trainingUpgrade??0)+(m.facilities??1),
   intensity:0,minutes:played,injured:id=>(injuries[id]??0)>0},{cohesion:m.cohesion??60,familiarity:famStart});
 const trainedById=new Map(train.players.map(p=>[p.id,p]));
 players=players.map(p=>trainedById.get(p.id)??p);
 const signings=(transferHistory??[]).filter(t=>t.to===c.clubId&&t.season===c.season&&t.week===c.week).length;
 const cohesion=cohesionWeek(train.cohesion,signings,0);
 const ratingOf=(id:number)=>{const line=report?.players[id];const mins=played(id);return mins?performance(line,mins):undefined;};
 const rel=relationsWeek({playerMorale:m.playerMorale,relationship:m.relationship,recentMinutes:m.recentMinutes,promises:m.promises,requests:m.requests,requestCooldown:m.requestCooldown,talkWeek:m.talkWeek},
   {career:c,squad:ownNow,teamMorale:m.morale,result,played,rating:ratingOf,week:nextWeek,season:c.season,captain:m.captain,fans:m.fans??65,
    listed:m.listed??[],contractUntil:id=>m.contracts?.[id]?.until,rumors});
 const playerMorale=rel.state.playerMorale??{};
 news.unshift(...rel.news);
 for(const r of rel.state.requests??[])if(r.week===nextWeek)news.unshift(`Oyuncu talebi · ${r.text}`);
 const scout=scoutWeek({...c,players},m,nextWeek,rng);
 news.unshift(...scout.news);
 const activeTasks=(scout.tasks??[]).filter(t=>nextWeek<t.started+t.weeks).length;
 const scoutCost=activeTasks*4000;
 if(scoutCost)clubs=clubs.map(x=>x.id===c.clubId?{...x,budget:x.budget-scoutCost}:x);
 const youth=youthWeek(m.academy??[],{facilities:m.facilities??1,youthCoach:m.youthCoach??0,mentors:m.mentors??{},plans:m.youthPlans??{},seniors:ownNow,week:nextWeek},rng);
 news.unshift(...youth.news);
 // Kiralıktaki gençler kiralık kulüpte süre alarak gelişir; sezon sonunda döner.
 const youthLoans=m.youthLoans??{};
 players=players.map(p=>youthLoans[p.id]?loanDevelopment(p,players.filter(x=>x.clubId===p.clubId),m.facilities??1,rng):p);
 const trainingReport={week:nextWeek,lines:train.report};
 const objective=m.objective?.season===c.season?m.objective:seasonObjective(c);
 if(m.objective?.season!==c.season)news.push(`Yönetim beklentisi · ${c.season}/${c.season+1}: ${objective.label}.`);
 const unemployed=board<=10&&c.clubs.length>1;
 const jobOffers=unemployed?offers(c,clubs,players):[];
 if(unemployed)news.unshift("Yönetim teknik direktörün görevine son verdi. Gelen kutusunda iş teklifleri bulunuyor.");
 const out:ManagedCareer={...extendCompetitions(next),players,clubs,management:{...m,fitness,fatigue,sharpness,injuries,injuryInfo,injuryCount,earlyReturn:(m.earlyReturn??[]).filter(id=>(injuries[id]??0)===1),suspensions,board,fans,reputation,pressure,rumors,playerMorale,objective,financeWeek:payment.financeWeek,debts:payment.debts,
   unemployed:unemployed&&jobOffers.length>0,jobOffers,transferHistory,morale:clamp(rel.teamMorale),
   cohesion,familiarity:{key:famKey,value:train.familiarity},matchPrep:train.prep,setPieceTraining:train.setPiece,programs:train.programs,trainingReport,
   relationship:rel.state.relationship,recentMinutes:rel.state.recentMinutes,promises:rel.state.promises,requests:rel.state.requests,requestCooldown:rel.state.requestCooldown,
   scoutTasks:scout.tasks,knowledge:scout.knowledge,academy:youth.academy,youthResults:youth.result?[youth.result,...(m.youthResults??[])].slice(0,10):m.youthResults,
   news:news.slice(0,100),ledger:[...(gate?[{label:"Bilet geliri",amount:gate,cat:"bilet" as const}]:[]),...(broadcast?[{label:"Yayın geliri",amount:broadcast,cat:"yayin" as const}]:[]),
   ...(prize?[{label:"Lig galibiyet ödülü",amount:prize,cat:"odul" as const}]:[]),...(scoutCost?[{label:"Scout görevleri",amount:-scoutCost}]:[]),...(m.sponsor?[{label:"Sponsorluk",amount:m.sponsor,cat:"sponsor" as const}]:[]),{label:"Oyuncu maaşları",amount:-wages,cat:"maas" as const},...(staffWages?[{label:"Teknik ekip maaşları",amount:-staffWages,cat:"ekip" as const}]:[]),
   ...(bonuses?[{label:"Oyuncu primleri (gol, maç, galibiyet)",amount:-bonuses,cat:"prim" as const}]:[]),...payment.ledger,...m.ledger].slice(0,200)}};
 return careerWeek(c,out,{match,result,attendance:venue?.attendance,occupancy:venue&&venue.attendance/Math.max(1,(c.clubs.find(x=>x.id===c.clubId)?.stadiumCapacity??15000)+(m.stadiumUpgrade??0)*2200),
  played,window:transferWindow(c),rng,offers:w=>offers(w,w.clubs,w.players),objectiveTarget:objective.target});

}

export function buy(c:ManagedCareer,id:number,offer?:number,wage?:number,years=2,loan=false,input:Partial<ContractTerms>={}):ManagedCareer {
 const p=c.players.find(x=>x.id===id),club=c.clubs.find(x=>x.id===c.clubId)!;
 const m=management(c),terms=transferTerms(input);
 if(!p||p.retired||p.clubId===c.clubId||m.loans?.[id]||(loan&&p.clubId===-1))throw Error("Geçersiz oyuncu");
 if(!transferWindow(c))throw Error("Transfer dönemi kapalı.");
 if(!canRelease(c,id))throw Error("Satıcı kadrosu yetersiz");
 if(terms.buyObligation&&!loan)throw Error("Zorunlu alım yalnızca kiralamada kullanılabilir.");
 const value=Math.max(10000,p.value||p.ability*10000), release=m.releaseClauses?.[id];
 const quote=m.transferQuotes?.[id];
 const validQuote=quote&&(m.financeWeek??0)<quote.expires;
 const asking=p.clubId===-1?0:loan?Math.ceil(value*.12):release??(validQuote?quote.fee:value);
 const agentFee=terms.agentFee??0;
 const fee=offer??asking;
 const directRelease=!!release&&!loan&&fee>=release;
 if(!Number.isSafeInteger(fee)||fee<asking*(directRelease?1:.9)||(p.clubId===-1&&fee!==0))throw Error("Kulüp bonservis teklifini reddetti.");
 const salary=wage??weeklyWage(p);
 if(!Number.isSafeInteger(salary)||salary<Math.round(weeklyWage(p)*.88)||!Number.isInteger(years)||years<1||years>5||
   transferInterest(c,m,p,salary+terms.signing/Math.max(52,years*52))<35)
   throw Error("Oyuncu ve menajeri sözleşme teklifini reddetti.");
 if(club.budget-reserves(m,club.id)<fee+terms.signing+terms.buyObligation+agentFee)throw Error("Kullanılabilir bütçe yetersiz.");
 const spend=fee+terms.signing+agentFee+terms.buyObligation;
 if(m.budgetSeason===c.season){
   if(spend>(m.transferBudget??0))throw Error(`Yönetimin onayladığı transfer bütçesi yetersiz (kalan ${(m.transferBudget??0).toLocaleString("tr-TR")} €). Yönetimden artış talep edebilirsiniz.`);
   if(m.wageBudget!==undefined&&wageBill(c,m)+salary>m.wageBudget)throw Error(`Haftalık maaş bütçesi aşılıyor (bütçe ${m.wageBudget.toLocaleString("tr-TR")} €). Yönetimden artış talep edebilirsiniz.`);
 }
 const installment=Math.floor(fee/terms.installments);
 const first=fee-installment*(terms.installments-1);
 const debts=[...(m.debts??[])];
 if(terms.installments>1&&installment>0)debts.push({buyer:club.id,seller:p.clubId,amount:installment,
   remaining:terms.installments-1,nextWeek:(m.financeWeek??0)+4,player:p.name});
 if(terms.buyObligation){
   debts.push({buyer:club.id,seller:p.clubId,amount:terms.buyObligation,remaining:1,
     nextWeek:0,seasonDue:c.season+1,player:p.name+" zorunlu alım"});
 }
 const releaseClauses={...m.releaseClauses};delete releaseClauses[id];
 if(terms.release)releaseClauses[id]=terms.release;
 return {...c,players:c.players.map(x=>x.id===id?{...x,clubId:c.clubId,shirtNumber:undefined}:x),
  clubs:c.clubs.map(x=>({...x,budget:x.budget+(x.id===c.clubId?-first-terms.signing-agentFee:x.id===p.clubId?first:0)})),
  management:{...m,debts,releaseClauses,goalBonuses:{...m.goalBonuses,[id]:terms.goalBonus},
   transferBudget:m.budgetSeason===c.season?(m.transferBudget??0)-spend:m.transferBudget,
   contracts:{...m.contracts,[id]:{wage:salary,until:c.season+(loan?1:years)}},
   loans:loan?{...m.loans,[id]:{from:p.clubId,until:c.season+1,option:value,obligation:terms.buyObligation||undefined}}:m.loans,
   transferHistory:recordTransfer(c,p.id,p.name,p.clubId,c.clubId,fee,loan?"Kiralama":p.clubId===-1?"Serbest transfer":"Bonservis"),
   news:[`${p.name} ${loan?"kiralandı":"transfer edildi"}.`,...m.news],
   ledger:[{label:`${p.name} peşin ödeme, imza ve menajer gideri`,amount:-first-terms.signing-agentFee,cat:"transfer"},...m.ledger]}};
}

export function renew(c:ManagedCareer,id:number,wage:number,years:number):ManagedCareer {const p=c.players.find(p=>p.id===id&&p.clubId===c.clubId);if(!p||!Number.isFinite(wage)||wage<Math.round(weeklyWage(p)*.88)||!Number.isInteger(years)||years<1||years>5)throw Error('Sözleşme reddedildi');const m=management(c);const old=m.contracts?.[id]?.wage??weeklyWage(p);if(m.budgetSeason===c.season&&m.wageBudget!==undefined&&wage>old&&wageBill(c,m)-old+wage>m.wageBudget)throw Error(`Haftalık maaş bütçesi aşılıyor (bütçe ${m.wageBudget.toLocaleString("tr-TR")} €).`);return configure(c,{contracts:{...m.contracts,[id]:{wage,until:c.season+years}}});}


export function resign(c:ManagedCareer):ManagedCareer{
 const m=management(c);
 if(m.unemployed)throw Error("Teknik direktör zaten işsiz.");
 const jobOffers=c.clubs.filter(club=>club.id!==c.clubId&&c.players.some(p=>p.clubId===club.id&&p.position==="KL"))
   .sort((a,b)=>Math.abs(a.strength-(m.reputation??30))-Math.abs(b.strength-(m.reputation??30))).slice(0,3).map(club=>club.id);
 if(!jobOffers.length)throw Error("Bu kariyer dünyasında başka uygun kulüp yok.");
 return configure(c,{unemployed:true,jobOffers,career:m.career?closeSpell(m.career,c.season,"İstifa"):m.career,careerOffers:[],news:[`${c.manager} görevinden istifa etti.`,...m.news].slice(0,100)});
}

export function acceptJob(c:ManagedCareer,clubId:number){
 const m=management(c);
 if(!m.unemployed||!m.jobOffers?.includes(clubId))throw Error("İş teklifi bulunamadı.");
 return moveToClub(c,clubId,"Görevden ayrıldı");
}

export function transferWindow(c:Career){
 return c.week<4||Math.abs(c.week-Math.floor(c.fixtures.length/2))<=1;
}

function recordTransfer(c:ManagedCareer,playerId:number,player:string,from:number,to:number,fee:number,kind:string){
 return [{playerId,player,from,to,fee,season:c.season,week:c.week,kind},...(management(c).transferHistory??[])].slice(0,500);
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
 // Sonraki satıştan pay: önceki kulübe bonservisin bir yüzdesi ödenir.
 const share=sellOnDue(m,id,fee);
 const buyer=c.clubs.filter(club=>club.id!==c.clubId&&club.budget>=fee)
   .sort((a,b)=>b.budget-a.budget)[0];
 if(!buyer)throw Error("Bütçesi yeterli alıcı bulunamadı.");
 const contracts={...m.contracts}; delete contracts[id];
 const releaseClauses={...m.releaseClauses};delete releaseClauses[id];
 const goalBonuses={...m.goalBonuses};delete goalBonuses[id];
 const next={...c,players:c.players.map(player=>player.id===id?{...player,clubId:buyer.id,shirtNumber:undefined}:player),
   clubs:c.clubs.map(club=>({...club,budget:club.budget+(club.id===buyer.id?-fee:club.id===c.clubId?fee-(share?.amount??0):0)+(club.id===share?.club?share.amount:0)}))};
 return configure(next,{contracts,releaseClauses,goalBonuses,lineup:m.lineup.filter(player=>player!==id),listed:m.listed.filter(player=>player!==id),
   transferHistory:recordTransfer(c,p.id,p.name,c.clubId,buyer.id,fee,"Satış"),news:[`${p.name}, ${buyer.name} kulübüne satıldı.`,...m.news],
   transferBudget:m.budgetSeason===c.season?(m.transferBudget??0)+Math.round(fee*.5):m.transferBudget,
   ledger:[{label:`${p.name} satış geliri`,amount:fee,cat:"satis"},...(share?[{label:`${p.name} sonraki satıştan pay (önceki kulüp)`,amount:-share.amount}]:[]),...m.ledger]});
}

export function exerciseOption(c:ManagedCareer,id:number){
 const m=management(c), loan=m.loans?.[id], club=c.clubs.find(x=>x.id===c.clubId);
 const player=c.players.find(p=>p.id===id&&p.clubId===c.clubId);
 if(!loan||loan.obligation||!player||!club||club.budget-reserves(m,club.id)<loan.option)throw Error("Satın alma opsiyonu uygulanamıyor.");
 if(!transferWindow(c))throw Error("Transfer dönemi kapalı.");
 const loans={...m.loans};delete loans[id];
 const clubs=c.clubs.map(x=>({...x,budget:x.budget+(x.id===loan.from?loan.option:x.id===c.clubId?-loan.option:0)}));
 return configure({...c,clubs},{loans,contracts:{...m.contracts,[id]:{wage:m.contracts?.[id]?.wage??player.ability*45,until:c.season+2}},
   transferHistory:recordTransfer(c,player.id,player.name,loan.from,c.clubId,loan.option,"Satın alma opsiyonu"),
   ledger:[{label:`${player.name} satın alma opsiyonu`,amount:-loan.option},...m.ledger]});
}

export function settleSeason(c:ManagedCareer):ManagedCareer{
 const m=management(c);
 const loans={...m.loans}, contracts={...m.contracts};
 let working=c;
 const messages:string[]=[];
 // Kiralık gönderilen gençler sezon sonunda döner.
 const youthLoans={...(m.youthLoans??{})};
 for(const [id,loan] of Object.entries(youthLoans))if(loan.until<=c.season){
   working={...working,players:working.players.map(x=>x.id===+id?{...x,clubId:c.clubId}:x)};
   messages.push(`${c.players.find(p=>p.id===+id)?.name??"Genç oyuncu"} kiralıktan döndü.`);
   delete youthLoans[+id];
 }
 for(const p of c.players){
   const loan=loans[p.id];
   if(loan?.obligation&&loan.until<=c.season){
     contracts[p.id]={wage:contracts[p.id]?.wage??weeklyWage(p),until:c.season+2};
     messages.push(`${p.name} zorunlu satın alma kapsamında kadroda kaldı.`);
     delete loans[p.id];
   }else if(loan&&loan.until<=c.season){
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
   }else if(!p.retired&&!loan&&retires(p,c.season)&&(p.clubId<0||canRelease(working,p.id))){
     working={...working,players:working.players.map(x=>x.id===p.id?{...x,clubId:-1,retired:true}:x)};
     delete contracts[p.id];
     if(p.clubId===c.clubId||p.ability>=72)messages.push(`${p.name} ${p.age} yaşında futbolu bıraktı.`);
   }
 }
 for(const p of working.players)if(p.clubId===c.clubId&&contracts[p.id]?.until===c.season+1)
   messages.push(`Sözleşme uyarısı · ${p.name} sezon sonunda serbest kalacak. Finans ekranından uzatın.`);
 const ids=new Set(working.players.filter(p=>p.clubId===c.clubId).map(p=>p.id));
 const academy=(m.academy??[]).map(p=>({...p,age:p.age+1,ability:Math.min(p.potential,p.ability+2)}));
 const positions=["KL","DF","OS","FV"];
 const quotas=[2,6,7,4];
 const byClub=new Map<number,number[]>();
 let nextId=Math.max(-1,...academy.map(p=>p.id));
 for(const player of working.players){
   nextId=Math.max(nextId,player.id);
   if(player.clubId<0||player.retired)continue;
   const counts=byClub.get(player.clubId)??[0,0,0,0];
   const pos=positions.indexOf(player.position);
   if(pos>=0)counts[pos]++;
   byClub.set(player.clubId,counts);
 }
 const recruits:Career["players"]=[];
 const taken=new Set(working.players.map(p=>p.name));
 for(const club of working.clubs){
   const country=working.leagues?.find(league=>league.id===club.leagueId)?.countryId??"TUR";
   const counts=byClub.get(club.id)??[0,0,0,0];
   const squadSize=counts.reduce((sum,count)=>sum+count,0);
   if(squadSize>=23&&counts[0]>=2)continue;
   for(let slot=0;slot<positions.length;slot++){
     const vacancies=Math.max(0,quotas[slot]-counts[slot]);
     for(let i=0;i<vacancies;i++){
       const id=++nextId,spread=(id*2654435761>>>0)%100;
       const ability=Math.max(30,Math.min(64,Math.round(club.strength-20+spread%9)));
       const {name,nationality}=uniqueName(id,country,taken,.08);
       recruits.push({id,clubId:club.id,name,nationality,age:17+spread%3,position:positions[slot],ability,
         potential:Math.min(92,ability+12+spread%23),value:110000,simulated:true});
     }
   }
 }
 working={...working,players:[...working.players,...recruits]};
 const before=m.career;
 const career=before?recordTrophies(before,c):before;
 for(const t of career?.trophies.slice(before?.trophies.length??0)??[])messages.unshift(`Kupa · ${t.competition} şampiyonluğu teknik direktör kariyerinize eklendi.`);
 return configure(working,{career,loans,contracts,academy,youthLoans,lineup:m.lineup.filter(id=>ids.has(id)),bench:m.bench?.filter(id=>ids.has(id)),
   listed:m.listed?.filter(id=>ids.has(id)),news:[...messages,...m.news].slice(0,100)});
}

export function invest(c:ManagedCareer){
 const m=management(c), level=m.facilities??1;
 const cost=level*350000;
 const club=c.clubs.find(x=>x.id===c.clubId);
 if(!club||level>=5||club.budget-reserves(m,club.id)<cost)throw Error("Tesis yatırımı yapılamıyor.");
 const clubs=c.clubs.map(x=>x.id===club.id?{...x,budget:x.budget-cost}:x);
 return configure({...c,clubs},{facilities:level+1,ledger:[{label:"Altyapı tesis yatırımı",amount:-cost},...m.ledger]});
}

export function academyIntake(c:ManagedCareer,rng=Math.random){
 const m=management(c);
 if(m.intakeSeason===c.season)throw Error("Bu sezonun altyapı seçmeleri tamamlandı.");
 const start=Math.max(-1,...c.players.map(p=>p.id),...(m.academy??[]).map(p=>p.id))+1;
 const count=2+(m.facilities??1)+Math.floor((m.youthCoach??0)/2);
 const club=c.clubs.find(x=>x.id===c.clubId);
 const country=c.leagues?.find(league=>league.id===club?.leagueId)?.countryId??"TUR";
 const taken=new Set([...c.players,...(m.academy??[])].map(p=>p.name));
 const intake=Array.from({length:count},(_,i)=>{
   // Kalite tesis ve altyapı antrenörüne bağlı; potansiyel dağılımı gerçekçi (yıldız adayı nadir).
   const {ability,potential}=intakeQuality(m.facilities??1,m.youthCoach??0,rng);
   const {name,nationality}=uniqueName(start+i,country,taken,.05);
   return {id:start+i,clubId:c.clubId,name,nationality,age:16+i%3,position:["KL","DF","OS","FV"][i%4],
     ability,potential,value:ability**3*3,simulated:true};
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

function seed(...values:number[]){
 let x=0x2545f491;
 for(const value of values)x=Math.imul(x^value,0x9e3779b1)>>>0;
 x^=x>>>15;x=Math.imul(x,0x85ebca6b)>>>0;x^=x>>>13;
 return (x>>>0)/4294967296;
}

/** Yaşa, mevkiye ve seviyeye bağlı gerçekçi emeklilik. */
export function retires(p:Career["players"][number],season:number){
 if(!p.age||p.retired)return false;
 const peak=p.position==="KL"?36:34;
 if(p.age>=peak+6)return true;
 if(p.age<peak-1)return false;
 const chance=(p.age-peak+2)*.17+(p.ability<58?.18:0)+(p.clubId<0?.25:0)-(p.ability>=80?.15:0);
 return seed(p.id,season,17)<chance;
}

/** Kadro oyuncularına eksik sözleşme bitiş tarihleri ve maaşları atar. */
export function ensureContracts<T extends Career>(c:T):T{
 const m=management(c as ManagedCareer);
 const missing=c.players.filter(p=>p.clubId===c.clubId&&!p.retired&&!m.contracts?.[p.id]);
 if(!missing.length)return c;
 const contracts={...m.contracts};
 for(const p of missing){
   const age=p.age||25;
   const span=age>=33?1:age>=30?1+Math.floor(seed(p.id,3)*2):1+Math.floor(seed(p.id,5)*4);
   contracts[p.id]={wage:weeklyWage(p),until:c.season+span};
 }
 return {...c,management:{...m,contracts}};
}

/** Kulübün kadro gücüne göre Football Manager tarzı yönetim beklentisi. */
export function seasonObjective(c:Career):SeasonObjective{
 const club=c.clubs.find(x=>x.id===c.clubId);
 const rivals=c.clubs.filter(x=>x.leagueId===club?.leagueId);
 const ranked=rivals.map(x=>({id:x.id,power:squadStrength(c,x.id)})).sort((a,b)=>b.power-a.power);
 const rank=ranked.findIndex(x=>x.id===c.clubId)+1||Math.ceil(rivals.length/2);
 const teams=Math.max(2,rivals.length);
 if(rank===1)return {season:c.season,target:1,label:"Lig şampiyonluğu",teams};
 if(rank<=3)return {season:c.season,target:3,label:"İlk 3'te bitirip Avrupa'ya katılmak",teams};
 if(rank<=Math.ceil(teams/2))return {season:c.season,target:Math.max(4,Math.ceil(teams/2)-1),label:"Ligin ilk yarısında bitirmek",teams};
 if(rank<=teams-4)return {season:c.season,target:Math.ceil(teams*.7),label:"Orta sıralarda rahat bir sezon",teams};
 return {season:c.season,target:Math.max(1,teams-3),label:"Ligde kalmak",teams};
}

export function moraleLabel(value:number){
 return value>=88?"Mükemmel":value>=74?"Çok iyi":value>=60?"İyi":value>=45?"Normal":value>=30?"Düşük":"Çok düşük";
}

function weeklyMorale(c:Career,m:Management,squad:Career["players"],result:number,played:(id:number)=>number){
 const order=squad.slice().sort((a,b)=>b.ability-a.ability).map(p=>p.id);
 const morale:Record<number,number>={};
 for(const p of squad){
   const current=m.playerMorale?.[p.id]??m.morale;
   const minutes=played(p.id), important=order.indexOf(p.id)<14;
   const drift=(m.morale-current)*.18;
   const playing=minutes>=60?2:minutes>0?.5:important?-3:-.5;
   morale[p.id]=Math.max(5,Math.min(100,Math.round(current+drift+playing+(minutes>0?Math.sign(result)*3:Math.sign(result)))));
 }
 return morale;
}

export function offers(c:Career,clubs:Career["clubs"],players:Career["players"]){
 return clubs.filter(club=>club.id!==c.clubId&&players.some(p=>p.clubId===club.id&&p.position==="KL"))
   .sort((a,b)=>b.budget-a.budget).slice(0,3).map(club=>club.id);
}

/** Sezon sonu değerlendirmesi: nextSeason öncesinde çağrılır. */
const countryNames:Record<string,string>={TUR:"Türkiye",ENG:"İngiltere",ESP:"İspanya",GER:"Almanya",DEU:"Almanya",ITA:"İtalya",FRA:"Fransa",NED:"Hollanda",POR:"Portekiz",BEL:"Belçika"};
export function countryOf(c:Career){
 const id=c.leagues?.find(l=>l.id===c.clubs.find(x=>x.id===c.clubId)?.leagueId)?.countryId;
 return id?countryNames[id]??id:"Türkiye";
}

/** Sezon sonu değerlendirmesi: nextSeason öncesinde çağrılır. */
export function reviewSeason(c:ManagedCareer):ManagedCareer{
 if(c.week<c.fixtures.length)return c;
 const m=management(c);
 if(m.unemployed)return c;
 const objective=m.objective?.season===c.season?m.objective:seasonObjective(c);
 const table=standings(c);
 const position=table.findIndex(row=>row.id===c.clubId)+1;
 if(!position)return c;
 const gap=objective.target-position;
 const [verdict,delta]=gap>=2?["Beklentinin çok üzerinde",18]:gap>=0?["Beklenti karşılandı",9]:gap>=-2?["Beklentinin biraz altında",-12]:["Hayal kırıklığı",-28];
 // İkincil hedefler (Aşama 5): finans ve genç oyuncu süresi.
 const goals=m.boardState?.goals?.season===c.season?m.boardState.goals:undefined;
 const seasonNet=m.financeBook&&Object.keys(m.financeBook).some(k=>+k.split(":")[0]===c.season)?seasonReport(m.financeBook,c.season).net:undefined;
 const extra=secondaryReview(goals,seasonNet,m.boardState?.youthMinutes??0);
 const board=Math.max(0,Math.min(100,(m.board??65)+delta+extra.delta));
 const review:SeasonReview={season:c.season,position,target:objective.target,label:objective.label,verdict,board};
 const fw=m.financeWeek??0;
 const contract=m.managerContract??{wage:managerWage(c.clubs.find(x=>x.id===c.clubId)?.strength??60,m.reputation??30),until:c.season+1};
 const reputation=Math.max(0,Math.min(100,(m.reputation??30)+Math.sign(delta)*4));
 const messages:string[]=[`Sezon değerlendirmesi · ${position}. sıra (hedef: ${objective.label}) · ${verdict}. Yönetim güveni ${board}/100.`,...extra.lines.map(l=>`Yönetim · ${l}`)];
 let sacked=board<=15&&c.clubs.length>1;
 let managerContract=contract;
 const careerOffers=[...(m.careerOffers??[])];
 if(!sacked){
  if(contract.until<=c.season){
   if(board>=40){managerContract={...contract,until:c.season+2};messages.push(`Sözleşme · Yönetim sözleşmenizi ${c.season+2} sezonu sonuna kadar uzattı.`);}
   else{sacked=true;messages.push("Sözleşme · Yönetim sona eren sözleşmenizi uzatmadı.");}
  }else if(delta>0&&contract.until<=c.season+1){
   careerOffers.unshift({id:`sözleşme-${c.season}`,kind:"sözleşme",wage:Math.round(contract.wage*1.15/100)*100,until:c.season+3,expires:fw+6,
    text:`Yönetim sözleşme uzatma teklifi sunuyor: haftalık ${Math.round(contract.wage*1.15/100)*100} €, ${c.season+3} sezonu sonuna kadar.`});
   messages.push("Sözleşme uzatma teklifi · Yönetim başarınızın ardından yeni sözleşme önerdi. Gelen kutusundan yanıtlayın.");
  }else if(delta>=18){
   managerContract={...contract,wage:Math.round(contract.wage*1.1/100)*100};
   messages.push(`Sözleşme · Başarılı sezonun ardından maaşınız %10 artırıldı (${managerContract.wage.toLocaleString("tr-TR")} €/hafta).`);
  }
  const country=countryOf(c);
  if(reputation>=72&&!m.nationalTeam&&!careerOffers.some(o=>o.kind==="milli")&&(c.season*7+c.clubId)%10<5){
   const offer=nationalOffer(country,reputation,c.season,fw);
   careerOffers.unshift(offer);
   messages.push(`Milli takım teklifi · ${offer.text} Not: milli maçlar bu sürümde ayrıca oynanmaz; görev itibar ve gelir sağlar.`);
  }
 }
 const jobOffers=sacked?offers(c,c.clubs,c.players):m.jobOffers;
 if(sacked&&!messages.some(t=>t.startsWith("Sözleşme · Yönetim sona eren")))messages.push("Yönetim sezon sonu değerlendirmesinin ardından görevinize son verdi. Gelen kutusundaki teklifleri inceleyin.");
 const career=sacked&&m.career?closeSpell(m.career,c.season,contract.until<=c.season&&board>15?"Sözleşme bitti":"Görevden alındı"):m.career;
 return configure(c,{board,boardState:{...m.boardState,exact:board},reviews:[...(m.reviews??[]),review].slice(-30),news:[...messages,...m.news].slice(0,100),
   unemployed:sacked&&!!jobOffers?.length?true:m.unemployed,jobOffers,career,careerOffers:sacked?[]:careerOffers,managerContract,reputation});
}

/** Uzak ligler için hızlı maç motoru: kadro gücüne dayalı skor ve hafif maç raporu (golcüler, dakikalar). */
export function quickSimulator(c:Career){
 const byClub=new Map<number,Career["players"]>();
 for(const p of c.players){
   if(p.retired||p.clubId<0)continue;
   const list=byClub.get(p.clubId);
   if(list)list.push(p);else byClub.set(p.clubId,[p]);
 }
 const elevens=new Map<number,Career["players"]>();
 const eleven=(clubId:number)=>{
   let team=elevens.get(clubId);
   if(!team){
     const squad=(byClub.get(clubId)??[]).slice().sort((a,b)=>b.ability-a.ability);
     const keeper=squad.find(p=>p.position==="KL");
     team=[...(keeper?[keeper]:[]),...squad.filter(p=>p!==keeper).slice(0,10)];
     elevens.set(clubId,team);
   }
   return team;
 };
 const power=(team:Career["players"])=>team.reduce((sum,p)=>sum+p.ability,0)/Math.max(1,team.length);
 const poisson=(mean:number,rng:()=>number)=>{let k=0,p=1;const limit=Math.exp(-mean);do{k++;p*=rng();}while(p>limit);return k-1;};
 return (match:Match,rng:()=>number):{score:[number,number];report:MatchSummary}=>{
   const teams=[eleven(match.home),eleven(match.away)];
   const diff=(power(teams[0])-power(teams[1]))/22;
   // Günlük form ve kadro gücü; canlı motorla aynı hedef aralıkları (≈2.7 gol, ≈%27 beraberlik).
   const lambda:[number,number]=[Math.max(.2,(1.48+diff)*(.88+rng()*.24)),Math.max(.2,(1.2-diff)*(.88+rng()*.24))];
   const score:[number,number]=[poisson(lambda[0],rng),poisson(lambda[1],rng)];
   const minutes:Record<number,number>={};
   const players:MatchSummary["players"]={};
   const timeline:MatchSummary["timeline"]=[];
   teams.forEach((team,side)=>{
     for(const p of team)minutes[p.id]=90;
     const shooters=team.filter(p=>p.position!=="KL");
     for(let goal=0;goal<score[side];goal++){
       const weights=shooters.map(p=>(p.position==="FV"?5:p.position==="OS"?2.4:.8)*(p.ability/60));
       let roll=rng()*weights.reduce((a,b)=>a+b,0),pick=shooters[0];
       for(let i=0;i<shooters.length;i++){roll-=weights[i];if(roll<=0){pick=shooters[i];break;}}
       if(!pick)continue;
       const assist=shooters[Math.floor(rng()*shooters.length)];
       const stat=players[pick.id]??={goals:0,assists:0,yellow:0,red:false,injured:false};
       stat.goals++;
       if(assist&&assist!==pick&&rng()<.7){(players[assist.id]??={goals:0,assists:0,yellow:0,red:false,injured:false}).assists++;}
       timeline.push({minute:1+Math.floor(rng()*90),side:side as 0|1,player:pick.id,kind:"goal"});
     }
   });
   timeline.sort((a,b)=>a.minute-b.minute);
   // İstatistikler aynı beklenen gol değerinden türetilir (şut başına ≈0.11 xG, isabetlinin ≈%30'u gol).
   const shots=lambda.map((l,side)=>Math.max(score[side],Math.round(l/.11*(.85+rng()*.3)))) as [number,number];
   const target=shots.map((n,side)=>Math.min(n,score[side]+Math.round((n-score[side])*(.24+rng()*.1)))) as [number,number];
   const share=Math.max(.3,Math.min(.7,.5+diff*.12+(rng()-.5)*.08));
   const possession:[number,number]=[Math.round(share*93),Math.round((1-share)*93)];
   return {score,report:{players,minutes,timeline,fouls:[9+Math.floor(rng()*8),9+Math.floor(rng()*8)],
     xg:[+lambda[0].toFixed(2),+lambda[1].toFixed(2)],passes:[Math.round(share*900),Math.round((1-share)*900)],shots,
     target,possession}};
 };
}

/** Genç oyuncuyu sezon sonuna kadar alt seviyedeki bir kulübe kiralık gönderir (süre alması için). */
export function loanOutYouth(c:ManagedCareer,id:number,clubId:number):ManagedCareer{
 const m=management(c), p=c.players.find(x=>x.id===id&&x.clubId===c.clubId);
 const club=c.clubs.find(x=>x.id===clubId);
 if(!p||!p.age||p.age>21||!club||club.id===c.clubId)throw Error("Yalnızca 21 yaş ve altı A takım oyuncuları kiralık gönderilebilir.");
 if(!transferWindow(c))throw Error("Transfer dönemi kapalı.");
 if(!canRelease(c,id))throw Error("Kadro yeterliliği nedeniyle kiralık gönderilemiyor.");
 return configure({...c,players:c.players.map(x=>x.id===id?{...x,clubId}:x)},{youthLoans:{...m.youthLoans,[id]:{club:clubId,until:c.season}},
  lineup:m.lineup.filter(x=>x!==id),news:[`${p.name} süre alması için ${club.name} kulübüne kiralandı.`,...m.news]});
}
/** Altyapı antrenörü seviyesini artırır (genç gelişimi ve seçme kalitesi). */
export function hireYouthCoach(c:ManagedCareer):ManagedCareer{
 const m=management(c), club=c.clubs.find(x=>x.id===c.clubId)!, level=m.youthCoach??0, cost=(level+1)*90000;
 if(level>=3)throw Error("Altyapı antrenörü en üst seviyede.");
 if(club.budget-reserves(m,club.id)<cost)throw Error("Kullanılabilir bütçe yetersiz.");
 return {...c,clubs:c.clubs.map(x=>x.id===club.id?{...x,budget:x.budget-cost}:x),
  management:{...m,youthCoach:level+1,ledger:[{label:"Altyapı antrenörü",amount:-cost},...m.ledger]}};
}
