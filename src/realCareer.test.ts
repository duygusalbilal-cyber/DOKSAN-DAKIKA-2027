import {describe,it,expect} from "vitest";
import {emptyDatabase} from "./database";
import {createRealCareer,realSchedule} from "./realCareer";
import {playWeek,standings} from "./engine";

function fixture(){
  const d=emptyDatabase();

  d.countries=[{id:"test",name:"Test"}];
  d.leagues=[{
    id:"league",countryId:"test",
    name:"Test League",tier:1
  }];

  d.clubs=Array.from({length:4},(_,i)=>({
    id:"c"+i,
    leagueId:"league",
    name:"Test Club "+i,
    city:"",
    stadium:""
  }));

  d.players=d.clubs.flatMap(c=>
    Array.from({length:11},(_,i)=>({
      id:c.id+"p"+i,
      clubId:c.id,
      name:"Test Player "+i,
      birthDate:"2000-01-01",
      nationality:"",
      position:i===0?"KL":"OS",
      source:"Unit test only"
    }))
  );

  return d;
}

describe("Real data career",()=>{
  it("imports clubs and players without generating names",()=>{
    const d=fixture();
    const c=createRealCareer(d,"Manager","league","c0");
    expect(c.clubs).toHaveLength(4);
    expect(c.players).toHaveLength(44);
    expect(c.fixtures).toHaveLength(6);
    expect(c.players[0].name).toBe(d.players[0].name);
    expect(c.databaseMode).toBe("real");
  });

  it("rejects incomplete squads",()=>{
    const d=fixture();
    d.players.pop();
    expect(()=>createRealCareer(
      d,"Manager","league","c0"
    )).toThrow();
  });

  it("rejects invalid club selection",()=>{
    expect(()=>createRealCareer(
      fixture(),"Manager","league","missing"
    )).toThrow();
  });

  it("supports odd team counts",()=>{
    const rounds=realSchedule([0,1,2,3,4]);
    expect(rounds).toHaveLength(10);
    const matches=rounds.flat();
    expect(matches).toHaveLength(20);
    expect(matches.every(m=>m.home>=0&&m.away>=0)).toBe(true);
    expect(new Set(matches.map(
      m=>m.home+"-"+m.away
    )).size).toBe(20);
  });

  it("runs imported careers in the match engine",()=>{
    let c=createRealCareer(
      fixture(),"Manager","league","c0"
    );

    const next=playWeek(c,()=>0.5);
    expect(next.week).toBe(1);
    expect(standings(next).every(t=>t.p===1)).toBe(true);
  });
  it("runs multiple selected leagues without interleague fixtures",()=>{
    const d=fixture();
    d.leagues.push({id:"second",countryId:"test",name:"Second League",tier:2});
    d.clubs.slice().forEach(club=>d.clubs.push({...club,id:"b"+club.id,leagueId:"second"}));
    d.players.slice().forEach(player=>d.players.push({...player,id:"b"+player.id,clubId:"b"+player.clubId}));
    const c=createRealCareer(d,"Manager","league","c0",["second"]);
    expect(c.leagues).toHaveLength(2);
    expect(c.fixtures[0]).toHaveLength(4);
    expect(c.fixtures.flat().every(match=>c.clubs[match.home].leagueId===c.clubs[match.away].leagueId)).toBe(true);
    expect(standings(c)).toHaveLength(4);
  });
});