import {describe,it,expect} from "vitest";
import {newCareer,playWeek,standings,nextSeason} from "./engine";

describe("DD27 simulation",()=>{
  it("creates 18 clubs and 450 players",()=>{
    const c=newCareer("Test",0);
    expect(c.clubs).toHaveLength(18);
    expect(c.players).toHaveLength(450);
  });

  it("creates a valid double round robin",()=>{
    const c=newCareer("Test",0);
    expect(c.fixtures).toHaveLength(34);
    const pairs=new Set<string>();
    for(const round of c.fixtures){
      expect(round).toHaveLength(9);
      expect(new Set(round.flatMap(m=>[m.home,m.away])).size).toBe(18);
      for(const m of round){
        expect(m.home).not.toBe(m.away);
        pairs.add(`${m.home}-${m.away}`);
      }
    }
    expect(pairs.size).toBe(306);
  });

  it("plays a complete week without mutating the save",()=>{
    const c=newCareer("Test",0);
    const next=playWeek(c,()=>0.5);
    expect(next.week).toBe(1);
    expect(c.week).toBe(0);
    expect(standings(next).every(t=>t.p===1)).toBe(true);
  });

  it("completes and advances a season",()=>{
    let c=newCareer("Test",0);
    for(let i=0;i<34;i++)c=playWeek(c,()=>0.5);
    expect(standings(c).every(t=>t.p===34)).toBe(true);
    expect(playWeek(c).week).toBe(34);
    const next=nextSeason(c);
    expect(next.season).toBe(2027);
    expect(next.week).toBe(0);
  });
});