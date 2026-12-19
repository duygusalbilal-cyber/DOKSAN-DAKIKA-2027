import {describe,expect,it} from "vitest";
import {newCareer} from "./engine";
import type {Career} from "./engine";
import type {ManagedCareer} from "./management";
import {advance,academyIntake,configure,loanOutYouth,management,selectLineup,settleSeason,unavailable,transferWindow} from "./management";
import {scheduleLoad,trainWeek,weekSchedule,defaultSchedule} from "./training";
import {trainingLoad} from "./development";
import {createInjury,healWeek,reinjuryChance} from "./health";
import {personalityOf,developmentFactor} from "./personality";
import {relationsWeek,squadStatus,talkToPlayer,teamTalk} from "./relations";
import {contractYear,estimate,fullReport,knowledgeOf,scoutWeek} from "./scouting";
import {growthCurve,intakeQuality,youthWeek} from "./youth";
import {applyExtras,clubOfferValue,playingTimeEffect,sellOnDue} from "./negotiation";
import {attributesFor} from "./playerRatings";

const lcg=(seed:number)=>()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
function setup(patch:Parameters<typeof configure>[1]={}){
  const base=newCareer("A",0);
  return configure(base,{lineup:selectLineup(base,management(base)),...patch}) as Career;
}

describe("Aşama 4 · antrenman",()=>{
  it("eski takvim dönüştürülür; yoğunluk yükü artırır",()=>{
    expect(weekSchedule({trainingDays:["Dinlenme","Kondisyon","Taktik","Duran top","Taktik","Dinlenme","Rehabilitasyon"]})[1].type).toBe("Genel kondisyon");
    const easy=scheduleLoad(defaultSchedule), hard=scheduleLoad(defaultSchedule.map(s=>({...s,intensity:"Çok yüksek" as const})));
    expect(hard.intensity).toBeGreaterThan(easy.intensity);
    const c=setup();const p=c.players.find(x=>x.clubId===0)!;
    expect(trainingLoad({schedule:defaultSchedule},p).intensity).toBe(easy.intensity);
  });
  it("antrenman özellikleri sınırlı geliştirir, mevki programı tamamlanınca alternatif mevki eklenir",()=>{
    const c=setup();const squad=c.players.filter(p=>p.clubId===0);
    const young=squad.slice().sort((a,b)=>a.age-b.age)[0];
    let players=squad, programs:Record<number,{kind:"mevki";target:string;progress?:number}>={[young.id]:{kind:"mevki",target:young.position==="KL"?"KL":"DOS"}};
    const schedule=defaultSchedule.map(s=>s.type==="Dinlenme"?s:{...s,type:"Bitiricilik" as const});
    let state={cohesion:60,familiarity:50};
    for(let w=0;w<30;w++){const r=trainWeek(players,schedule,programs,{coach:2,facilities:3,intensity:0,minutes:()=>90,injured:()=>false},state);players=r.players;programs=r.programs as typeof programs;state={cohesion:r.cohesion,familiarity:r.familiarity};}
    const after=players.find(p=>p.id===young.id)!;
    if(young.position!=="KL")expect(after.altPositions).toContain("DOS");
    expect(Object.values(after.trained??{}).every(v=>v<=8)).toBe(true);
    expect(attributesFor(after).finishing).toBeGreaterThanOrEqual(attributesFor(young).finishing);
  });
  it("haftalık ilerlemede rapor, uyum ve taktik alışkanlık üretilir; diziliş değişince alışkanlık düşer",()=>{
    let c=setup();
    c=advance(c,lcg(1));
    const m=management(c);
    expect(m.trainingReport?.lines.length).toBeGreaterThan(0);
    expect(m.cohesion).toBeGreaterThan(0);
    const fam=m.familiarity!.value;
    const changed=advance(configure(c,{formation:"3-5-2",lineup:selectLineup(c,{...m,formation:"3-5-2"})}) as Career,lcg(2));
    expect(management(changed).familiarity!.value).toBeLessThan(fam);
  });
});

describe("Aşama 4 · sağlık merkezi",()=>{
  it("sakatlık türü ve süresi; fizyoterapist süreyi kısaltır; iyileşme haftalık",()=>{
    const avg=(physio:number)=>{let t=0;for(let i=0;i<400;i++)t+=createInjury(lcg(i+1),{contact:true,physio,fatigue:0}).weeks;return t/400;};
    expect(avg(3)).toBeLessThan(avg(0)*.98);
    expect(createInjury(lcg(5),{contact:false,physio:0,fatigue:10}).type.length).toBeGreaterThan(0);
    expect(healWeek(3,0,()=>.9)).toBe(2);
    expect(reinjuryChance(90,0)).toBeLessThan(1);
  });
  it("son haftasındaki sakat oyuncu erken dönüşle oynatılabilir",()=>{
    const c=setup();const m=management(c);const id=m.lineup[3];
    expect(unavailable({...m,injuries:{[id]:1}},id)).toBe(true);
    expect(unavailable({...m,injuries:{[id]:1},earlyReturn:[id]},id)).toBe(false);
    expect(unavailable({...m,injuries:{[id]:3},earlyReturn:[id]},id)).toBe(true);
  });
});

describe("Aşama 4 · kişilik ve oyuncu ilişkileri",()=>{
  it("kişilik kararlıdır ve 1–20 aralığındadır; gelişimi etkiler",()=>{
    const c=setup();const p=c.players[5];
    const a=personalityOf(p), b=personalityOf({...p});
    expect(a).toEqual(b);
    for(const v of Object.values(a))expect(v>=1&&v<=20).toBe(true);
    expect(developmentFactor({...a,professionalism:20,determination:20})).toBeGreaterThan(developmentFactor({...a,professionalism:1,determination:1}));
  });
  it("süre alamayan oyuncu mutsuz olur ve forma ister; verilen söz takip edilir",()=>{
    const c=setup();const squad=c.players.filter(p=>p.clubId===0);
    const star=squad.slice().sort((a,b)=>b.ability-a.ability)[1];
    expect(["Yıldız","İlk 11"]).toContain(squadStatus(squad,star));
    let state={playerMorale:{[star.id]:50}} as Parameters<typeof relationsWeek>[0];
    for(let w=1;w<=5;w++){
      state=relationsWeek(state,{career:c,squad,teamMorale:60,result:0,played:id=>id===star.id?0:90,rating:()=>6.5,week:w,season:c.season,fans:60,listed:[],contractUntil:()=>undefined,rumors:[]}).state;
    }
    expect(state.playerMorale![star.id]).toBeLessThan(50);
    expect(state.requests!.some(r=>r.player===star.id)).toBe(true);
    const talk=talkToPlayer(state,star,"forma",{week:6,teamMorale:60});
    expect(talk.promise).toBeDefined();
    expect(()=>talkToPlayer(talk.state,star,"övgü",{week:6,teamMorale:60})).toThrow();
    let s2=talk.state;
    for(let w=7;w<=11;w++)s2=relationsWeek(s2,{career:c,squad,teamMorale:60,result:0,played:()=>0,rating:()=>undefined,week:w,season:c.season,fans:60,listed:[],contractUntil:()=>undefined,rumors:[]}).state;
    expect(s2.promises!.find(p=>p.player===star.id)!.status).toBe("bozuldu");
  });
  it("takım konuşması kişiliğe göre farklı tepkiler üretir ve etkisi sınırlıdır",()=>{
    const c=setup();const squad=c.players.filter(p=>p.clubId===0).slice(0,11);
    const r=teamTalk("sert","devre arası",{scoreDiff:-1,opponentRatio:1,reputation:50,home:true},squad);
    expect(Math.abs(r.team)).toBeLessThanOrEqual(6);
    expect(new Set(r.reactions.map(x=>x.delta)).size).toBeGreaterThan(1);
  });
});

describe("Aşama 4 · scout ve transfer",()=>{
  it("bilgi düzeyi: kendi oyuncu tam, diğerleri aralıkla; scout görevi bilgiyi artırır",()=>{
    const c=setup({staff:{scout:2}});const m=management(c);
    const own=c.players.find(p=>p.clubId===0)!, other=c.players.find(p=>p.clubId!==0&&p.clubId>=0)!;
    expect(knowledgeOf(c,m,own)).toBe(100);
    expect(knowledgeOf(c,m,other)).toBeLessThan(60);
    const r=estimate(70,30,5);expect(r.low).toBeLessThanOrEqual(70);expect(r.high).toBeGreaterThanOrEqual(70);expect(r.exact).toBe(false);
    const task={id:1,kind:"İlk 11 seviyesi" as const,started:0,weeks:4,found:[]};
    const out=scoutWeek(c,{...m,scoutTasks:[task]},1,lcg(3));
    const found=out.tasks[0].found;
    expect(found.length).toBeGreaterThan(0);
    const p=c.players.find(x=>x.id===found[0])!;
    expect(out.knowledge[p.id]).toBeGreaterThan(knowledgeOf(c,m,p)-1);
    const report=fullReport(c,{...m,knowledge:out.knowledge},p,1e6,55);
    expect(report.reliability).toBeDefined();
    expect(contractYear(p,c.season)).toBeGreaterThanOrEqual(c.season);
  });
  it("takas ve satıştan pay kulüp teklifinin değerini artırır; forma sözü oyuncu ilgisini etkiler",()=>{
    const c=setup();const target=c.players.find(p=>p.clubId===3&&p.position==="OS")!;
    const swap=c.players.find(p=>p.clubId===0&&p.position==="OS")!;
    expect(clubOfferValue(c,target,500000,1,15,swap)).toBeGreaterThan(clubOfferValue(c,target,500000,1,0));
    expect(playingTimeEffect(c,target,"Yedek").effect).toBeLessThanOrEqual(playingTimeEffect(c,target,"Yıldız").effect);
    const moved={...c,players:c.players.map(p=>p.id===target.id?{...p,clubId:0}:p)} as Career;
    const done=applyExtras(moved,target.id,3,{sellOn:20,swapId:swap.id,appearanceBonus:1000,successBonus:50000,playingTime:"İlk 11"});
    const m=management(done);
    expect(done.players.find(p=>p.id===swap.id)!.clubId).toBe(3);
    expect(m.sellOn?.[target.id]?.pct).toBe(20);
    expect(m.promises?.some(p=>p.player===target.id)).toBe(true);
    expect(sellOnDue(m,target.id,1000000)?.amount).toBe(200000);
  });
});

describe("Aşama 4 · altyapı",()=>{
  it("gelişim eğrisi kararlı; seçme kalitesi gerçekçi dağılımlı; genç takım maçı oynanır",()=>{
    const c=setup();const p=c.players[1];
    expect(growthCurve(p)).toBe(growthCurve({...p}));
    const pots=Array.from({length:500},(_,i)=>intakeQuality(3,2,lcg(i+9)).potential);
    expect(pots.filter(x=>x>=80).length/500).toBeLessThan(.15);
    const withAcademy=academyIntake(c,lcg(4));
    const academy=management(withAcademy).academy!;
    expect(academy.length).toBeGreaterThan(2);
    const week=youthWeek(academy,{facilities:3,youthCoach:2,mentors:{},plans:{},seniors:c.players.filter(x=>x.clubId===0),week:1},lcg(5));
    expect(week.result).toMatch(/U19 maçı/);
    expect(week.academy.every((x,i)=>x.ability>=academy[i].ability)).toBe(true);
  });
  it("genç oyuncu kiralık gönderilir ve sezon sonunda döner",()=>{
    let c=setup();
    const young=c.players.filter(p=>p.clubId===0).sort((a,b)=>a.age-b.age)[0];
    if(young.age>21||!transferWindow(c))return;
    const target=c.clubs.find(x=>x.id!==0)!.id;
    c=loanOutYouth(c,young.id,target);
    expect(c.players.find(p=>p.id===young.id)!.clubId).toBe(target);
    const back=settleSeason({...c,week:c.fixtures.length} as Career);
    expect(back.players.find(p=>p.id===young.id)!.clubId).toBe(0);
  });
});

describe("Aşama 4 · eski kayıt uyumu",()=>{
  it("Aşama 4 alanları olmayan eski kayıt bir sezon boyunca hatasız ilerler",()=>{
    let c=setup() as ManagedCareer;
    const m=management(c) as unknown as Record<string,unknown>;
    for(const k of ["schedule","programs","cohesion","familiarity","promises","requests","scoutTasks","knowledge","youthCoach"])delete m[k];
    c={...c,management:m as unknown as ReturnType<typeof management>};
    for(let w=0;w<12;w++)c=advance(c,lcg(w+20)) as ManagedCareer;
    expect(c.week).toBe(12);
    expect(management(c).cohesion).toBeGreaterThan(0);
  },60000);
});
