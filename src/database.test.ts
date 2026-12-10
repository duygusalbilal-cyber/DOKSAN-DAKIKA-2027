import bundledFootball,{footballCoverage} from "./bundledFootball";
import {describe,it,expect} from "vitest";
import {
  emptyDatabase,validateDatabase,applyTransfer,mergeDatabases
} from "./database";

describe("DD27 Database",()=>{
  function fixture(){
    const d=emptyDatabase();
    d.countries=[{id:"tr",name:"Turkiye"}];
    d.leagues=[{
      id:"l1",countryId:"tr",name:"Test ligi",tier:1
    }];
    d.clubs=[
      {id:"a",leagueId:"l1",name:"Test A",city:"",stadium:""},
      {id:"b",leagueId:"l1",name:"Test B",city:"",stadium:""}
    ];
    d.players=[{
      id:"p",clubId:"a",name:"Test oyuncu",
      birthDate:"2000-01-01",nationality:"TR",
      position:"FV",source:"Test"
    }];
    return d;
  }

  it("ships source-backed leagues with full squads and a goalkeeper per club",()=>{
    const d=validateDatabase(bundledFootball);
    const counts=new Map<string,{total:number;keeper:boolean}>();
    for(const p of d.players){
      const tally=counts.get(p.clubId)??{total:0,keeper:false};
      tally.total++;tally.keeper||=p.position==="KL";
      counts.set(p.clubId,tally);
    }
    expect(d.leagues.length).toBeGreaterThan(0);
    expect(d.players).toHaveLength(footballCoverage.counts.players);
    expect(d.clubs.every(club=>(counts.get(club.id)?.total??0)>=11&&counts.get(club.id)?.keeper)).toBe(true);
  });
  it("accepts an empty database",()=>{
    expect(validateDatabase(emptyDatabase()).version).toBe(1);
  });

  it("rejects duplicate IDs",()=>{
    const d=fixture();
    d.clubs.push({...d.clubs[0]});
    expect(()=>validateDatabase(d)).toThrow();
  });

  it("rejects broken club references",()=>{
    const d=fixture();
    d.players[0].clubId="missing";
    expect(()=>validateDatabase(d)).toThrow();
  });

  it("rejects invalid dates",()=>{
    const d=fixture();
    d.players[0].birthDate="2000-02-31";
    expect(()=>validateDatabase(d)).toThrow();
  });

  it("applies a transfer without mutating original data",()=>{
    const d=fixture();
    const next=applyTransfer(d,{
      id:"t",playerId:"p",fromClubId:"a",toClubId:"b",
      date:"2026-07-01",type:"Bonservis",
      fee:1000000,source:"Test"
    });
    expect(next.players[0].clubId).toBe("b");
    expect(next.transfers).toHaveLength(1);
    expect(d.players[0].clubId).toBe("a");
  });
  it("merges source packages while preserving local club metadata",()=>{
    const local=fixture(), incoming=fixture();
    local.clubs[0].stadiumCapacity=22000;
    local.clubs[0].president="Local";
    incoming.clubs[0].source="Imported";
    incoming.clubs.push({id:"new",leagueId:"l1",name:"New",city:"",stadium:""});
    const merged=mergeDatabases(local,incoming);
    expect(merged.clubs).toHaveLength(3);
    expect(merged.clubs[0]).toMatchObject({stadiumCapacity:22000,president:"Local",source:"Imported"});
  });
});