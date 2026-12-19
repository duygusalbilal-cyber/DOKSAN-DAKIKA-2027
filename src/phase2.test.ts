import {describe,expect,it} from "vitest";
import {newCareer} from "./engine";
import type {Career,Match} from "./engine";
import {configure,management,selectLineup,slotFit} from "./management";
import {matchOver,startLive,tick} from "./liveMatch";
import type {Live} from "./liveMatch";
import {applySub,assistantStep,autoBench,decideTactic,defaultAssistant,dismissAlert,filterAlerts,markManual,MAX_SUBS,newCoachState,planSubstitutions,redCardReshuffle,resetToBase,snoozeAlert,substitutionNeeds} from "./assistant";
import type {AssistantSettings,CoachState} from "./assistant";
import {careerFor,playManagedMatch,teamContext} from "./managedMatch";
import {coachCharacter} from "./opponentAI";

const auto:AssistantSettings={...defaultAssistant,mode:"otomatik"};
function setup(){
  const base=newCareer("A",0);
  const c=configure(base,{lineup:selectLineup(base,management(base))}) as Career;
  const match=c.fixtures[0].find(m=>m.home===0||m.away===0)!;
  return {c,match,side:(match.away===0?1:0) as 0|1};
}
/** Maçı belirli dakikaya kadar oynatır. */
function playTo(c:Career,match:Match,minute:number,seed=3){
  let live=startLive(seed);
  while(live.minute<minute&&!matchOver(live))live=tick(live,c,match,50,50);
  return live;
}
const stateFor=(c:Career)=>{const mg=management(c);return newCoachState(mg,mg.lineup,mg.formation,autoBench(c.players.filter(p=>p.clubId===0),mg,mg.lineup));};

describe("Aşama 2 · otomatik oyuncu değişikliği",()=>{
  it("yorgun oyuncu doğru mevkideki yedekle, gerekçesiyle değiştirilir",()=>{
    const {c,match}=setup();
    const live0=playTo(c,match,65);
    const state=stateFor(c);
    const target=state.lineup[6];
    const live:Live={...live0,condition:{...live0.condition,[target]:52}};
    const subs=planSubstitutions(teamContext(c,live,match,state,auto));
    const sub=subs.find(s=>s.out===target)!;
    expect(sub).toBeDefined();
    expect(sub.reason).toContain("%52");
    const incoming=c.players.find(p=>p.id===sub.in)!;
    expect(slotFit(incoming,state.formation,sub.slot)).toBeGreaterThanOrEqual(.78);
  });
  it("başlangıç dakikasından önce yorgunluk için değişiklik yapılmaz, sakatlık hemen değerlendirilir",()=>{
    const {c,match}=setup();
    const live0=playTo(c,match,20), state=stateFor(c);
    const tired={...live0,condition:{...live0.condition,[state.lineup[4]]:55}};
    expect(planSubstitutions(teamContext(c,tired,match,state,auto)).length).toBe(0);
    const hurt={...live0,players:{...live0.players,[state.lineup[4]]:{goals:0,assists:0,yellow:0,red:false,injured:true}}};
    const subs=planSubstitutions(teamContext(c,hurt,match,state,auto));
    expect(subs[0]?.out).toBe(state.lineup[4]);
    expect(subs[0]?.reason).toContain("sakatlandığı");
  });
  it("sarı kartlı her oyuncu çıkarılmaz; ikinci sarı riski değerlendirilir",()=>{
    const {c,match}=setup();
    const live0=playTo(c,match,62), state=stateFor(c);
    const defender=state.lineup[2], forward=state.lineup[10];
    const live={...live0,condition:{},players:{...live0.players,
      [defender]:{goals:0,assists:0,yellow:1,red:false,injured:false,fouls:3},
      [forward]:{goals:0,assists:0,yellow:1,red:false,injured:false,fouls:0}}};
    const needs=substitutionNeeds(teamContext(c,live,match,state,{...auto,subLowRating:false,subByScore:false}));
    expect(needs.some(n=>n.id===defender&&n.kind==="ikinciSarı")).toBe(true);
    expect(needs.some(n=>n.id===forward&&n.kind==="ikinciSarı")).toBe(false);
  });
  it("kaleci zorunlu olmadıkça değiştirilmez",()=>{
    const {c,match}=setup();
    const live0=playTo(c,match,70), state=stateFor(c);
    const live={...live0,condition:{...live0.condition,[state.lineup[0]]:55}};
    expect(substitutionNeeds(teamContext(c,live,match,state,auto)).some(n=>n.id===state.lineup[0])).toBe(false);
  });
  it("kırmızı kart sonrası savunma yeniden kurulur ve diziliş açıklaması verilir",()=>{
    const {c,match}=setup();
    const live0=playTo(c,match,40), state=stateFor(c);
    const redId=state.lineup[2];
    const live={...live0,players:{...live0.players,[redId]:{goals:0,assists:0,yellow:2,red:true,injured:false}},
      timeline:[...live0.timeline,{minute:40,kind:"red" as const,side:(match.away===0?1:0) as 0|1,player:redId}]};
    const ctx=teamContext(c,live,match,state,auto);
    const sub=redCardReshuffle(ctx)!;
    expect(sub.slot).toBe(2);
    expect(c.players.find(p=>p.id===sub.in)!.position).toBe("DF");
    expect(c.players.find(p=>p.id===sub.out)!.position).toBe("FV");
    const next=applySub(state,sub,live);
    expect(next.lineup[2]).toBe(sub.in);
    expect(next.lineup).toContain(redId);
    expect(redCardReshuffle({...ctx,state:next})).toBeUndefined();
    const d=decideTactic({...ctx,state:next})!;
    expect(d.profile).toBe("onKisi");
  });
  it("binlerce dakikalık otomatik maçlarda kurallar korunur",()=>{
    const {c,match}=setup();
    let subsTotal=0;
    for(let seed=1;seed<=40;seed++){
      const r=playManagedMatch(c,match,auto,seed);
      const {state,live}=r;
      subsTotal+=state.used.length;
      expect(state.used.length).toBeLessThanOrEqual(MAX_SUBS);
      expect(state.windowsUsed).toBeLessThanOrEqual(3);
      // Oyundan çıkan oyuncu geri girmez.
      for(const id of state.used)expect(state.lineup.includes(id)&&!live.players[id]?.red).toBe(false);
      // Kaleci yalnızca zorunlu durumda değişir.
      const keeperOut=state.used.find(id=>c.players.find(p=>p.id===id)?.position==="KL");
      if(keeperOut!==undefined)expect(live.players[keeperOut]?.injured||live.players[keeperOut]?.red||(live.condition?.[keeperOut]??100)<35).toBe(true);
      // Her otomatik karar gerekçesiyle anlatıma yazılır.
      expect(r.log.filter(l=>l.includes("değiştirildi")||l.includes("girdi")).length).toBe(state.used.length);
    }
    expect(subsTotal/40).toBeGreaterThan(1.5);
  },60000);
});

describe("Aşama 2 · skora göre taktik",()=>{
  const at=(minute:number,own:[number,number])=>{
    const {c,match,side}=setup();
    const live0=playTo(c,match,minute);
    const score:[number,number]=side===0?own:[own[1],own[0]];
    return {ctx:teamContext(c,{...live0,score,snapshots:[]},match,stateFor(c),auto)};
  };
  it("profiller dakika ve skora göre seçilir",()=>{
    expect(decideTactic(at(61,[0,1]).ctx)?.profile).toBe("hucum");
    expect(decideTactic(at(86,[1,2]).ctx)?.profile).toBe("sonDakika");
    expect(decideTactic(at(76,[1,0]).ctx)?.profile).toBe("kontrol");
    expect(decideTactic(at(71,[3,0]).ctx)?.profile).toBe("dinlen");
    // Erken öne geçince tamamen savunmaya çekilmez.
    expect(decideTactic(at(20,[1,0]).ctx)).toBeUndefined();
  });
  it("bekleme süresi: kararlar birkaç dakikada bir değişmez",()=>{
    const {ctx}=at(61,[0,1]);
    const state={...ctx.state,profile:"kontrol",lastTactic:58};
    expect(decideTactic({...ctx,state})).toBeUndefined();
  });
  it("kullanıcının elle müdahalesi önceliklidir; başlangıç taktiğine dön çalışır",()=>{
    const {ctx}=at(61,[0,1]);
    const locked=markManual(ctx.state,60);
    expect(assistantStep({...ctx,state:locked}).tacticMade).toBeUndefined();
    const changed=assistantStep(ctx);
    expect(changed.tacticMade?.profile).toBe("hucum");
    expect(changed.state.tactic.attitude).toBe("Hücum");
    const back=resetToBase(changed.state,62);
    expect(back.tactic).toEqual(back.base);
    expect(back.manualUntil).toBeUndefined();
  });
});

describe("Aşama 2 · öneri modu ve uyarılar",()=>{
  it("öneri modunda değişiklik uygulanmaz, uyarı olarak Uygula seçeneğiyle sunulur",()=>{
    const {c,match}=setup();
    const live0=playTo(c,match,66), state=stateFor(c);
    const live={...live0,condition:{...live0.condition,[state.lineup[7]]:50}};
    const r=assistantStep(teamContext(c,live,match,state,{...defaultAssistant,mode:"oneri"}));
    expect(r.state.lineup).toEqual(state.lineup);
    const alert=r.alerts.find(a=>a.sub?.out===state.lineup[7])!;
    expect(alert).toBeDefined();
    expect(["orta","yüksek","kritik"]).toContain(alert.level);
    // Reddedilen uyarı tekrar gösterilmez; ertelenen 10 dakika sonra döner.
    const dismissed=dismissAlert(r.state,alert.key);
    expect(filterAlerts(dismissed,[alert],67)).toHaveLength(0);
    const snoozed=snoozeAlert(r.state,alert.key,66);
    expect(filterAlerts(snoozed,[alert],70)).toHaveLength(0);
    expect(filterAlerts(snoozed,[alert],77)).toHaveLength(1);
  });
  it("değişiklik hakkı ve pencere sınırları",()=>{
    const {c,match}=setup();
    const live0=playTo(c,match,70), state=stateFor(c);
    const live={...live0,condition:Object.fromEntries(state.lineup.map(id=>[id,40]))};
    const full:CoachState={...state,used:[1,2,3,4,5].map(i=>-i)};
    expect(planSubstitutions(teamContext(c,live,match,full,auto))).toHaveLength(0);
    const noWindow:CoachState={...state,windowsUsed:3};
    expect(planSubstitutions(teamContext(c,live,match,noWindow,auto))).toHaveLength(0);
    // Devre arası serbest penceredir: pencere hakkı tüketmez.
    const half={...live,minute:live.halfEnd??45};
    const sub=planSubstitutions(teamContext(c,half,match,{...state,lastSub:undefined},{...auto,startMinute:0}))[0];
    expect(applySub(state,sub,half).windowsUsed).toBe(0);
    expect(applySub(state,sub,live).windowsUsed).toBe(1);
  });
});

describe("Aşama 2 · rakip yapay zekâsı",()=>{
  it("rakip yorgun/sakat oyuncularını değiştirir, oyundan çıkanı geri almaz, skora göre taktik değiştirir",()=>{
    const {c,match,side}=setup();
    const opp=(1-side) as 0|1;
    let subs=0,changes=0;
    for(let seed=1;seed<=30;seed++){
      let live=startLive(seed);
      while(!matchOver(live))live=tick(live,careerFor(c,stateFor(c)),match,50,50);
      const ai=live.ai![opp]!;
      subs+=ai.used.length;
      expect(ai.used.length).toBeLessThanOrEqual(5);
      for(const id of ai.used)expect(ai.lineup.includes(id)&&!live.players[id]?.red).toBe(false);
      if(live.events.some(e=>e.includes("Rakip taktiğini değiştirdi")))changes++;
    }
    expect(subs/30).toBeGreaterThan(2);
    expect(changes).toBeGreaterThan(5);
  },60000);
  it("teknik direktörlerin farklı karakterleri vardır",()=>{
    const c=newCareer("A",0);
    const kinds=new Set(c.clubs.map(club=>coachCharacter(club)));
    expect(kinds.size).toBeGreaterThanOrEqual(4);
  });
});

import {matchImportance,rotateLineup,rotationNote,rotations} from "./management";
describe("Aşama 2 · akıllı rotasyon",()=>{
  it("bütün rotasyon seçenekleri var ve sakat oyuncu rotasyon yokken bile ilk 11'den çıkar",()=>{
    expect(Object.keys(rotations)).toEqual(["Yok","Az","Dengeli","Tam","Genç","Önemli","EnIyi"]);
    const {c}=setup();const m=management(c);
    const injured=m.lineup[5];
    const r=rotateLineup(c,{...m,rotation:"Yok",injuries:{[injured]:2}});
    expect(r.lineup).not.toContain(injured);
    expect(r.changes[0][2]).toBe("sakat");
    expect(new Set(r.lineup).size).toBe(11);
  });
  it("yorgun oyuncular dinlenir, sabitlenen oyuncu korunur, nedenler gösterilir",()=>{
    const {c}=setup();const m=management(c);
    const tired=Object.fromEntries(m.lineup.map(id=>[id,72]));
    const pinned=m.lineup[3];
    const r=rotateLineup(c,{...m,rotation:"Tam",fitness:{...m.fitness,...tired},pinned:[pinned]});
    expect(r.changes.length).toBeGreaterThan(0);
    expect(r.lineup).toContain(pinned);
    expect(rotationNote(r.changes)).toContain("kondisyon %72");
    // Kaleci yuvasına yalnızca kaleci, diğer yuvalara uygun mevkideki oyuncular girer.
    expect(c.players.find(p=>p.id===r.lineup[0])!.position).toBe("KL");
    r.lineup.forEach((id,slot)=>expect(slotFit(c.players.find(p=>p.id===id)!,m.formation,slot)).toBeGreaterThanOrEqual(.78));
  });
  it("genç ağırlıklı rotasyon gençleri, en iyi 11 seçeneği en güçlü kadroyu seçer",()=>{
    const {c}=setup();const m=management(c);
    const tired=Object.fromEntries(m.lineup.map(id=>[id,70]));
    const young=rotateLineup(c,{...m,rotation:"Genç",fitness:{...m.fitness,...tired}});
    const incoming=young.lineup.filter(id=>!m.lineup.includes(id)).map(id=>c.players.find(p=>p.id===id)!);
    if(incoming.length)expect(incoming.some(p=>p.age<=21)||young.changes.every(x=>!x[2]?.includes("genç"))).toBe(true);
    const best=rotateLineup(c,{...m,rotation:"EnIyi"});
    expect(best.lineup).toEqual(selectLineup(c,m));
  });
  it("maç önemi derbi, kupa ve rakip gücünden hesaplanır",()=>{
    const {c}=setup();
    const imp=matchImportance(c);
    expect(imp.value).toBeGreaterThanOrEqual(0);
    expect(imp.value).toBeLessThanOrEqual(1);
    expect(imp.opponentRatio).toBeGreaterThan(0);
  });
});
describe("Aşama 2 · rotasyon izni",()=>{
  it("tam otomatik + rotasyon izni, rotasyon seçilmemişse dengeli rotasyon uygular",()=>{
    const {c}=setup();const m=management(c);
    const tired=Object.fromEntries(m.lineup.map(id=>[id,70]));
    const off=rotateLineup(c,{...m,rotation:"Yok",fitness:{...m.fitness,...tired}});
    const on=rotateLineup(c,{...m,rotation:"Yok",fitness:{...m.fitness,...tired},assistant:{mode:"otomatik",allowRotation:true}});
    expect(off.changes).toHaveLength(0);
    expect(on.changes.length).toBeGreaterThan(0);
  });
});
