import {describe,expect,it} from "vitest";
import {newCareer,nextSeason,playWeek,squadStrength} from "./engine";
import {advance,ensureContracts,management,reviewSeason,retires,seasonObjective,settleSeason} from "./management";
import {matchDate,formatDate} from "./calendar";
import {generateName} from "./names";

describe("FM Edition",()=>{
  it("gives every squad player a contract end date",()=>{
    const c=ensureContracts(newCareer("Test",0));
    const squad=c.players.filter(p=>p.clubId===0);
    expect(squad.every(p=>management(c).contracts?.[p.id]!.until!>c.season)).toBe(true);
  });

  it("sets a board objective and reviews the season",()=>{
    let c=ensureContracts(newCareer("Test",0));
    expect(seasonObjective(c).target).toBe(1);
    c=advance(c,()=>.5);
    expect(management(c).objective?.season).toBe(2026);
    while(c.week<c.fixtures.length)c=playWeek(c,()=>.5);
    const reviewed=reviewSeason(c);
    expect(management(reviewed).reviews?.at(-1)?.season).toBe(2026);
    expect(management(reviewed).news[0]).toContain("Sezon değerlendirmesi");
  });

  it("names regens like real players and keeps the world from decaying",()=>{
    let c=newCareer("Test",0);
    const before=c.clubs.filter(x=>x.id!==0).reduce((sum,x)=>sum+squadStrength(c,x.id),0);
    for(let season=0;season<6;season++){
      while(c.week<c.fixtures.length)c=playWeek(c,()=>.5);
      c=settleSeason(nextSeason(c));
    }
    const regens=c.players.filter(p=>p.simulated);
    expect(regens.length).toBeGreaterThan(0);
    expect(regens.every(p=>!/akademi/i.test(p.name))).toBe(true);
    const after=c.clubs.filter(x=>x.id!==0).reduce((sum,x)=>sum+squadStrength(c,x.id),0);
    expect(after/before).toBeGreaterThan(.85);
    expect(c.players.filter(p=>p.retired).every(p=>p.age>=33)).toBe(true);
  });

  it("retires veterans realistically",()=>{
    const veteran={id:1,clubId:0,name:"A",age:41,position:"OS",ability:70,potential:70,value:1};
    expect(retires(veteran,2030)).toBe(true);
    expect(retires({...veteran,age:27},2030)).toBe(false);
  });

  it("formats an FM-style calendar and generates national names",()=>{
    expect(matchDate(2026,0).getUTCDay()).toBe(6);
    expect(formatDate(matchDate(2026,0))).toContain("2026");
    expect(generateName(5,"ESP",0).nationality).toBe("ESP");
    expect(generateName(5,"DEU",0).nationality).toBe("GER");
  });
});

import {officialColors} from "./clubColors";
import {withOfficialColors} from "./careerPrep";
describe("Kulüp renkleri",()=>{
  it("uses official colors and does not confuse similar names",()=>{
    expect(officialColors("Bursaspor")).toEqual(["#00843d","#ffffff"]);
    expect(officialColors("Çaykur Rizespor")?.[0]).toBe("#00843d");
    expect(officialColors("Şehitkamil Karşıyaka Futbol Spor")).toBeUndefined();
    expect(officialColors("Darıca 1934 Gençlerbirliği Spor")).toBeUndefined();
    expect(officialColors("Gaziantep Şehit Kamil Bld. Spor")).toBeUndefined();
  });
  it("migrates saved careers without touching custom colors",()=>{
    const c=newCareer("T",0);
    const saved={...c,clubs:[{...c.clubs[0],name:"Bursaspor",color:"#ff6f00"},{...c.clubs[1],name:"Galatasaray",color:"#123456",color2:"#654321"}]};
    const next=withOfficialColors(saved);
    expect(next.clubs[0].color).toBe("#00843d");
    expect(next.clubs[1].color).toBe("#123456");
  });
});
