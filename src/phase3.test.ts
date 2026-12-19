import {describe,expect,it} from "vitest";
import {newCareer} from "./engine";
import type {Career} from "./engine";
import {configure,formationRows,loadTactic,management,parseFormation,registerCustomFormations,saveTactic,selectLineup} from "./management";
import {matchOver,startLive,summary,tick} from "./liveMatch";
import type {Live} from "./liveMatch";
import {defaultRole,roleById,roles,rolesFor,roleSuitability,slotRole} from "./roles";
import {attributesFor} from "./playerRatings";
import {slotPosition,detailedList} from "./positions";
import {tactics,plans} from "./matchTactics";
import {chooseTaker,cornerPlan,defenceFactor} from "./setPieces";
import {matchReport} from "./matchReport";

function setup(patch:Parameters<typeof configure>[1]={}){
  const base=newCareer("A",0);
  const c=configure(base,{lineup:selectLineup(base,management(base)),...patch}) as Career;
  const match=c.fixtures[0].find(m=>m.home===0||m.away===0)!;
  return {c,match,side:(match.away===0?1:0) as 0|1};
}
function play(c:Career,match:{home:number;away:number},seed:number){let l=startLive(seed);while(!matchOver(l))l=tick(l,c,match,50,50);return l;}
function many(c:Career,match:{home:number;away:number},n:number,from=1){const out:Live[]=[];for(let i=0;i<n;i++)out.push(play(c,match,from+i));return out;}

describe("Aşama 3 · roller ve görevler",()=>{
  it("her ayrıntılı mevki için varsayılan ve seçilebilir roller var; eski roller eşlenir",()=>{
    for(const pos of detailedList){expect(rolesFor(pos).length).toBeGreaterThan(0);expect(defaultRole(pos).positions).toContain(pos);}
    expect(roles.length).toBeGreaterThanOrEqual(24);
    expect(slotRole("Bitirici","SNT").id).toBe("firsatciGolcu");
    expect(slotRole("Oyun kurucu","DOS").id).toBe("derinOyunKurucu");
    expect(slotRole(undefined,"STP").id).toBe("klasikStoper");
  });
  it("rol uygunluğu oyuncunun özelliklerinden hesaplanır",()=>{
    const {c}=setup();
    const striker=c.players.filter(p=>p.position==="FV")[0];
    const a=attributesFor(striker);
    const s1=roleSuitability(a,roleById.get("firsatciGolcu")!), s2=roleSuitability(a,roleById.get("onLibero")!);
    expect(s1).toBeGreaterThanOrEqual(.6);expect(s1).toBeLessThanOrEqual(1.15);
    expect(s1).not.toBe(s2);
  });
  it("roller maç sonucunu etkiler: fırsatçı golcü santrforun şut payını artırır",()=>{
    const {c,match}=setup();
    const m=management(c);
    const nine=m.lineup.findIndex((_,slot)=>slotPosition(m.formation,slot,formationRows(m.formation))==="SNT");
    const id=m.lineup[nine];
    const share=(roleId:string)=>{const cc=configure(c,{roles:{[nine]:roleId},duties:{[nine]:roleId==="sahteDokuz"?"Destek":"Hücum"}}) as Career;
      const games=many(cc,match,120,11);
      return games.reduce((t,l)=>t+(l.players[id]?.shots??0),0)/games.reduce((t,l)=>t+l.shots[0]+l.shots[1],0);};
    expect(share("firsatciGolcu")).toBeGreaterThan(share("sahteDokuz"));
  },60000);
});

describe("Aşama 3 · taktik profilleri ve geçişler",()=>{
  it("11 hazır profil ve geçiş ayarları gerçek motor değerlerine dönüşür",()=>{
    expect(plans.length).toBe(11);
    const low=tactics({plan:"Düşük blok"}), high=tactics({plan:"Yüksek pres"});
    expect(high.press).toBeGreaterThan(low.press);
    expect(high.line).toBeGreaterThan(low.line);
    expect(tactics({plan:"Dengeli",onWin:"Kontra"}).transition).toBeGreaterThan(tactics({plan:"Dengeli",onWin:"Topu tut"}).transition);
    expect(tactics({plan:"Gegenpress"}).onLose).toBe("Karşı pres");
  });
  it("topu tut + kontrollü pas topa sahip olmayı artırır",()=>{
    const {c,match,side}=setup();
    const poss=(patch:Parameters<typeof configure>[1])=>{const games=many(configure(c,patch) as Career,match,80,21);
      return games.reduce((t,l)=>t+l.possession[side]/(l.possession[0]+l.possession[1]),0)/games.length;};
    expect(poss({plan:"Kontrollü pas",onWin:"Topu tut",onLose:"Karşı pres"})).toBeGreaterThan(poss({plan:"Düşük blok",onWin:"Kontra",onLose:"Geri çekil"}));
  },60000);
});

describe("Aşama 3 · özel diziliş ve kayıtlı taktik",()=>{
  it("özel diziliş ayrıştırılır, kaydedilir ve motorda oynanır",()=>{
    expect(parseFormation("4-1-2-1-2")).toEqual([4,1,2,1,2]);
    expect(parseFormation("4-4-3")).toBeUndefined();
    expect(parseFormation("10")).toBeUndefined();
    const {c,match}=setup();
    const custom=configure(c,{formation:"3-1-4-2",customFormations:[{name:"3-1-4-2",rows:[3,1,4,2]}]}) as Career;
    registerCustomFormations(management(custom).customFormations);
    expect(formationRows("3-1-4-2")).toEqual([3,1,4,2]);
    const lineup=selectLineup(custom,management(custom));
    expect(new Set(lineup).size).toBe(11);
    const live=play(configure(custom,{lineup}) as Career,match,5);
    expect(matchOver(live)).toBe(true);
  });
  it("taktik isimle kaydedilir ve ilk 11 korunarak yüklenir",()=>{
    const {c}=setup({plan:"Gegenpress",tempo:70,onLose:"Karşı pres",roles:{9:"presForvet"}});
    const m=saveTactic(management(c),"Pres planı");
    expect(m.savedTactics?.[0].name).toBe("Pres planı");
    const changed={...m,plan:"Düşük blok" as const,tempo:30,roles:{}};
    const loaded=loadTactic(changed,"Pres planı");
    expect(loaded.plan).toBe("Gegenpress");expect(loaded.tempo).toBe(70);expect(loaded.roles?.[9]).toBe("presForvet");
    expect(loaded.lineup).toBeUndefined();
  });
});

describe("Aşama 3 · duran toplar ve VAR",()=>{
  it("atanan kullanıcı sahada değilse alternatif seçilir",()=>{
    const pitch=[{id:1,s:60},{id:2,s:80},{id:3,s:70}];
    expect(chooseTaker(pitch,[99,3],p=>p.s)?.id).toBe(3);
    expect(chooseTaker(pitch,[99],p=>p.s)?.id).toBe(2);
    expect(cornerPlan("Arka direk",10,.5).xg).toBeGreaterThan(cornerPlan("Arka direk",-10,.5).xg);
    expect(defenceFactor("Adam adama",20)).toBeGreaterThan(defenceFactor("Alan",20));
  });
  it("penaltı sırasındaki ilk sahadaki oyuncu penaltıyı kullanır",()=>{
    const {c,match,side}=setup();
    const m=management(c);
    const taker=m.lineup[3];
    const cc=configure(c,{setPieces:{penaltyOrder:[-5,taker]}}) as Career;
    const pens=many(cc,match,250,40).flatMap(l=>(l.shotLog??[]).filter(s=>s.kind==="penalty"&&s.side===side));
    expect(pens.length).toBeGreaterThan(0);
    expect(pens.filter(s=>s.player===taker).length/pens.length).toBeGreaterThan(.8);
  },60000);
  it("VAR kapalıyken iptal yok; açıkken incelemeler gerçek olaylara bağlı ve skor tutarlı",()=>{
    const {c,match}=setup();
    const off=many(configure(c,{var:false}) as Career,match,150,60);
    expect(off.reduce((t,l)=>t+(l.disallowed?.[0]??0)+(l.disallowed?.[1]??0),0)).toBe(0);
    const on=many(c,match,300,60);
    expect(on.reduce((t,l)=>t+(l.varReviews??0),0)).toBeGreaterThan(0);
    for(const l of on){
      for(const side of [0,1] as const){
        const goals=(l.shotLog??[]).filter(s=>s.side===side&&s.outcome==="goal").length;
        expect(goals).toBe(l.score[side]);
      }
      expect((l.shotLog??[]).filter(s=>s.outcome==="disallowed").length).toBe((l.disallowed?.[0]??0)+(l.disallowed?.[1]??0));
    }
  },60000);
});

describe("Aşama 3 · istatistikler, analiz ve rapor",()=>{
  it("analiz verisi gerçek maç olaylarından üretilir ve tutarlıdır",()=>{
    const {c,match}=setup();
    const l=play(c,match,7);
    const a=l.analysis!;
    for(const side of [0,1] as const){
      expect(a.teams[side].passOk).toBeLessThanOrEqual(a.teams[side].passAtt);
      expect(a.teams[side].crossOk).toBeLessThanOrEqual(a.teams[side].crossAtt+2);
      expect(a.teams[side].duelsWon).toBeLessThanOrEqual(a.teams[side].duels);
      expect(a.heat[side].reduce((x,y)=>x+y,0)).toBe(l.possession[side]);
    }
    expect(a.teams[0].won).toBe(a.teams[1].lost);
    expect(l.snapshots!.every(s=>s.cond)).toBe(true);
    const sum=summary(l,true);
    expect(sum.analysis?.teams).toBeDefined();
  });
  it("maç sonu raporu soruları cevaplar ve belirsizliği olasılık diliyle ifade eder",()=>{
    const {c,match,side}=setup();
    const l=play(c,match,9);
    const squad=c.players.filter(p=>p.clubId===0);
    const report=matchReport(l,side,squad,[{minute:60,label:"Yardımcı antrenör: Hücum gücünü artır"}],c.players);
    expect(report.flatMap(r=>r.answer).join(" ")).not.toContain("Rakip oyuncu");
    const questions=report.map(r=>r.question);
    expect(questions.some(q=>/Neden (kazandık|kaybettik|berabere kaldık)\?/.test(q))).toBe(true);
    expect(questions).toContain("Hangi oyuncular etkiliydi?");
    expect(questions).toContain("Taktik değişiklikleri nasıl sonuç verdi?");
    expect(questions).toContain("Bir sonraki maçta neyi değiştirmeliyiz?");
    if(l.score[1-side]>0)expect(questions).toContain("Neden gol yedik?");
    expect(report.flatMap(r=>r.answer).join(" ")).toMatch(/olasılık|görünüyor|olabilir|makul/);
  });
});
describe("Aşama 3 · özel diziliş yuvaları",()=>{
  it("4-1-2-1-2 elmas orta saha doğru mevkileri üretir",()=>{
    const rows=parseFormation("4-1-2-1-2")!;
    expect(Array.from({length:11},(_,i)=>slotPosition("4-1-2-1-2",i,rows))).toEqual(["KL","SLB","STP","STP","SĞB","DOS","MO","MO","OOS","SNT","SNT"]);
  });
});
