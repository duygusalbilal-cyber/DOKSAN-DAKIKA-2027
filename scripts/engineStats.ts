/**
 * Maç motoru kalibrasyon aracı.
 * Kullanım: npx vite-node scripts/engineStats.ts [maç sayısı]
 * Gerçek Süper Lig kadrolarıyla canlı maç motorunu (tick) binlerce kez oynatır ve
 * gol, şut, isabet, kurtarış, penaltı, kart, sakatlık ve skor dağılımlarını raporlar.
 */
import {sourceDatabase} from "../src/database";
import {createRealCareer} from "../src/realCareer";
import {startLive,tick,matchOver} from "../src/liveMatch";
import {squadStrength} from "../src/engine";
import type {Career,Match} from "../src/engine";

export function engineStats(count=2000,seed=7,leagueId=process.env.ENGINE_LEAGUE??"TUR-SL"){
  const db=sourceDatabase();
  const league=db.leagues.find(l=>l.id===leagueId)!;
  const club=db.clubs.find(c=>c.leagueId===league.id)!;
  // Yönetilen kulübü olmayan tarafsız bir kariyer: her iki takım da yapay zekâ ile oynar.
  const base=createRealCareer(db,"Test",league.id,club.id) as Career;
  const career:Career={...base,clubId:-999 as number,clubs:base.clubs};
  const ids=base.clubs.filter(c=>c.leagueId===league.id).map(c=>c.id);
  let state=seed>>>0;
  const rng=()=>((state=(Math.imul(state,1664525)+1013904223)>>>0)/4294967296);
  const t={matches:0,goals:0,home:0,away:0,draws:0,homeWins:0,shots:0,target:0,saves:0,xg:0,pens:0,penGoals:0,yellow:0,red:0,inj:0,fouls:0,
    after:0,stoppage:0,big:0,favWins:0,favMatches:0,corners:0,offside:0,blockedShots:0,posts:0,cond:0,vars:0,disallowed:0};
  const scores=new Map<string,number>();
  const totals=new Map<number,number>();
  const strength=new Map(ids.map(id=>[id,squadStrength(career,id)]));
  for(let i=0;i<count;i++){
    const h=ids[Math.floor(rng()*ids.length)];
    let a=ids[Math.floor(rng()*ids.length)];
    if(a===h)a=ids[(ids.indexOf(h)+1)%ids.length];
    const m:Match={home:h,away:a,competition:league.id};
    let live=startLive();
    while(!matchOver(live))live=tick(live,career,m,50,50,rng);
    const [hg,ag]=live.score;
    t.matches++;t.goals+=hg+ag;t.home+=hg;t.away+=ag;
    if(hg>ag)t.homeWins++;else if(hg===ag)t.draws++;
    t.shots+=live.shots[0]+live.shots[1];t.target+=live.target[0]+live.target[1];t.xg+=live.xg[0]+live.xg[1];
    for(const e of live.timeline){
      if(e.kind==="save")t.saves++;
      if(e.kind==="penalty")t.penGoals++;
      if(e.kind==="yellow")t.yellow++;
      if(e.kind==="red")t.red++;
      if(e.kind==="injury")t.inj++;
      if(e.kind==="corner")t.corners++;
      if(e.kind==="offside")t.offside++;
      if(e.minute>(live.endMinute??90))t.after++;
    }
    t.pens+=(live.penaltiesAwarded?.[0]??0)+(live.penaltiesAwarded?.[1]??0);
    t.blockedShots+=(live.blocked?.[0]??0)+(live.blocked?.[1]??0);t.posts+=(live.woodwork?.[0]??0)+(live.woodwork?.[1]??0);
    const cond=Object.values(live.condition??{});t.cond+=cond.reduce((a,b)=>a+b,0)/Math.max(1,cond.length);
    t.fouls+=live.fouls[0]+live.fouls[1];t.vars+=live.varReviews??0;t.disallowed+=(live.disallowed?.[0]??0)+(live.disallowed?.[1]??0);
    t.stoppage+=(live.endMinute??90)-90;
    if(hg+ag>=7)t.big++;
    const diff=(strength.get(h)??0)-(strength.get(a)??0);
    if(Math.abs(diff)>=6){t.favMatches++;if((diff>0&&hg>ag)||(diff<0&&ag>hg))t.favWins++;}
    const key=`${Math.min(hg,5)}-${Math.min(ag,5)}`;scores.set(key,(scores.get(key)??0)+1);
    totals.set(hg+ag,(totals.get(hg+ag)??0)+1);
  }
  const n=t.matches;
  return {
    "Maç":n,
    "Gol/maç":+(t.goals/n).toFixed(2),
    "Ev sahibi gol":+(t.home/n).toFixed(2),"Deplasman gol":+(t.away/n).toFixed(2),
    "Ev galibiyeti %":+(100*t.homeWins/n).toFixed(1),"Beraberlik %":+(100*t.draws/n).toFixed(1),
    "Şut/maç":+(t.shots/n).toFixed(1),"İsabetli şut/maç":+(t.target/n).toFixed(1),
    "Gol/şut %":+(100*t.goals/t.shots).toFixed(1),"Gol/isabetli %":+(100*t.goals/t.target).toFixed(1),
    "xG/maç":+(t.xg/n).toFixed(2),"Kurtarış/maç":+(t.saves/n).toFixed(1),
    "Kurtarış oranı %":+(100*t.saves/Math.max(1,t.target)).toFixed(1),"Kaleci gol yeme (isabetliden) %":+(100*t.goals/Math.max(1,t.target)).toFixed(1),
    "Penaltı verildi/maç":+(t.pens/n).toFixed(3),"Penaltı golü/maç":+(t.penGoals/n).toFixed(3),
    "Faul/maç":+(t.fouls/n).toFixed(1),"Sarı/maç":+(t.yellow/n).toFixed(2),"Kırmızı/maç":+(t.red/n).toFixed(3),
    "Sakatlık/maç":+(t.inj/n).toFixed(3),"Korner/maç":+(t.corners/n).toFixed(1),"Ofsayt/maç":+(t.offside/n).toFixed(1),
    "Blok/maç":+(t.blockedShots/n).toFixed(1),"Direk/maç":+(t.posts/n).toFixed(2),"Maç sonu ort. kondisyon":+(t.cond/n).toFixed(1),
    "Uzatma (dk)":+(t.stoppage/n).toFixed(1),"Bitiş sonrası olay":t.after,"VAR incelemesi/maç":+(t.vars/n).toFixed(2),"İptal edilen gol/maç":+(t.disallowed/n).toFixed(3),
    "7+ gollü maç %":+(100*t.big/n).toFixed(2),
    "Favori galibiyeti % (fark≥6)":t.favMatches?+(100*t.favWins/t.favMatches).toFixed(1):0,
    "Toplam gol dağılımı":Object.fromEntries([...totals].sort((a,b)=>a[0]-b[0]).map(([k,v])=>[k,+(100*v/n).toFixed(1)])),
    "En sık skorlar":[...scores].sort((a,b)=>b[1]-a[1]).slice(0,8).map(([k,v])=>`${k}: %${(100*v/n).toFixed(1)}`)
  };
}

const arg=Number(process.env.ENGINE_STATS);
if(process.env.ENGINE_STATS)console.log(JSON.stringify(engineStats(Number.isFinite(arg)&&arg>0?arg:2000),null,1));
