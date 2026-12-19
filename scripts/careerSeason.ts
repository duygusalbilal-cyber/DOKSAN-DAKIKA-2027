/**
 * Kariyer sezonu denetimi (Aşama 5): gerçek verili bir kariyeri haftalık ilerletip finans, taraftar,
 * yönetim, dünya ve gelen kutusu göstergelerini raporlar.
 * Kullanım: npx vite-node scripts/careerSeason.ts  (CAREER_CLUB=kulüp sırası, CAREER_SEASONS=sezon sayısı)
 */
import {sourceDatabase} from "../src/database";
import {createRealCareer} from "../src/realCareer";
import {nextSeason} from "../src/engine";
import {advance,configure,management,reviewSeason,selectLineup,settleSeason} from "../src/management";
import type {ManagedCareer} from "../src/management";
import {monthlyReports,seasonReport,categoryLabels} from "../src/finance";

const db=sourceDatabase();
const league=db.leagues.find(l=>l.id===(process.env.ENGINE_LEAGUE??"TUR-SL"))!;
const clubs=db.clubs.filter(c=>c.leagueId===league.id);
const pick=clubs[+(process.env.CAREER_CLUB??"0")%clubs.length];
let c=createRealCareer(db,"Denetim",league.id,pick.id) as ManagedCareer;
c=configure(c,{lineup:selectLineup(c,management(c))});
let s=11>>>0;const rng=()=>((s=(Math.imul(s,1664525)+1013904223)>>>0)/4294967296);
const aiStart=new Map(c.clubs.map(x=>[x.id,x.budget]));
const start=c.clubs.find(x=>x.id===c.clubId)!.budget;
const t0=Date.now();let weeks=0;
for(let season=0;season<+(process.env.CAREER_SEASONS??"1");season++){
 while(c.week<c.fixtures.length){
  if(management(c).unemployed){console.log("İşsiz kaldı, hafta",c.week);break;}
  c=configure(c,{lineup:selectLineup(c,management(c))});
  c=advance(c,rng);weeks++;
 }
 if(management(c).unemployed)break;
 const m=management(c);
 const club=c.clubs.find(x=>x.id===c.clubId)!;
 const rep=seasonReport(m.financeBook,c.season);
 console.log(`\n== ${c.season} · ${club.name} · bakiye ${start.toLocaleString("tr-TR")} → ${club.budget.toLocaleString("tr-TR")}`);
 console.log("Gelirler:",Object.entries(rep.income).map(([k,v])=>`${categoryLabels[k as keyof typeof categoryLabels]} ${Math.round(v!/1000)}k`).join(", "));
 console.log("Giderler:",Object.entries(rep.expense).map(([k,v])=>`${categoryLabels[k as keyof typeof categoryLabels]} ${Math.round(v!/1000)}k`).join(", "));
 console.log("Net:",Math.round(rep.net/1000)+"k","· ay sayısı",monthlyReports(m.financeBook).length);
 console.log("Taraftar",m.fans,"yönetim",m.board,"itibar",m.reputation,"doluluk",m.fanState?.occupancy?.toFixed(2),"forma/hafta",m.fanState?.shirtWeek);
 console.log("Kayıt",m.career&&`${m.career.p}m ${m.career.w}G ${m.career.d}B ${m.career.l}M`,"bütçe",m.transferBudget,m.wageBudget);
 console.log("Dünya haberleri",m.worldNews?.length,"· kategoriler",[...new Set(m.worldNews?.map(n=>n.cat))].join(","));
 console.log("Gelen kutusu",m.inbox?.length,"okunmamış",m.inbox?.filter(i=>!i.read).length,"kritik",m.inbox?.filter(i=>i.priority===2).length);
 const ai=c.clubs.filter(x=>x.id!==c.clubId&&x.leagueId===league.id).map(x=>x.budget-(aiStart.get(x.id)??0));
 console.log("Rakip bütçe değişimi (ort/min/max, bin €):",Math.round(ai.reduce((a,b)=>a+b,0)/ai.length/1000),Math.round(Math.min(...ai)/1000),Math.round(Math.max(...ai)/1000));
 console.log("TD değişiklikleri:",m.worldNews?.filter(n=>n.cat==="Teknik direktör").map(n=>n.text).slice(0,5));
 console.log("Rekor:",m.worldNews?.filter(n=>n.cat==="Rekor").map(n=>n.text).slice(0,4));
 console.log("Hafta başına ms:",Math.round((Date.now()-t0)/Math.max(1,weeks)));
 c=settleSeason(nextSeason(reviewSeason(c)));
 console.log("Sezon sonu:",management(c).news.slice(0,6));
}
