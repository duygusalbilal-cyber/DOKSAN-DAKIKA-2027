import {validateDatabase} from "./database";
import type {Database} from "./database";
import {schedule} from "./engine";
import type {Career,Club,Player,Match} from "./engine";

export interface RealCareer extends Career {
  databaseMode: "real";
  leagueName: string;
  countryName: string;
  sourceUpdatedAt: string;
  sourceClubIds: string[];
  sourcePlayerIds: string[];
}

export function realSchedule(ids:number[]):Match[][] {
  if(ids.length<2 || new Set(ids).size!==ids.length)
    throw Error("Invalid league");

  if(ids.length%2===0)return schedule(ids);

  const bye=-1;
  if(ids.includes(bye))throw Error("Invalid club ID");

  return schedule([...ids,bye]).map(round=>
    round.filter(m=>m.home!==bye && m.away!==bye)
  );
}

export function createRealCareer(
  database:Database,
  manager:string,
  leagueId:string,
  selectedClubId:string
):RealCareer {
  const d=validateDatabase(database);

  if(!manager.trim())throw Error("Manager name required");

  const league=d.leagues.find(l=>l.id===leagueId);
  if(!league)throw Error("League not found");

  const sourceClubs=d.clubs.filter(c=>c.leagueId===leagueId);

  if(sourceClubs.length<2)
    throw Error("At least two clubs required");

  const selected=sourceClubs.findIndex(c=>c.id===selectedClubId);
  if(selected<0)throw Error("Club not found");

  const ids=new Map(sourceClubs.map((c,i)=>[c.id,i]));

  const clubs:Club[]=sourceClubs.map((c,id)=>({
    id,
    name:c.name,
    stadium:c.stadium, president:c.president, stadiumCapacity:c.stadiumCapacity,
    strength:65,
    budget:5000000,
    color:"#26e88a"
  }));

  const sourcePlayers=d.players.filter(p=>ids.has(p.clubId));

  for(const c of sourceClubs){
    if(sourcePlayers.filter(p=>p.clubId===c.id).length<11)
      throw Error("Incomplete squad: "+c.name);
  }

  const players:Player[]=sourcePlayers.map((p,id)=>{
    let age=0;

    if(p.birthDate){
      const born=new Date(p.birthDate+"T00:00:00Z");
      age=2026-born.getUTCFullYear();
      if(born.getUTCMonth()>11 ||
        (born.getUTCMonth()===11 && born.getUTCDate()>10))
        age--;
    }

    return {
      id,
      clubId:ids.get(p.clubId)!,
      name:p.name,
      age:Math.max(0,age),
      position:p.position,
      ability:65,
      potential:65,
      value:0
    };
  });

  return {
    version:1,
    manager:manager.trim(),
    clubId:selected,
    season:2026,
    week:0,
    clubs,
    players,
    fixtures:realSchedule(clubs.map(c=>c.id)),
    databaseMode:"real",
    leagueName:league.name,
    countryName:d.countries.find(
      c=>c.id===league.countryId
    )?.name??"",
    sourceUpdatedAt:d.updatedAt,
    sourceClubIds:sourceClubs.map(c=>c.id),
    sourcePlayerIds:sourcePlayers.map(p=>p.id)
  };
}