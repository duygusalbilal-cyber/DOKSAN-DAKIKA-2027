import "fake-indexeddb/auto";
import {describe,expect,it} from "vitest";
import {engineStats} from "../scripts/engineStats";
import {assignReferee,expectedGoal,resolveShot,judgeFoul} from "./matchModel";
import {naturalPosition,positionFit,formationSlots,slotPosition,fitBand,detailedPositions} from "./positions";
import {recoverWeek,injuryRisk} from "./fitness";
import {newCareer,playWeek} from "./engine";
import type {Career} from "./engine";
import {advance,bestEleven,configure,formations,management,positionForSlot,selectLineup} from "./management";
import {matchOver,startLive,summary,tick} from "./liveMatch";
import {SAVE_SCHEMA,deleteBackup,listCareers,migrateCareer,saveCareer,validateCareer,isBackupId} from "./storage";
import {prepareCareer} from "./careerPrep";

const lcg=(seed:number)=>()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);

describe("Aşama 1 · maç motoru kalibrasyonu",()=>{
  it("binlerce maçta gerçekçi aralıklarda kalır",()=>{
    const s=engineStats(800,99) as unknown as Record<string,number>;
    expect(s["Gol/maç"]).toBeGreaterThan(2.2);
    expect(s["Gol/maç"]).toBeLessThan(3.2);
    expect(Math.abs(s["Gol/maç"]-s["xG/maç"])/s["xG/maç"]).toBeLessThan(.15);
    expect(s["Gol/isabetli %"]).toBeGreaterThan(22);
    expect(s["Gol/isabetli %"]).toBeLessThan(40);
    expect(s["Kurtarış oranı %"]).toBeGreaterThan(60);
    expect(s["Penaltı verildi/maç"]).toBeGreaterThan(.12);
    expect(s["Penaltı verildi/maç"]).toBeLessThan(.45);
    expect(s["Kırmızı/maç"]).toBeLessThan(.3);
    expect(s["Sarı/maç"]).toBeGreaterThan(2.5);
    expect(s["Sarı/maç"]).toBeLessThan(5.5);
    expect(s["7+ gollü maç %"]).toBeLessThan(5);
    expect(s["Bitiş sonrası olay"]).toBe(0);
    expect(s["Uzatma (dk)"]).toBeGreaterThan(3);
    expect(s["Uzatma (dk)"]).toBeLessThan(12);
    expect(s["Favori galibiyeti % (fark≥6)"]).toBeLessThan(85);
  },120000);

  it("xG ve gol olasılığı aynı pozisyon modelinden türetilir",()=>{
    const near=expectedGoal({kind:"open",depth:7,lateral:0,pressure:0});
    const far=expectedGoal({kind:"open",depth:25,lateral:0,pressure:0});
    const wide=expectedGoal({kind:"open",depth:7,lateral:15,pressure:0});
    expect(near).toBeGreaterThan(far*5);
    expect(near).toBeGreaterThan(wide);
    expect(expectedGoal({kind:"header",depth:7,lateral:0,pressure:0})).toBeLessThan(near);
    expect(expectedGoal({kind:"penalty",depth:11,lateral:0,pressure:0})).toBe(.76);
    // Ortalama şutçu ortalama kaleciye karşı: gol frekansı ≈ xG.
    const rng=lcg(5);let goals=0,xg=0;
    for(let i=0;i<20000;i++){const r=resolveShot({kind:"open",depth:12,lateral:3,pressure:0},63.3,60,rng,3.3);xg+=r.xg;goals+=Number(r.outcome==="goal");}
    expect(Math.abs(goals-xg*.89)/(xg*.89)).toBeLessThan(.08);
  });

  it("hakem kararlı atanır, faul kartları hakem karakterine bağlıdır",()=>{
    expect(assignReferee(3,7,2026)).toEqual(assignReferee(3,7,2026));
    const strict={name:"A",strictness:1.24,tolerance:1,advantage:.5}, soft={name:"B",strictness:.8,tolerance:1,advantage:.5};
    const count=(ref:typeof strict)=>{const rng=lcg(3);let cards=0;for(let i=0;i<4000;i++){const r=judgeFoul({progress:.5,action:"Pas",defending:60,press:50,minute:50,scoreGap:0,booked:false,referee:ref},rng);if(r.card!=="none")cards++;}return cards;};
    expect(count(strict)).toBeGreaterThan(count(soft));
  });

  it("ikinci sarı kırmızıya döner, oyundan atılan oyuncu bir daha olay üretmez",()=>{
    const c=newCareer("A",0), match=c.fixtures[0][0];
    for(let seed=1;seed<200;seed++){
      let live=startLive(seed);
      while(!matchOver(live))live=tick(live,c,match,50,50);
      for(const [id,line] of Object.entries(live.players)){
        if(line.yellow>=2)expect(line.red).toBe(true);
        if(line.red){
          const sent=live.timeline.find(e=>e.kind==="red"&&e.player===+id)!.minute;
          expect(live.timeline.some(e=>e.player===+id&&e.minute>sent&&e.kind!=="red")).toBe(false);
        }
      }
      expect(live.timeline.every(e=>e.minute<=(live.endMinute??90))).toBe(true);
    }
  },60000);

  it("maç içi kondisyon düşer, kaleciler saha oyuncularından az yorulur",()=>{
    const c=newCareer("A",0), match=c.fixtures[0].find(m=>m.home===0||m.away===0)!;
    let live=startLive(42);
    while(!matchOver(live))live=tick(live,c,match,60,70);
    const keepers=c.players.filter(p=>p.position==="KL"&&live.condition?.[p.id]!==undefined);
    const outfield=c.players.filter(p=>p.position!=="KL"&&(live.minutes[p.id]??0)>=90);
    const avg=(list:typeof keepers)=>list.reduce((s,p)=>s+(100-(live.condition![p.id])),0)/list.length;
    expect(avg(outfield)).toBeGreaterThan(8);
    expect(avg(keepers)).toBeLessThan(avg(outfield)/2);
    expect(summary(live,true).shotLog?.length).toBe(live.shots[0]+live.shots[1]);
    expect(summary(live).shotLog).toBeUndefined();
  },30000);
});

describe("Aşama 1 · ayrıntılı mevkiler",()=>{
  it("doğal mevki kararlıdır ve genel grubu korur",()=>{
    const c=newCareer("A",0);
    for(const p of c.players){
      const natural=naturalPosition(p);
      expect(naturalPosition(p)).toBe(natural);
      expect(detailedPositions[natural].group).toBe(p.position);
      expect(positionFit(p,natural)).toBe(1);
    }
    expect(naturalPosition({id:1,position:"DF",shirtNumber:3})).toBe("SLB");
    expect(naturalPosition({id:1,position:"FV",shirtNumber:9})).toBe("SNT");
    expect(naturalPosition({id:1,position:"DF",detail:"SĞKB"})).toBe("SĞKB");
  });
  it("uyum renk bantları ve kaleci kuralı",()=>{
    const stp={id:1,position:"DF",detail:"STP"};
    expect(fitBand(positionFit(stp,"STP"))).toBe("dogal");
    expect(positionFit(stp,"DOS")).toBeGreaterThan(positionFit(stp,"SNT"));
    expect(fitBand(positionFit(stp,"KL"))).toBe("uygunDegil");
    expect(positionFit({id:1,position:"OS",detail:"MO",altPositions:["SĞK"]},"SĞK")).toBeGreaterThanOrEqual(.92);
  });
  it("bütün dizilişlerde 11 yuva ve yuva grupları tutarlı",()=>{
    for(const [name,rows] of Object.entries(formations)){
      expect(rows.reduce((a,b)=>a+b,0)).toBe(10);
      for(let slot=0;slot<11;slot++){
        const detail=slotPosition(name,slot,rows);
        expect(slot===0?detail==="KL":detail!=="KL").toBe(true);
        if(positionForSlot(name,slot)==="DF")expect(detailedPositions[detail].group).toBe("DF");
      }
    }
    expect(Object.keys(formationSlots).length).toBeGreaterThanOrEqual(12);
  });
  it("otomatik ilk 11 doğal mevkiyi tercih eder, sakat/cezalıyı almaz",()=>{
    const c=newCareer("A",0), m=management(c);
    const lineup=selectLineup(c,m);
    expect(new Set(lineup).size).toBe(11);
    const injured=lineup[3];
    const next=selectLineup(c,{...m,injuries:{[injured]:3}});
    expect(next).not.toContain(injured);
    const squad=c.players.filter(p=>p.clubId===0);
    const xi=bestEleven(squad,"4-3-3");
    const fits=xi.map((id,slot)=>positionFit(squad.find(p=>p.id===id)!,slotPosition("4-3-3",slot)));
    expect(fits.filter(f=>f>=.9).length).toBeGreaterThanOrEqual(8);
  });
});

describe("Aşama 1 · kondisyon",()=>{
  const base={condition:100,fatigue:0,sharpness:75,minutes:90,stamina:70,age:26,keeper:false,press:50,intensity:4,recoveryDays:3,physio:0,days:7,rest:false};
  it("her hafta oynayan oyuncu makul seviyede toparlanır, sık maçta düşer",()=>{
    let s={condition:100,fatigue:0,sharpness:75};
    for(let w=0;w<10;w++)s=recoverWeek({...base,...s,endCondition:Math.max(60,s.condition-18)});
    expect(s.condition).toBeGreaterThan(85);
    expect(s.sharpness).toBeGreaterThan(90);
    const midweek=recoverWeek({...base,endCondition:78,days:3});
    expect(midweek.condition).toBeLessThan(recoverWeek({...base,endCondition:78,days:7}).condition);
  });
  it("dinlenme yorgunluğu azaltır; yorgunluk sakatlık riskini artırır",()=>{
    const tired=recoverWeek({...base,fatigue:40,endCondition:70});
    const rested=recoverWeek({...base,fatigue:40,endCondition:70,rest:true});
    expect(rested.fatigue).toBeLessThan(tired.fatigue);
    expect(injuryRisk(70,40,5,30)).toBeGreaterThan(injuryRisk(95,5,3,24));
  });
});

describe("Aşama 1 · kayıt güvenliği",()=>{
  it("eski kayıtlar veri sürümüne taşınır, veri kaybolmaz ve göç tekrarlanabilir",async ()=>{
    const legacy=JSON.parse(JSON.stringify(playWeek(newCareer("Eski",0),()=>.4))) as Career;
    const prepared=await prepareCareer(validateCareer(legacy)) as Career&{schema?:number};
    expect(prepared.schema).toBe(SAVE_SCHEMA);
    expect(prepared.players.length).toBe(legacy.players.length);
    expect(prepared.fixtures[0]).toEqual(legacy.fixtures[0]);
    expect(migrateCareer(prepared)).toBe(prepared);
    // Eski kayıt yeni kondisyon/mevki sistemiyle bir hafta oynanabilir.
    const played=advance(configure(prepared,{lineup:selectLineup(prepared,management(prepared))}),lcg(9));
    expect(validateCareer(JSON.parse(JSON.stringify(played))).week).toBe(prepared.week+1);
    expect(Object.keys(management(played).fatigue??{}).length).toBeGreaterThan(0);
  });
  it("hafta değişiminde dönüşümlü otomatik yedek alır, manuel kaydı ezmez, bozuk kaydı işaretler",async ()=>{
    let career=newCareer("Yedek",0);
    let slot=await saveCareer(career);
    for(let i=0;i<5;i++){career=advance(career,lcg(i+1));slot=await saveCareer(career,slot);}
    const list=await listCareers();
    const autos=list.filter(s=>s.id.startsWith("auto-"));
    expect(autos.length).toBe(3);
    expect(autos.every(s=>s.career.week<career.week)).toBe(true);
    const main=list.find(s=>s.id===slot.id)!;
    expect(main.career.week).toBe(career.week);
    expect(isBackupId(main.id)).toBe(false);
    // Bozuk kayıt listeyi engellemez.
    const db=await new Promise<IDBDatabase>(r=>{const q=indexedDB.open("doksan-dakika-2027",1);q.onsuccess=()=>r(q.result);});
    await new Promise<void>(r=>{const tx=db.transaction("careers","readwrite");tx.objectStore("careers").put({id:"slot-broken",revision:1,updatedAt:"",career:{version:1}},"slot-broken");tx.oncomplete=()=>r();});
    db.close();
    const after=await listCareers();
    expect(after.find(s=>s.id==="slot-broken")?.corrupt).toBeTruthy();
    expect(after.find(s=>s.id===slot.id)?.corrupt).toBeUndefined();
    await expect(deleteBackup(slot.id)).rejects.toThrow();
    await deleteBackup(autos[0].id);
    expect((await listCareers()).some(s=>s.id===autos[0].id)).toBe(false);
  });
});
