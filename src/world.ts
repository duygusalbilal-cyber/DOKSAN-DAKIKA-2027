/**
 * Dinamik futbol dünyası (haftalık): rakip kulüplerin finansları ve finansal kararları,
 * sezon içi teknik direktör değişiklikleri ve rekor haberleri.
 * Rakip transferleri ve sezon arası oyuncu gelişimi mevcut sistemlerde (management.advance, engine.nextSeason) yapılır.
 */
import {weeklyWage} from "./playerRatings";
import {matchVenue} from "./stadium";
import {seasonLeaders,standings} from "./engine";
import {coachPlans} from "./matchTactics";
import {uniqueName} from "./names";
import type {Career,Club,Match,Player} from "./engine";

export type NewsCategory="Maç"|"Transfer"|"Sakatlık"|"Teknik direktör"|"Rekor"|"Kulüp"|"Basın"|"Taraftar";
export interface NewsItem {season:number;week:number;cat:NewsCategory;text:string}
export interface WorldState {milestones?:string[];recordSeason?:number;biggestWin?:number;streaks?:Record<number,number>}

export function coachName(club:Club,taken=new Set<string>()){
 return club.coach??uniqueName(club.id*7919+(club.coachSince??0)*31,"TUR",taken,.2).name;
}

/** Kulübün haftalık tahmini net geliri (yayın + sponsor + iç saha bileti − maaşlar). */
export function aiWeeklyNet(club:Club,squad:Player[],match:Match|undefined,c:Career){
 const top=squad.map(p=>p.ability).sort((a,b)=>b-a).slice(0,11);
 const level=top.reduce((s,v)=>s+v,0)/Math.max(1,top.length);
 const tv=squad.some(p=>p.ratingVersion)?Math.round(12000*2**((level-52)/7.2)):25000;
 const sponsor=Math.round(8000+Math.max(0,club.strength-40)*900);
 const gate=match&&match.home===club.id?matchVenue(c,match,60).gate:0;
 const wages=squad.reduce((s,p)=>s+weeklyWage(p),0);
 // Modellenmeyen işletme giderleri (personel, seyahat, altyapı, borç servisi) gelirin büyük kısmını tüketir;
 // kasada gelirin yaklaşık %22'si kalır. Böylece rakip bütçeleri sezonlar içinde şişmez.
 return Math.round(((match?tv:0)+sponsor+gate)*.22-wages*.6);
}

export interface WorldWeekResult {clubs:Club[];players:Player[];news:NewsItem[];state:WorldState;transfers:{player:string;playerId:number;from:number;to:number;fee:number}[]}

/**
 * c: haftası işlenmiş kariyer (c.week = oynanan hafta + 1). ownClub hariç tutulur.
 */
export function worldWeek(c:Career,state:WorldState,playedWeek:number,window:boolean,rng:()=>number):WorldWeekResult{
 const news:NewsItem[]=[];
 const add=(cat:NewsCategory,text:string)=>news.push({season:c.season,week:playedWeek,cat,text});
 const bySquad=new Map<number,Player[]>();
 for(const p of c.players)if(p.clubId>=0&&!p.retired){const l=bySquad.get(p.clubId)??[];l.push(p);bySquad.set(p.clubId,l);}
 const matches=c.fixtures[playedWeek]??[];
 const matchOf=new Map<number,Match>();
 for(const m of matches){matchOf.set(m.home,m);matchOf.set(m.away,m);}

 // 1) Rakip kulüp finansları.
 let clubs=c.clubs.map(club=>club.id===c.clubId?club:{...club,budget:club.budget+aiWeeklyNet(club,bySquad.get(club.id)??[],matchOf.get(club.id),c)});
 let players=c.players;
 const transfers:WorldWeekResult["transfers"]=[];

 // 2) Finansal karar: borç batağındaki kulüp transfer döneminde en değerli oyuncusunu satar.
 if(window){
  const troubled=clubs.filter(x=>x.id!==c.clubId&&x.budget<0).sort((a,b)=>a.budget-b.budget)[0];
  if(troubled&&rng()<.35){
   const squad=(bySquad.get(troubled.id)??[]).filter(p=>p.value>0).sort((a,b)=>b.value-a.value);
   const player=squad[0];
   const buyer=player&&squad.length>18?clubs.filter(x=>x.id!==c.clubId&&x.id!==troubled.id&&x.budget>player.value*1.5)
    .sort((a,b)=>Math.abs(a.strength-player.ability)-Math.abs(b.strength-player.ability))[0]:undefined;
   if(player&&buyer){
    const fee=Math.round(player.value*.85);
    players=players.map(p=>p.id===player.id?{...p,clubId:buyer.id,shirtNumber:undefined}:p);
    clubs=clubs.map(x=>x.id===buyer.id?{...x,budget:x.budget-fee}:x.id===troubled.id?{...x,budget:x.budget+fee}:x);
    transfers.push({player:player.name,playerId:player.id,from:troubled.id,to:buyer.id,fee});
    add("Transfer",`Mali sıkıntıdaki ${troubled.name}, ${player.name} oyuncusunu ${buyer.name} kulübüne ${Math.round(fee/1000).toLocaleString("tr-TR")} bin €'ya sattı.`);
   }
  }
 }

 // 3) Sezon içi teknik direktör değişikliği: ligin son üçünde, kötü gidişteki kulüpler.
 const ownLeague=c.clubs.find(x=>x.id===c.clubId)?.leagueId;
 const leagues=[...new Set(clubs.map(x=>x.leagueId))];
 const taken=new Set<string>(clubs.map(x=>x.coach??"").filter(Boolean));
 if(playedWeek>=7){
  for(const leagueId of leagues){
   const table=standings({...c,clubs},leagueId);
   if(table.length<6)continue;
   const bottom=table.slice(-3).map(r=>r.id).filter(id=>id!==c.clubId);
   for(const id of bottom){
    const club=clubs.find(x=>x.id===id)!;
    if(club.coachSince===c.season)continue;
    const lastFive=c.fixtures.slice(Math.max(0,playedWeek-4),playedWeek+1).flatMap(w=>w.filter(m=>(m.home===id||m.away===id)&&m.hg!==undefined));
    const losses=lastFive.filter(m=>(m.home===id?m.hg!<m.ag!:m.ag!<m.hg!)).length;
    if(losses<3||rng()>.12)continue;
    const old=coachName(club,taken);
    const plan=coachPlans[(coachPlans.indexOf((club.coachPlan??"Dengeli") as typeof coachPlans[number])+1+Math.floor(rng()*3))%coachPlans.length];
    const fresh=uniqueName(club.id*104729+c.season*131+playedWeek,"TUR",taken,.25).name;
    clubs=clubs.map(x=>x.id===id?{...x,coach:fresh,coachPlan:plan,coachSince:c.season}:x);
    if(leagueId===ownLeague||club.strength>=70)add("Teknik direktör",`${club.name}, ${old} ile yollarını ayırdı. Yeni teknik direktör ${fresh} (${plan} oyun anlayışı).`);
    break;
   }
  }
 }

 // 4) Rekorlar ve kilometre taşları (kullanıcının ligi).
 const milestones=new Set(state.recordSeason===c.season?state.milestones??[]:[]);
 let biggestWin=state.recordSeason===c.season?state.biggestWin??0:0;
 const streaks={...(state.recordSeason===c.season?state.streaks??{}:{})};
 const inLeague=(id:number)=>clubs.find(x=>x.id===id)?.leagueId===ownLeague;
 const name=(id:number)=>clubs.find(x=>x.id===id)?.name??"";
 for(const m of matches){
  if(m.hg===undefined||m.ag===undefined||!inLeague(m.home)||m.competition)continue;
  const gd=Math.abs(m.hg-m.ag);
  if(gd>=4&&gd>biggestWin){biggestWin=gd;add("Rekor",`Sezonun en farklı skoru: ${name(m.home)} ${m.hg}-${m.ag} ${name(m.away)}.`);}
  for(const [id,gf,ga] of [[m.home,m.hg,m.ag],[m.away,m.ag,m.hg]] as const){
   streaks[id]=gf>=ga?(streaks[id]??0)+1:0;
   const s=streaks[id];
   if(s>=10&&s%5===0&&!milestones.has(`seri-${id}-${s}`)){milestones.add(`seri-${id}-${s}`);add("Rekor",`${name(id)} ligde ${s} maçtır yenilmiyor.`);}
  }
 }
 const leaders=seasonLeaders(c.fixtures.slice(0,playedWeek+1)).slice(0,8);
 for(const row of leaders){
  const p=players.find(x=>x.id===row.playerId);
  if(!p||!inLeague(p.clubId))continue;
  for(const mark of [10,15,20,25,30])if(row.goals>=mark&&!milestones.has(`gol-${p.id}-${mark}`)){
   milestones.add(`gol-${p.id}-${mark}`);
   if(row.goals<mark+3)add("Rekor",`${p.name} (${name(p.clubId)}) sezonun ${mark}. golüne ulaştı.`);
  }
 }
 return {clubs,players,news,transfers,state:{recordSeason:c.season,milestones:[...milestones].slice(-300),biggestWin,streaks}};
}

/** Haftanın öne çıkan maç sonuçları (kullanıcının ligi): en çok gol atılan iki maç. */
export function resultNews(c:Career,week:number):NewsItem[]{
 const ownLeague=c.clubs.find(x=>x.id===c.clubId)?.leagueId;
 const name=(id:number)=>c.clubs.find(x=>x.id===id)?.name??"";
 return (c.fixtures[week]??[]).filter(m=>m.hg!==undefined&&!m.competition&&m.home!==c.clubId&&m.away!==c.clubId&&
  c.clubs.find(x=>x.id===m.home)?.leagueId===ownLeague)
  .sort((a,b)=>(b.hg!+b.ag!)-(a.hg!+a.ag!)).slice(0,2)
  .map(m=>({season:c.season,week,cat:"Maç" as const,text:`${name(m.home)} ${m.hg}-${m.ag} ${name(m.away)}`}));
}
