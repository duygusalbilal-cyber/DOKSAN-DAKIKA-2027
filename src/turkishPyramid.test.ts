import {describe,expect,it} from "vitest";
import {sourceDatabase} from "./database";
import {createRealCareer} from "./realCareer";
import {nextSeason,playWeek,standings} from "./engine";
import {settleSeason} from "./management";

const db=sourceDatabase();
const turkish=db.leagues.filter(l=>l.countryId==="TUR");

describe("Türkiye lig piramidi",()=>{
  it("adds every Turkish tier with squads and a keeper per club",()=>{
    const tiers=new Map<number,number>();
    for(const l of turkish)tiers.set(l.tier,(tiers.get(l.tier)??0)+1);
    expect([...tiers.entries()].sort().slice(0,5)).toEqual([[1,1],[2,1],[3,2],[4,3],[5,12]]);
    expect(tiers.get(6)).toBeGreaterThanOrEqual(81);
    expect(db.clubs.some(c=>c.name==="1982 Akçakocaspor"&&c.leagueId.startsWith("TUR-1AL-duzce"))).toBe(true);
    const bursa=db.clubs.find(c=>c.leagueId==="TUR-1L"&&c.name==="Bursaspor")!;
    expect(db.players.some(p=>p.clubId===bursa.id&&p.name==="Kelechi Iheanacho")).toBe(true);
    const sakarya=db.clubs.find(c=>c.leagueId==="TUR-2L-K"&&c.name==="Sakaryaspor")!;
    expect(db.players.some(p=>p.clubId===sakarya.id&&p.name==="Kerim Frei")).toBe(true);
    const bolu=db.clubs.find(c=>c.leagueId==="TUR-1L"&&c.name==="Boluspor")!;
    expect(db.players.some(p=>p.clubId===bolu.id&&p.name==="Angjelo Tafas")).toBe(true);
    expect(db.clubs.filter(c=>c.leagueId==="TUR-2L-K")).toHaveLength(17);
    expect(db.clubs.some(c=>c.name==="Altınordu"&&c.leagueId.startsWith("TUR-2L"))).toBe(false);
    expect(turkish.filter(l=>l.id.startsWith("TUR-SAL-istanbul"))).toHaveLength(6);
    const clubs=db.clubs.filter(c=>turkish.some(l=>l.id===c.leagueId));
    expect(db.clubs.filter(c=>c.leagueId==="TUR-1L")).toHaveLength(20);
    expect(db.clubs.filter(c=>c.leagueId.startsWith("TUR-3L"))).toHaveLength(54);
    expect(db.clubs.filter(c=>c.leagueId.startsWith("TUR-PGL")).length).toBeGreaterThan(140);
    const byClub=new Map<string,string[]>();
    for(const p of db.players)if(p.clubId)(byClub.get(p.clubId)??byClub.set(p.clubId,[]).get(p.clubId)!).push(p.position);
    for(const c of clubs){const squad=byClub.get(c.id)??[];expect(squad.length).toBeGreaterThanOrEqual(11);expect(squad).toContain("KL");}
    expect(new Set(db.clubs.map(c=>c.id)).size).toBe(db.clubs.length);
  });

  it("moves clubs up and down between all tiers while keeping group sizes",()=>{
    const sl=db.clubs.find(c=>c.leagueId==="TUR-SL"&&c.name==="Galatasaray")!;
    let c=createRealCareer(db,"Test","TUR-SL",sl.id,turkish.map(l=>l.id).filter(id=>id!=="TUR-SL"));
    const size=(career:typeof c)=>new Map(career.leagues!.map(l=>[l.id,career.clubs.filter(x=>x.leagueId===l.id).length]));
    const before=size(c);
    const t0=Date.now();
    while(c.week<c.fixtures.length)c=playWeek(c,Math.random) as typeof c;
    const secondPlace=standings(c,"TUR-1L")[1].id;
    const lastSuper=standings(c,"TUR-SL").at(-1)!.id;
    const pglChampion=standings(c,"TUR-PGL-4")[0].id;
    const next=settleSeason(nextSeason(c));
    const after=size(next as typeof c);
    console.log("season ms",Date.now()-t0,"clubs",c.clubs.length,"players",c.players.length);
    expect(next.clubs.find(x=>x.id===secondPlace)!.leagueId).toBe("TUR-SL");
    expect(next.clubs.find(x=>x.id===lastSuper)!.leagueId).toBe("TUR-1L");
    expect(next.clubs.find(x=>x.id===pglChampion)!.leagueId!.startsWith("TUR-3L")).toBe(true);
    for(const [id,count] of before)if(!id.startsWith("TUR-SAL")&&!id.startsWith("TUR-1AL"))expect(after.get(id)).toBe(count);
    for(const [id,count] of after)if(id.startsWith("TUR-SAL")||id.startsWith("TUR-1AL"))expect(count).toBeGreaterThanOrEqual(3);
    const moved=[...before.keys()].filter(id=>id.startsWith("TUR-SAL")).reduce((sum,id)=>sum+Math.abs((after.get(id)??0)-(before.get(id)??0)),0);
    expect(moved).toBeGreaterThan(0);
  },120000);
});
