import {validateDatabase} from "./database";
import type {Database} from "./database";
import {schedule,leagueFixtures} from "./engine";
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
    throw Error("Geçersiz lig");

  if(ids.length%2===0)return schedule(ids);

  const bye=-1;
  if(ids.includes(bye))throw Error("Geçersiz kulüp kimliği");

  return schedule([...ids,bye]).map(round=>
    round.filter(m=>m.home!==bye && m.away!==bye)
  );
}

export function createRealCareer(
  database:Database,
  manager:string,
  leagueId:string,
  selectedClubId:string,
  extraLeagueIds:string[]=[]
):RealCareer {
  const d=validateDatabase(database);

  if(!manager.trim())throw Error("Teknik direktör adı gerekli");

  const league=d.leagues.find(l=>l.id===leagueId);
  if(!league)throw Error("Lig bulunamadı");

  const activeIds=new Set([leagueId,...extraLeagueIds]);
  const leagues=d.leagues.filter(candidate=>activeIds.has(candidate.id));
  if(leagues.length!==activeIds.size)throw Error("Seçilen liglerden biri bulunamadı.");
  const sourceClubs=d.clubs.filter(c=>activeIds.has(c.leagueId));
  for(const active of leagues){
    if(sourceClubs.filter(club=>club.leagueId===active.id).length<2)
      throw Error("Ligde en az iki kulüp gerekli: "+active.name);
  }

  if(sourceClubs.length<2)
    throw Error("En az iki kulüp gerekli");

  const selected=sourceClubs.findIndex(c=>c.id===selectedClubId&&c.leagueId===leagueId);
  if(selected<0)throw Error("Kulüp bulunamadı");

  const ids=new Map(sourceClubs.map((c,i)=>[c.id,i]));

  const clubs:Club[]=sourceClubs.map((c,id)=>({
    id,
    name:c.name, leagueId:c.leagueId, city:c.city, source:c.source,
    stadium:c.stadium, president:c.president, stadiumCapacity:c.stadiumCapacity,
    strength:65,
    budget:5000000,
    color:"#26e88a"
  }));

  const sourcePlayers=d.players.filter(p=>ids.has(p.clubId));

  for(const c of sourceClubs){
    const squad=sourcePlayers.filter(p=>p.clubId===c.id);
    if(squad.length<11||!squad.some(p=>p.position==="KL"))
      throw Error("En az 11 oyuncu ve bir kaleci gerekli: "+c.name);
  }

  const players:Player[]=sourcePlayers.map((p,id)=>{
    let age=0;
    let seed=0;
    for(const char of p.id)seed=(Math.imul(seed,31)+char.charCodeAt(0))>>>0;
    const ability=52+seed%25;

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
      birthDate:p.birthDate,
      nationality:p.nationality,
      source:p.source,
      sourceId:p.id,
      ability,
      potential:Math.min(99,ability+4+(seed>>>8)%13),
      value:Math.round(ability**3*4)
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
    fixtures:leagueFixtures(clubs),
    leagues,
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