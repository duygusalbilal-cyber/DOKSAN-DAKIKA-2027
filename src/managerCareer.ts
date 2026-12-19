import type {Career,Match} from "./engine";

/** Teknik direktörün kariyer kaydı. Sayılar yönetilen maçlardan birikir. */
export interface ManagerRecord {
 p:number;w:number;d:number;l:number;gf:number;ga:number;
 biggestWin?:MatchMemo;biggestLoss?:MatchMemo;
 derby:{p:number;w:number;d:number;l:number};
 formations:Record<string,number>;
 trophies:{season:number;competition:string;club:string}[];
 history:{clubId:number;club:string;from:number;to?:number;p:number;w:number;d:number;l:number;left?:string}[];
 /** Sayılmış son maç: "sezon:hafta" — aynı maç iki kez sayılmaz. */
 last?:string;
 trophySeason?:number;
 backfilled?:boolean;
}
export interface MatchMemo {season:number;opponent:string;gf:number;ga:number}
export interface ManagerContract {wage:number;until:number}
export type OfferKind="kulüp"|"sözleşme"|"milli";
export interface CareerOffer {id:string;kind:OfferKind;clubId?:number;country?:string;wage:number;until?:number;expires:number;text:string}

export function emptyRecord(c:Career):ManagerRecord{
 const club=c.clubs.find(x=>x.id===c.clubId);
 return {p:0,w:0,d:0,l:0,gf:0,ga:0,derby:{p:0,w:0,d:0,l:0},formations:{},trophies:[],
  history:[{clubId:c.clubId,club:club?.name??"Kulüp",from:c.season,p:0,w:0,d:0,l:0}]};
}

/** Kulübün gücüne göre teknik direktör maaşı (haftalık). */
export function managerWage(strength:number,reputation:number){
 return Math.round((1500+Math.max(0,strength-40)*190+reputation*45)/100)*100;
}

function add(r:ManagerRecord,m:Match,clubId:number,c:Career,formation:string,key:string):ManagerRecord{
 if(m.hg===undefined||m.ag===undefined)return r;
 const home=m.home===clubId, gf=home?m.hg:m.ag, ga=home?m.ag:m.hg;
 const oppId=home?m.away:m.home;
 const own=c.clubs.find(x=>x.id===clubId), opp=c.clubs.find(x=>x.id===oppId);
 const derby=!!own?.city&&own.city===opp?.city;
 const res=gf>ga?"w":gf<ga?"l":"d";
 const memo={season:c.season,opponent:opp?.name??"Rakip",gf,ga};
 const history=r.history.length?r.history.map((h,i)=>i===r.history.length-1?{...h,p:h.p+1,[res]:h[res]+1}:h):r.history;
 return {...r,p:r.p+1,[res]:r[res]+1,gf:r.gf+gf,ga:r.ga+ga,last:key,history,
  biggestWin:gf>ga&&(!r.biggestWin||gf-ga>r.biggestWin.gf-r.biggestWin.ga||(gf-ga===r.biggestWin.gf-r.biggestWin.ga&&gf>r.biggestWin.gf))?memo:r.biggestWin,
  biggestLoss:gf<ga&&(!r.biggestLoss||ga-gf>r.biggestLoss.ga-r.biggestLoss.gf)?memo:r.biggestLoss,
  derby:derby?{...r.derby,p:r.derby.p+1,[res]:r.derby[res]+1}:r.derby,
  formations:formation?{...r.formations,[formation]:(r.formations[formation]??0)+1}:r.formations};
}

/** Haftanın maçını kayda ekler (aynı hafta tekrar sayılmaz). */
export function recordWeek(r:ManagerRecord,c:Career,formation:string):ManagerRecord{
 const key=`${c.season}:${c.week}`;
 if(r.last===key)return r;
 const match=c.fixtures[c.week]?.find(x=>x.home===c.clubId||x.away===c.clubId);
 return match?add(r,match,c.clubId,c,formation,key):{...r,last:key};
}

/**
 * Aşama 5 öncesi kayıtlar: mevcut sezonda bu kulüpte oynanmış maçlar bir kez geriye dönük sayılır
 * (önceki sezonların maç ayrıntısı tutulmadığı için yalnızca sezon sonucu arşivden okunabilir).
 */
export function backfill(c:Career,formation:string):ManagerRecord{
 let r=emptyRecord(c);
 for(let w=0;w<c.week;w++){
  const m=c.fixtures[w]?.find(x=>x.home===c.clubId||x.away===c.clubId);
  if(m)r=add(r,m,c.clubId,{...c,week:w},"",`${c.season}:${w}`);
 }
 return {...r,formations:r.p?{[formation]:r.p}:{},backfilled:c.week>0||undefined};
}

export function closeSpell(r:ManagerRecord,season:number,reason:string):ManagerRecord{
 return {...r,history:r.history.map((h,i)=>i===r.history.length-1&&h.to===undefined?{...h,to:season,left:reason}:h)};
}
export function openSpell(r:ManagerRecord,c:Career,clubId:number):ManagerRecord{
 const club=c.clubs.find(x=>x.id===clubId);
 return {...r,history:[...r.history,{clubId,club:club?.name??"Kulüp",from:c.season,p:0,w:0,d:0,l:0}]};
}

/** Sezon sonu kupaları: arşivdeki şampiyonlar içinde kulübümüz varsa. */
export function recordTrophies(r:ManagerRecord,c:Career):ManagerRecord{
 const last=c.seasonArchive?.at(-1);
 if(!last||r.trophySeason===last.season)return r;
 const club=c.clubs.find(x=>x.id===c.clubId)?.name??"Kulüp";
 const won=last.champions.filter(x=>x.clubId===c.clubId).map(x=>({season:last.season,competition:x.competition,club}));
 return {...r,trophySeason:last.season,trophies:[...r.trophies,...won]};
}

export function profileStats(r:ManagerRecord){
 const pct=r.p?Math.round(r.w/r.p*1000)/10:0;
 const favorite=Object.entries(r.formations).sort((a,b)=>b[1]-a[1])[0]?.[0];
 const derbyPct=r.derby.p?Math.round(r.derby.w/r.derby.p*100):0;
 return {pct,favorite,derbyPct};
}

/** Çalışırken başka kulüpten teklif: itibar yeterliyse ve teknik direktör arayan güçlü kulüpler varsa. */
export function clubOfferCandidate(c:Career,reputation:number,week:number,rng:()=>number,active:CareerOffer[]):CareerOffer|undefined{
 if(active.some(o=>o.kind==="kulüp"))return undefined;
 if(rng()>.015+reputation/2500)return undefined;
 const own=c.clubs.find(x=>x.id===c.clubId);
 if(!own)return undefined;
 const pool=c.clubs.filter(x=>x.id!==c.clubId&&x.strength>=own.strength-2&&x.strength<=own.strength+8+reputation/10
  &&c.players.some(p=>p.clubId===x.id&&p.position==="KL"));
 if(!pool.length)return undefined;
 const club=pool[Math.floor(rng()*pool.length)];
 return {id:`kulüp-${club.id}-${c.season}-${week}`,kind:"kulüp",clubId:club.id,wage:managerWage(club.strength,reputation),
  until:c.season+2,expires:week+3,text:`${club.name} teknik direktörlük için sizinle görüşmek istiyor.`};
}

export function nationalOffer(country:string,reputation:number,season:number,week:number):CareerOffer{
 return {id:`milli-${country}-${season}`,kind:"milli",country,wage:Math.round(2500+reputation*60),expires:week+4,
  text:`${country} Futbol Federasyonu milli takım teknik direktörlüğünü kulüp göreviyle birlikte yürütmenizi teklif ediyor.`};
}
