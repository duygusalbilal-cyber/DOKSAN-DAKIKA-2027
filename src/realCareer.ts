import {evaluatePlayer,marketValue,rating,weeklyWage} from "./playerRatings";
import {sourceDatabase,validateDatabase} from "./database";
import type {Database,RealPlayer} from "./database";
import {schedule,leagueFixtures} from "./engine";
import {officialColors} from "./clubColors";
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
    ...kitColors(c.name,c.colors)
  }));

  const sourcePlayers=d.players.filter(p=>ids.has(p.clubId));

  for(const c of sourceClubs){
    const squad=sourcePlayers.filter(p=>p.clubId===c.id);
    if(squad.length<11||!squad.some(p=>p.position==="KL"))
      throw Error("En az 11 oyuncu ve bir kaleci gerekli: "+c.name);
  }

  const tiers=new Map(sourceClubs.map(club=>[club.id,leagues.find(x=>x.id===club.leagueId)?.tier??1]));
  const original=new Map(sourceDatabase().players.map(p=>[p.id,p]));
  const players:Player[]=sourcePlayers.map((p,id)=>scoutPlayer(
    {...p,performance:original.get(p.id)?.performance??p.performance},id,ids.get(p.clubId)!,tiers.get(p.clubId)??1));
  const byClub=new Map<number,Player[]>();
  for(const p of players){
    const list=byClub.get(p.clubId)??[];list.push(p);byClub.set(p.clubId,list);
  }
  for(const club of clubs){
    const squad=byClub.get(club.id)??[];
    const leading=squad.slice().sort((a,b)=>b.ability-a.ability).slice(0,11);
    club.strength=Math.round(leading.reduce((sum,p)=>sum+p.ability,0)/Math.max(1,leading.length));
    const wages=squad.reduce((sum,p)=>sum+weeklyWage(p),0);
    const squadValue=squad.reduce((sum,p)=>sum+p.value,0);
    club.budget=Math.max(350000,Math.round(wages*25+squadValue*.095));
  }

  return {
    version:1,
    shirtDataVersion:1,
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

const kitPalette=["#c8102e","#1b4fa0","#f2c500","#00843d","#6a1b9a","#ff6f00","#0097a7","#8d1b3d","#2e7d32","#1565c0","#d84315","#ad1457","#455a64","#f9a825","#004d40","#283593","#e53935","#5d4037"];
/** Kulüp renkleri: resmi Türk kulüp renkleri, sonra veritabanı renkleri, en son ada göre sabit bir renk. */
export function kitColors(name:string,colors?:string[]):{color:string;color2?:string}{
  const known=officialColors(name);
  if(known)return {color:known[0],color2:known[1]};
  const valid=(colors??[]).filter(x=>/^#[0-9a-f]{6}$/i.test(x)).map(x=>x.toLowerCase());
  if(valid.length)return {color:valid[0],color2:valid[1]&&valid[1]!==valid[0]?valid[1]:valid[0]==="#ffffff"?"#1d1d1b":"#ffffff"};
  return {color:clubColor(name)};
}

export function clubColor(name:string){
  let hash=0;
  for(const char of name)hash=(Math.imul(hash,31)+char.charCodeAt(0))>>>0;
  return kitPalette[hash%kitPalette.length];
}

export function scoutPlayer(p:RealPlayer,id:number,clubId:number,tier:number):Player{
  const age=ageAtSnapshot(p.birthDate);
  if(p.generated){
    const {ability,potential}=p.generated;
    return {id,clubId,name:p.name,age,position:p.position,birthDate:p.birthDate,nationality:p.nationality,source:p.source,
      sourceId:p.id,shirtNumber:p.shirtNumber,ability,potential,ratingVersion:1,simulated:p.sourceIdentity==="dd27-generated"||undefined,
      value:p.generated.value??marketValue({ability,potential,age,performance:{}})};
  }
  return {id,clubId,name:p.name,age,position:p.position,birthDate:p.birthDate,
    nationality:p.nationality,source:p.source,sourceId:p.id,shirtNumber:p.shirtNumber,...evaluatePlayer(age,p.position,tier,p.performance)};
}

function ageAtSnapshot(birthDate:string){
  if(!birthDate)return 0;
  const born=new Date(birthDate+"T00:00:00Z");
  return Math.max(0,2026-born.getUTCFullYear()-Number(born.getUTCMonth()===11&&born.getUTCDate()>10));
}

export function migrateCareerRatings(career:Career,database=sourceDatabase()):Career{
  const real=career as Partial<RealCareer>;
  if(real.databaseMode!=="real"||(career.shirtDataVersion===1&&career.players.every(p=>p.ratingVersion||p.simulated)))return career;
  const source=new Map(database.players.map(p=>[p.id,p]));
  const clubs=new Map(database.clubs.map(c=>[c.id,c]));
  const tiers=new Map(database.leagues.map(l=>[l.id,l.tier]));
  const updated=(p:Player,found:RealPlayer|undefined,tier:number)=>{
    const age=p.age||(found?.birthDate?Math.max(0,ageAtSnapshot(found.birthDate)+career.season-2026):0);
    const evaluated=evaluatePlayer(age,p.position,tier,found?.performance);
    let oldBaseline=65;
    if(p.sourceId){
      let seed=0;
      for(const char of p.sourceId)seed=(Math.imul(seed,31)+char.charCodeAt(0))>>>0;
      oldBaseline=52+seed%25;
    }
    const ability=rating(evaluated.ability+Math.max(0,p.ability-oldBaseline));
    const upgraded={...p,...evaluated,ability,age,potential:Math.max(ability,evaluated.potential),
      sourceId:p.sourceId??found?.id,birthDate:p.birthDate||found?.birthDate,
      nationality:p.nationality||found?.nationality,source:p.source||found?.source};
    return {...upgraded,value:marketValue(upgraded)};
  };
  let changed=career.shirtDataVersion!==1;
  const players=career.players.map(p=>{
    if(p.simulated)return p;
    const id=p.sourceId??real.sourcePlayerIds?.[p.id];
    const found=id?source.get(id):undefined;
    const sourceClub=found?real.sourceClubIds?.[p.clubId]===found.clubId:false;
    const shirtNumber=p.shirtNumber??(sourceClub?found?.shirtNumber:undefined);
    if(p.ratingVersion){
      if(shirtNumber===p.shirtNumber)return p;
      changed=true;return {...p,shirtNumber};
    }
    changed=true;
    const leagueId=(found?clubs.get(found.clubId)?.leagueId:undefined)??career.clubs.find(c=>c.id===p.clubId)?.leagueId;
    return {...updated(p,found,(leagueId?tiers.get(leagueId):undefined)??1),shirtNumber};
  });
  return changed?{...career,players,shirtDataVersion:1}:career;
}
