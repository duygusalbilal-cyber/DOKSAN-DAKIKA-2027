import {describe,expect,it} from "vitest";
import {newCareer,nextSeason} from "./engine";
import type {Career,Match} from "./engine";
import {advance,configure,management,reviewSeason,renew,selectLineup,sell,settleSeason,buy,listForTransfer,acceptJob} from "./management";
import type {ManagedCareer} from "./management";
import {weeklyWage} from "./playerRatings";
import {bookLedger,categorize,monthlyReports,seasonReport,evaluateBoardRequest} from "./finance";
import {pressEffect,pressQuestions} from "./press";
import type {PressContext} from "./press";
import {fanWeek,gateAfterSeasonTickets,seasonTicketSale} from "./fans";
import {boardWeek} from "./board";
import {backfill,emptyRecord,recordTrophies,recordWeek} from "./managerCareer";
import {worldWeek} from "./world";
import {classify,inboxCategories,pendingItems,sortInbox,syncInbox} from "./inbox";
import {holdPress,pressAvailable,pressQuestionsFor,requestFromBoard,sellSeasonTickets,skipPress,updateInbox,acceptOffer,moveToClub} from "./careerActions";

const lcg=(seed:number)=>()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
const setup=()=>{const c=newCareer("Hoca",0);return configure(c,{lineup:selectLineup(c,management(c))});};
const week=(c:ManagedCareer,seed:number)=>advance(configure(c,{lineup:selectLineup(c,management(c))}),lcg(seed));
const ownMatch=(c:Career,w:number)=>c.fixtures[w]?.find(x=>x.home===c.clubId||x.away===c.clubId);

describe("Aşama 5 · finans",()=>{
 it("hareketler kategorilere ayrılır; eski etiketler de doğru kategoriye düşer",()=>{
  expect(categorize({label:"Bilet geliri",amount:5})).toBe("bilet");
  expect(categorize({label:"Kombine geliri",amount:5})).toBe("kombine");
  expect(categorize({label:"Maaş giderleri",amount:-5})).toBe("maas");
  expect(categorize({label:"X bonservis taksiti",amount:-5})).toBe("borc");
  expect(categorize({label:"X peşin ödeme, imza ve menajer gideri",amount:-5})).toBe("transfer");
  expect(categorize({label:"X satış geliri",amount:5})).toBe("satis");
  expect(categorize({label:"Stadyum yatırımı",amount:-5})).toBe("stadyum");
  expect(categorize({label:"Galibiyet primi",amount:5})).toBe("odul");
 });
 it("haftalık kasa değişimi finans kayıtlarıyla birebir aynı; aylık ve yıllık rapor tutarlı",()=>{
  let c=setup();
  for(let w=0;w<6;w++){
   const before=c.clubs.find(x=>x.id===0)!.budget;
   const next=week(c,w+3);
   const lines=management(next).ledger.filter(l=>l.season===c.season&&l.week===c.week);
   expect(lines.reduce((s,l)=>s+l.amount,0)).toBe(next.clubs.find(x=>x.id===0)!.budget-before);
   c=next;
  }
  const m=management(c);
  const months=monthlyReports(m.financeBook);
  expect(months.length).toBeGreaterThan(0);
  expect(months.reduce((s,x)=>s+x.net,0)).toBe(seasonReport(m.financeBook,c.season).net);
  expect(seasonReport(m.financeBook,c.season).net).toBe(m.ledger.filter(l=>l.season===c.season).reduce((s,l)=>s+l.amount,0));
 });
 it("Aşama 5 öncesi hareketler önceki kayıt sayılır, bu haftanınkiler deftere girer",()=>{
  const r=bookLedger([{label:"Bilet geliri",amount:10},{label:"Maaş giderleri",amount:-4}],undefined,2026,3,34,true);
  expect(r.ledger.every(l=>l.legacy)).toBe(true);
  expect(Object.keys(r.book)).toHaveLength(0);
  const old=setup();
  const legacy=configure(old,{ledger:[{label:"Eski gelir",amount:999}]});
  const next=week(legacy,4);
  const m=management(next);
  expect(m.ledger.find(l=>l.label==="Eski gelir")?.legacy).toBe(true);
  expect(seasonReport(m.financeBook,next.season).totalIncome).toBeGreaterThan(0);
 });
 it("yönetim bütçeleri transfer ve maaşı sınırlar; satıştan yarısı bütçeye döner",()=>{
  let c=week(setup(),5);
  const m=management(c);
  expect(m.budgetSeason).toBe(c.season);
  const target=c.players.find(p=>p.clubId===1&&p.value>0)!;
  const tight=configure(c,{transferBudget:1000});
  expect(()=>buy(tight,target.id)).toThrow(/transfer bütçesi/);
  const own=c.players.find(p=>p.clubId===0)!;
  expect(()=>renew(configure(c,{wageBudget:1}),own.id,Math.max(m.contracts?.[own.id]?.wage??0,weeklyWage(own))*2,2)).toThrow(/maaş bütçesi/);
  const seller=c.players.filter(p=>p.clubId===0).sort((a,b)=>b.value-a.value)[3];
  c=listForTransfer(c,seller.id);
  const before=management(c).transferBudget!;
  const sold=sell(c,seller.id);
  expect(management(sold).transferBudget).toBe(before+Math.round(Math.max(10000,Math.round(seller.value*.85))*.5));
 });
 it("yönetim talepleri sezonda bir kez; reddedilen talep güveni düşürür; tesis projesi zamanla tamamlanır",()=>{
  expect(evaluateBoardRequest("transfer",{board:40,balance:5e6,transferBudget:1e6,wageBudget:1e5,wages:9e4,recentNet:0,stadiumLevel:0,trainingLevel:0,capacity:2e4}).ok).toBe(false);
  let c=week(setup(),6);
  const low=configure(c,{board:30});
  const refused=requestFromBoard(low,"transfer");
  expect(management(refused).board).toBe(28);
  expect(()=>requestFromBoard(refused,"transfer")).toThrow(/bu sezon/);
  c=configure(c,{board:80,transferBudget:0});
  c={...c,clubs:c.clubs.map(x=>x.id===0?{...x,budget:5_000_000}:x)};
  c=requestFromBoard(c,"tesis");
  const m=management(c);
  expect(m.boardProjects).toHaveLength(1);
  const level=m.trainingUpgrade??0;
  for(let w=0;w<8;w++)c=week(c,30+w);
  expect(management(c).trainingUpgrade).toBe(level+1);
  expect(management(c).boardProjects).toHaveLength(0);
 },60000);
});

const ctx=(patch:Partial<PressContext>={}):PressContext=>({kind:"sonra",opponent:"Rakip",result:1,score:"2-1",derby:false,injured:[],objective:"Ligde kalmak",
 position:8,target:12,board:60,formation:"4-4-2",form:0,seed:3,...patch});
describe("Aşama 5 · basın",()=>{
 it("sorular duruma göre seçilir: derbi, hakem, transfer söylentisi, oyuncu",()=>{
  const q=pressQuestions(ctx({derby:true,refereeIssue:"penaltı kararı",rumor:{id:4,name:"Ali",club:"X"}}));
  expect(q).toHaveLength(3);
  expect(q.map(x=>x.topic)).toEqual(["performans","derbi","hakem"]);
  const q2=pressQuestions(ctx({kind:"once",result:undefined,rumor:{id:4,name:"Ali",club:"X"}}));
  expect(q2.map(x=>x.topic)).toContain("transfer");
  expect(pressQuestions(ctx({result:-2,score:"0-2"}))[0].text).toMatch(/kaybettiniz/);
 });
 it("etkiler sınırlıdır ve hiçbir cevap her ölçütte en iyi değildir",()=>{
  for(const q of pressQuestions(ctx({derby:true,refereeIssue:"VAR incelemesi",star:{id:1,name:"Y",rating:8}}))){
   for(const a of q.answers){
    const vals=Object.values(a.effect);
    expect(vals.every(v=>Math.abs(v)<=6)).toBe(true);
   }
   const positives=q.answers.map(a=>(a.effect.morale??0)+(a.effect.fans??0)+(a.effect.board??0)+(a.effect.reputation??0)-(a.effect.pressure??0));
   expect(Math.max(...positives)-Math.min(...positives)).toBeLessThan(10);
  }
  const qs=pressQuestions(ctx());
  const all=Object.fromEntries(qs.map(q=>[q.id,q.answers[0].id]));
  const e=pressEffect(qs,all);
  expect(Math.abs(e.morale)).toBeLessThanOrEqual(8);
  expect(()=>pressEffect(qs,{})).toThrow();
 });
 it("maç öncesi ve sonrası toplantı birer kez yapılır, etkiler kayda geçer",()=>{
  let c=setup();
  expect(pressAvailable(c,"once")).toBe(!!ownMatch(c,0));
  const q=pressQuestionsFor(c,"once");
  const answers=Object.fromEntries(q.map(x=>[x.id,x.answers[0].id]));
  const held=holdPress(c,"once",answers);
  expect(pressAvailable(held,"once")).toBe(false);
  expect(()=>holdPress(held,"once",answers)).toThrow();
  expect(management(held).pressLog?.[0].lines).toHaveLength(3);
  expect(management(held).worldNews?.[0].cat).toBe("Basın");
  c=week(held,8);
  if(ownMatch(c,0)){
   expect(pressAvailable(c,"sonra")).toBe(true);
   const skipped=skipPress(c,"sonra");
   expect(management(skipped).reputation).toBe(Math.max(0,(management(c).reputation??30)-2));
  }
 });
});

describe("Aşama 5 · taraftar",()=>{
 it("güçlü rakibi yenmek daha çok sevindirir; derbi etkisi iki katı; yıldız transferi heyecan yaratır",()=>{
  const base={fans:60,result:1,goalDiff:1,derby:false,nextDerby:false,opponentRatio:1,home:true,position:5,target:5,week:3};
  const normal=fanWeek({},base).fans, strong=fanWeek({},{...base,opponentRatio:1.2}).fans, derby=fanWeek({},{...base,derby:true}).fans;
  expect(strong).toBeGreaterThan(normal);
  expect(derby-60).toBe((normal-60)*2);
  const hype=fanWeek({},{...base,starSigning:"Yıldız"});
  expect(hype.state.hype).toBeGreaterThan(20);
  expect(hype.news[0]).toMatch(/Yıldız/);
 });
 it("kötü seride protesto mesajı bir kez verilir; kombine sahipleri bilet ödemez",()=>{
  let s:import("./fans").FanState={streak:-2};let fans=33;const all:string[]=[];
  for(let w=0;w<3;w++){const r=fanWeek(s,{fans,result:-1,goalDiff:-1,derby:false,nextDerby:false,opponentRatio:1,home:true,position:15,target:10,week:10+w});s=r.state;fans=r.fans;all.push(...r.news);}
  expect(all.filter(t=>t.includes("protesto")).length).toBe(1);
  expect(gateAfterSeasonTickets(100000,20000,5000)).toBe(75000);
  const sale=seasonTicketSale(30000,80,50,70);
  expect(sale.sold).toBeGreaterThan(seasonTicketSale(30000,30,50,70).sold);
  let c=setup();
  c=sellSeasonTickets(c);
  expect(management(c).fanState?.seasonTickets).toBeGreaterThan(0);
  expect(()=>sellSeasonTickets(c)).toThrow();
 });
});

describe("Aşama 5 · yönetim ve teknik direktör kariyeri",()=>{
 it("düşük güvende önce uyarı, süre dolunca görevden alma",()=>{
  let st={};let board=32;let sacked=false;const news:string[]=[];
  for(let w=10;w<20&&!sacked;w++){
   const r=boardWeek(st,{board,result:-1,opponentRatio:1,position:18,target:12,week:w,seasonWeek:w,season:2026,balance:1e6,weeklyNet:0,fans:40,pressure:50});
   st=r.state;board=r.board;sacked=r.sacked;news.push(...r.news);
  }
  expect(news.some(t=>t.startsWith("Yönetim uyarısı"))).toBe(true);
  expect(sacked).toBe(true);
 });
 it("kayıt aynı haftayı iki kez saymaz; en farklı skorlar ve derbi tutulur",()=>{
  const c=setup();
  const m:Match={home:0,away:1,hg:5,ag:0};
  const w={...c,fixtures:[[m],[{home:2,away:0,hg:3,ag:0}]],clubs:c.clubs.map(x=>x.id<=1?{...x,city:"İstanbul"}:x)};
  let r=recordWeek(emptyRecord(w),{...w,week:0},"4-4-2");
  r=recordWeek(r,{...w,week:0},"4-4-2");
  expect(r.p).toBe(1);
  expect(r.derby.w).toBe(1);
  r=recordWeek(r,{...w,week:1},"4-3-3");
  expect(r.biggestWin?.gf).toBe(5);
  expect(r.biggestLoss?.ga).toBe(3);
  expect(r.history[0].p).toBe(2);
  expect(backfill({...w,week:2},"4-4-2").p).toBe(2);
 });
 it("haftalık ilerleme kariyer kaydı, sözleşme, haber ve gelen kutusu üretir",()=>{
  let c=setup();
  for(let w=0;w<4;w++)c=week(c,40+w);
  const m=management(c);
  const played=c.fixtures.slice(0,4).filter(f=>f.some(x=>x.home===0||x.away===0)).length;
  expect(m.career?.p).toBe(played);
  expect(m.managerContract?.wage).toBeGreaterThan(0);
  expect(m.worldNews?.some(n=>n.cat==="Maç")).toBe(true);
  expect(m.inbox?.length).toBeGreaterThan(0);
  expect(m.ledger.some(l=>l.label==="Teknik direktör maaşı")).toBe(true);
 });
 it("kulüp değişince dünya, geçmiş ve kayıt korunur",()=>{
  let c=setup();
  for(let w=0;w<3;w++)c=week(c,50+w);
  const record=management(c).career!;
  const moved=moveToClub(c,3,"Başka kulübe geçti");
  const m=management(moved);
  expect(moved.clubId).toBe(3);
  expect(moved.players).toBe(c.players);
  expect(m.career?.history).toHaveLength(2);
  expect(m.career?.history[0].left).toBe("Başka kulübe geçti");
  expect(m.career?.p).toBe(record.p);
  const next=week(moved,60);
  expect(management(next).career?.history[1].p).toBeLessThanOrEqual(1);
 });
 it("başarılı sezon sonunda sözleşme teklifi; kabul edilince sözleşme güncellenir; kupa kayda geçer",()=>{
  let c=setup();
  c={...c,week:c.fixtures.length};
  c=configure(c,{managerContract:{wage:10000,until:c.season+1},objective:{season:c.season,target:20,label:"Ligde kalmak",teams:18},board:60});
  const reviewed=reviewSeason(c);
  const offer=management(reviewed).careerOffers?.find(o=>o.kind==="sözleşme");
  expect(offer).toBeDefined();
  const signed=acceptOffer(reviewed,offer!.id);
  expect(management(signed).managerContract).toEqual({wage:offer!.wage,until:offer!.until});
  const archived={...signed,seasonArchive:[{season:c.season,champions:[{competition:"Kupa",clubId:0}],leaders:[],fixtures:[]}]};
  const r=recordTrophies(emptyRecord(archived),archived);
  expect(r.trophies[0].competition).toBe("Kupa");
  expect(recordTrophies(r,archived).trophies).toHaveLength(1);
 });
 it("sona eren sözleşme düşük güvende uzatılmaz ve iş teklifleri gelir",()=>{
  let c=setup();
  c={...c,week:c.fixtures.length};
  c=configure(c,{managerContract:{wage:10000,until:c.season},objective:{season:c.season,target:1,label:"Lig şampiyonluğu",teams:18},board:50});
  const r=reviewSeason(c);
  const m=management(r);
  expect(m.unemployed).toBe(true);
  expect(m.jobOffers?.length).toBeGreaterThan(0);
  const hired=acceptJob(r,m.jobOffers![0]);
  expect(management(hired).unemployed).toBeFalsy();
 });
});

describe("Aşama 5 · dinamik dünya",()=>{
 it("kötü giden kulüp teknik direktör değiştirir; rakip finansları makul değişir",()=>{
  let c=setup();
  for(let w=0;w<10;w++)c=week(c,70+w);
  const before=new Map(c.clubs.map(x=>[x.id,x.budget]));
  // Ligin son sıradaki kulübüne arka arkaya mağlubiyet yaz.
  const loser=c.clubs.find(x=>x.id===5)!;
  const fixtures=c.fixtures.map((wk,i)=>i<10?wk.map(m=>m.home===5?{...m,hg:0,ag:4}:m.away===5?{...m,hg:4,ag:0}:m):wk);
  let changed=false;
  for(let seed=1;seed<40&&!changed;seed++){
   const r=worldWeek({...c,fixtures,week:10},{},9,false,lcg(seed));
   changed=r.clubs.find(x=>x.id===loser.id)!.coachSince===c.season;
   if(changed)expect(r.news.some(n=>n.cat==="Teknik direktör")).toBe(true);
   for(const x of r.clubs)if(x.id!==0)expect(Math.abs(x.budget-before.get(x.id)!)).toBeLessThan(500000);
  }
  expect(changed).toBe(true);
 });
 it("mali sıkıntıdaki kulüp transfer döneminde oyuncu satar",()=>{
  const c=setup();
  const poor={...c,clubs:c.clubs.map(x=>x.id===4?{...x,budget:-5_000_000}:x.id!==0?{...x,budget:50_000_000}:x)};
  let sold=false;
  for(let seed=1;seed<30&&!sold;seed++){const r=worldWeek(poor,{},0,true,lcg(seed));sold=r.transfers.some(t=>t.from===4);}
  expect(sold).toBe(true);
 });
 it("rekor haberleri tekrar edilmez",()=>{
  const c=setup();
  const f=c.fixtures.map((wk,i)=>i===0?wk.map((m,j)=>j===0?{...m,hg:6,ag:0}:{...m,hg:1,ag:1}):wk);
  const a=worldWeek({...c,fixtures:f},{},0,false,lcg(1));
  expect(a.news.some(n=>n.cat==="Rekor")).toBe(true);
  const b=worldWeek({...c,fixtures:f},a.state,0,false,lcg(1));
  expect(b.news.some(n=>n.cat==="Rekor"&&n.text.includes("en farklı"))).toBe(false);
 });
});

describe("Aşama 5 · gelen kutusu",()=>{
 it("12 kategori; önemli/kritik mesajlar ayrılır; aynı olay tekrarlanmaz",()=>{
  expect(inboxCategories).toHaveLength(12);
  expect(classify("İş teklifi · X kulübü").priority).toBe(2);
  expect(classify("Sağlık ekibi · Ali: kas sakatlığı").cat).toBe("Sakatlık");
  expect(classify("Oyuncu talebi · Ali forma istiyor").cat).toBe("Oyuncu görüşmesi");
  expect(classify("Sözleşme uyarısı · Ali sezon sonunda serbest kalacak").cat).toBe("Sözleşme");
  let inbox=syncInbox([],["Oyuncu talebi · A forma istiyor"],2026,1,1,false);
  inbox=syncInbox(inbox,["Oyuncu talebi · A forma istiyor","Yeni mesaj"],2026,3,3,false);
  expect(inbox.filter(i=>i.text.startsWith("Oyuncu talebi"))).toHaveLength(1);
  inbox=syncInbox(inbox,["Oyuncu talebi · A forma istiyor"],2026,12,12,false);
  expect(inbox.filter(i=>i.text.startsWith("Oyuncu talebi"))).toHaveLength(2);
  const sorted=sortInbox([{id:"a",season:2026,week:5,cat:"Finans",priority:0,text:"a"},{id:"b",season:2026,week:1,cat:"Yönetim",priority:2,text:"b"}]);
  expect(sorted[0].id).toBe("b");
 });
 it("eski haberler okunmuş aktarılır; okundu/arşiv işlemleri kaydedilir",()=>{
  let c=configure(setup(),{news:["Eski haber 1","Eski haber 2"]});
  c=week(c,90);
  const m=management(c);
  expect(m.inbox?.filter(i=>i.text.startsWith("Eski haber")).every(i=>i.read)).toBe(true);
  const target=m.inbox!.find(i=>!i.read)!;
  const read=updateInbox(c,[target.id],{read:true,archived:true});
  expect(management(read).inbox!.find(i=>i.id===target.id)).toMatchObject({read:true,archived:true});
  const withPending=configure(read,{news:["Hafta içi yeni transfer haberi",...management(read).news]});
  const pending=pendingItems(management(withPending).inbox,management(withPending).news,c.season,c.week);
  expect(pending).toHaveLength(1);
  const promoted=updateInbox(withPending,[pending[0].id],{read:true});
  expect(management(promoted).inbox!.some(i=>i.text==="Hafta içi yeni transfer haberi"&&i.read)).toBe(true);
 });
});

describe("Aşama 5 · eski kayıt uyumu",()=>{
 it("Aşama 5 alanları olmayan kayıt bütün sezonu ve sezon geçişini hatasız tamamlar",()=>{
  let c=setup() as ManagedCareer;
  const m=management(c) as unknown as Record<string,unknown>;
  for(const k of ["financeBook","inbox","career","boardState","fanState","worldNews","managerContract","budgetSeason"])delete m[k];
  c={...c,management:{...(m as unknown as ReturnType<typeof management>),ledger:[{label:"Bilet geliri",amount:1000},{label:"Maaş giderleri",amount:-500}]}};
  let guard=0;
  while(c.week<c.fixtures.length&&!management(c).unemployed&&guard++<60)c=week(c,200+guard);
  if(!management(c).unemployed){
   const next=settleSeason(nextSeason(reviewSeason(c)));
   expect(next.season).toBe(c.season+1);
   expect(management(next).reviews?.length).toBe(1);
  }
  expect(management(c).career?.p).toBeGreaterThan(0);
 },120000);
});
