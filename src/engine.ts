import {coachPlans as plans} from "./matchTactics";
import type {Plan} from "./matchTactics";
import {marketValue,rating} from "./playerRatings";
import type {PerformanceEvidence} from "./playerRatings";
import type {MatchSummary} from "./liveMatch";
import {uniqueName} from "./names";

export interface Player {
  id: number;
  clubId: number;
  name: string;
  age: number;
  birthDate?: string;
  nationality?: string;
  source?: string;
  sourceId?: string;
  shirtNumber?: number;
  preferredFoot?: "left"|"right"|"both";
  performance?: PerformanceEvidence;
  ratingVersion?: 1;
  development?: number;
  formHistory?:number[];
  simulated?: boolean;
  retired?: boolean;
  position: string;
  /** Ayrıntılı doğal mevki (SĞB, STP, DOS, SNT…). Yoksa positions.ts kararlı bir tahmin üretir. */
  detail?: string;
  /** Antrenmanla öğrenilen veya kayıtlı ek mevkiler. */
  altPositions?: string[];
  /** Antrenmanla kazanılan küçük özellik artışları (özellik başı en fazla +8). */
  trained?: Partial<Record<import("./playerRatings").Attribute,number>>;
  /** Bireysel programla öğrenilen roller. */
  trainedRoles?: string[];
  ability: number;
  potential: number;
  value: number;
}

export interface Club {
  id: number;
  name: string;
  strength: number;
  budget: number;
  color: string;
  /** İkincil renk; tanımlıysa tema bu iki renkten oluşur. */
  color2?: string;
  leagueId?: string;
  city?: string;
  source?: string;
  stadium?: string;
  president?: string;
  stadiumCapacity?: number;
  coachPlan?: Plan;
  coachSince?: number;
  /** Teknik direktör adı (sezon içi değişikliklerde atanır). */
  coach?: string;
}

export interface Match {
  home: number;
  away: number;
  hg?: number;
  ag?: number;
  report?: MatchSummary;
  competition?: string;
  winner?: number;
}

export interface Career {
  version: 1;
  shirtDataVersion?: 1;
  manager: string;
  clubId: number;
  season: number;
  week: number;
  clubs: Club[];
  players: Player[];
  fixtures: Match[][];
  leagues?: CareerLeague[];
  seasonArchive?: SeasonResult[];
  tournaments?: Tournament[];
}

export interface CareerLeague {
  id:string;
  name:string;
  countryId:string;
  tier:number;
  tieBreak?:"overall"|"headToHead";
  /** Grup başına doğrudan yükselen takım sayısı. */
  promote?:number;
  /** Grup başına play-off'a kalan takım sayısı (ör. 2.–5. sıralar için 4). */
  playoff?:number;
  /** Grup başına küme düşen takım sayısı. Tanımlıysa piramit kuralları kullanılır. */
  relegate?:number;
  /** Amatör il ligleri gibi bölgesel liglerde il adı. */
  region?:string;
}

export interface Tournament {
  id:string;
  name:string;
  teams:number[];
  byes:number[];
  winner?:number;
  promotion?:{upper:string;lower:string;challenged:number};
}

export interface SeasonResult {
  season:number;
  champions:{competition:string;clubId:number}[];
  leaders:SeasonPlayerStats[];
  awards?:{title:string;playerId:number}[];
  coachingChanges?:number[];
  fixtures:Match[][];
}

const names = [
  "İstanbul Yıldızları", "Boğaziçi FK", "Ankara Kartalları",
  "İzmir Körfez", "Bursa Yeşilordu", "Trabzon Fırtına",
  "Antalya Güneş", "Adana Şimşek", "Konya Anadolu",
  "Samsun Kuzey", "Eskişehir Demir", "Kayseri Hisar",
  "Gaziantep Zafer", "Sivas Yiğitler", "Rize Doğa",
  "Kocaeli Sanayi", "Sakarya Nehir", "Mersin Akdeniz"
];

const palette=["#c8102e","#1b4fa0","#f2c500","#00843d","#6a1b9a","#ff6f00","#0097a7","#212121","#8d1b3d","#2e7d32","#1565c0","#d84315","#ad1457","#455a64","#f9a825","#004d40","#b71c1c","#283593"];

export function createWorld() {
  const clubs: Club[] = names.map((name,id) => ({
    id, name,
    strength: 82-id,
    budget: (30-id)*1000000,
    color: palette[id%palette.length]
  }));
  const taken=new Set<string>();
  const players: Player[] = clubs.flatMap(c =>
    Array.from({length:25},(_,i) => {
      const id = c.id*25+i;
      const ability = Math.max(40,c.strength+(id*17%15)-7);
      const {name,nationality}=uniqueName(id+1,"TUR",taken,.15);
      return {
        id, clubId:c.id, name, nationality,
        age:18+(id*7%17),
        position:i<3?"KL":i<11?"DF":i<20?"OS":"FV",
        ability,
        potential:Math.min(99,ability+id%14),
        value:Math.round(ability*ability*ability*5)
      };
    })
  );
  return {clubs,players};
}

export function schedule(ids:number[]): Match[][] {
  if(ids.length<2 || new Set(ids).size!==ids.length)
    throw Error("Invalid league");
  if(ids.length%2){
    let bye=-1;
    while(ids.includes(bye))bye--;
    return schedule([...ids,bye]).map(round=>
      round.filter(m=>m.home!==bye&&m.away!==bye)
    );
  }
  const rotation = [...ids];
  const rounds: Match[][] = [];
  for(let r=0;r<ids.length-1;r++){
    const matches:Match[]=[];
    for(let i=0;i<ids.length/2;i++){
      const a=rotation[i];
      const b=rotation[ids.length-1-i];
      matches.push(r%2 ? {home:b,away:a}:{home:a,away:b});
    }
    rounds.push(matches);
    rotation.splice(1,0,rotation.pop()!);
  }
  return [...rounds,...rounds.map(round =>
    round.map(m=>({home:m.away,away:m.home}))
  )];
}

export function newCareer(manager:string,clubId:number):Career {
  const world=createWorld();
  if(!manager.trim() || !world.clubs.some(c=>c.id===clubId))
    throw Error("Geçersiz kariyer");
  return {
    version:1, manager:manager.trim(),clubId,
    season:2026,week:0,...world,
    fixtures:schedule(world.clubs.map(c=>c.id))
  };
}

function poisson(lambda:number, rng:()=>number):number {
  const limit=Math.exp(-lambda);
  let p=1,k=0;
  do {k++;p*=rng();} while(p>limit && k<20);
  return k-1;
}

export function squadStrength(c:Career,clubId:number){
  const squad=c.players.filter(p=>p.clubId===clubId)
    .sort((a,b)=>Number(b.position==="KL")-Number(a.position==="KL")||b.ability-a.ability);
  const lineup=[...squad.filter(p=>p.position==="KL").slice(0,1),...squad.filter(p=>p.position!=="KL").slice(0,10)];
  return lineup.length?lineup.reduce((sum,p)=>sum+p.ability,0)/lineup.length:
    c.clubs.find(club=>club.id===clubId)?.strength??50;
}

export function playWeek(c:Career,rng=Math.random):Career {
  if(c.week>=c.fixtures.length)return c;
  const next:Career={...c,fixtures:c.fixtures.map((round,index)=>index===c.week?round.map(match=>({...match})):round)};
  for(const m of next.fixtures[next.week]){
    const h=c.clubs.find(x=>x.id===m.home)!;
    const a=c.clubs.find(x=>x.id===m.away)!;
    const diff=((h.id===c.clubId?h.strength:squadStrength(c,h.id))-(a.id===c.clubId?a.strength:squadStrength(c,a.id)))/30;
    m.hg=poisson(Math.max(.25,1.5+diff),rng);
    m.ag=poisson(Math.max(.25,1.15-diff),rng);
  }
  next.week++;
  return next;
}

export function standings(c:Career,leagueId=c.clubs.find(club=>club.id===c.clubId)?.leagueId){
  const rows=c.clubs.filter(club=>leagueId===undefined||club.leagueId===leagueId).map(club=>({
    ...club,p:0,w:0,d:0,l:0,gf:0,ga:0,pts:0
  }));
  const map=new Map(rows.map(r=>[r.id,r]));
  for(const round of c.fixtures){
    for(const m of round){
      if(m.hg===undefined||m.ag===undefined||m.competition?.startsWith("cup:"))continue;
      const h=map.get(m.home),a=map.get(m.away);
      if(!h||!a)continue;
      h.p++;a.p++;
      h.gf+=m.hg;h.ga+=m.ag;
      a.gf+=m.ag;a.ga+=m.hg;
      if(m.hg>m.ag){h.w++;a.l++;h.pts+=3;}
      else if(m.hg<m.ag){a.w++;h.l++;a.pts+=3;}
      else {h.d++;a.d++;h.pts++;a.pts++;}
    }
  }
  const overall=(a:typeof rows[number],b:typeof rows[number])=>
    (b.gf-b.ga)-(a.gf-a.ga)||b.gf-a.gf||a.name.localeCompare(b.name,"tr");
  if(c.leagues?.find(league=>league.id===leagueId)?.tieBreak!=="headToHead")
    return rows.sort((a,b)=>b.pts-a.pts||overall(a,b));
  const mini=new Map(rows.map(row=>[row.id,{points:0,gd:0}]));
  for(const match of c.fixtures.flat()){
    if(match.hg===undefined||match.ag===undefined||match.competition?.startsWith("cup:"))continue;
    const home=map.get(match.home),away=map.get(match.away);
    if(!home||!away||home.pts!==away.pts)continue;
    const h=mini.get(home.id)!,a=mini.get(away.id)!;
    h.points+=match.hg>match.ag?3:match.hg===match.ag?1:0;
    a.points+=match.ag>match.hg?3:match.hg===match.ag?1:0;
    h.gd+=match.hg-match.ag;a.gd+=match.ag-match.hg;
  }
  return rows.sort((a,b)=>b.pts-a.pts||
    mini.get(b.id)!.points-mini.get(a.id)!.points||mini.get(b.id)!.gd-mini.get(a.id)!.gd||overall(a,b));
}

export function recentForm(c:Career,id:number){
  let games=0,value=0;
  for(let index=Math.min(c.week,c.fixtures.length)-1;index>=0&&games<5;index--){
    const report=c.fixtures[index].find(m=>m.report?.minutes?.[id])?.report;
    if(!report)continue;
    const line=report.players[id];
    value+=(line?.goals??0)*1.2+(line?.assists??0)*.7-(line?.red?1.5:0)+(report.minutes?.[id]??0)/180;
    games++;
  }
  return games?Math.max(1,Math.min(10,6+value/games)):undefined;
}

export function leagueFixtures(clubs:Club[]):Match[][]{
  const groups=new Map<string,number[]>();
  for(const club of clubs){
    const key=club.leagueId??"fictional";
    const group=groups.get(key)??[];
    group.push(club.id);groups.set(key,group);
  }
  const rounds:Match[][]=[];
  for(const [key,ids] of groups)if(ids.length>=2){
    schedule(ids).forEach((round,index)=>{
      (rounds[index]??=[]).push(...round.map(match=>({...match,competition:key})));
    });
  }
  return rounds;
}

export interface SeasonPlayerStats {
  playerId:number;
  goals:number;
  assists:number;
  appearances?:number;
  minutes?:number;
  yellow?:number;
  red?:number;
}

export function seasonLeaders(fixtures:Match[][]){
  const totals=new Map<number,SeasonPlayerStats>();
  for(const match of fixtures.flat()){
    const report=match.report;
    if(!report)continue;
    const played=new Set([...Object.keys(report.players),...Object.keys(report.minutes??{})]);
    for(const id of played){
      const playerId=Number(id);
      const player=totals.get(playerId)??{playerId,goals:0,assists:0};
      const line=report.players[playerId];
      const minutes=report.minutes?.[playerId]??0;
      player.goals+=line?.goals??0;player.assists+=line?.assists??0;
      player.appearances=(player.appearances??0)+Number(minutes>0);
      player.minutes=(player.minutes??0)+minutes;
      player.yellow=(player.yellow??0)+(line?.yellow??0);
      player.red=(player.red??0)+Number(line?.red??false);
      totals.set(playerId,player);
    }
  }
  return [...totals.values()].sort((a,b)=>b.goals-a.goals||b.assists-a.assists);
}

/**
 * Çok gruplu lig piramidi (ör. Türkiye: Süper Lig → 1. Lig → 2. Lig grupları → 3. Lig grupları → PGL → il amatör ligleri).
 * Her kademe arasında düşen takım sayısı kadar takım yükselir; böylece grup büyüklükleri korunur.
 * Yükselenler: önce grup birincileri, sonra play-off bölgesindeki takımlar sıra ve maç başı puana göre.
 * Takımlar boşalan yerlere, aynı şehir/il kulüplerinin bulunduğu gruplara öncelik verilerek yerleştirilir.
 */
export function pyramidMoves(c:Career){
 const moves=new Map<number,string>();
 const leagues=c.leagues??[];
 const countries=new Set(leagues.filter(l=>l.relegate!==undefined).map(l=>l.countryId));
 const clubById=new Map(c.clubs.map(club=>[club.id,club]));
 const regionOf=(clubId:number)=>{
   const club=clubById.get(clubId);
   const league=leagues.find(l=>l.id===club?.leagueId);
   return (league?.region??club?.city??"").toLocaleLowerCase("tr");
 };
 for(const country of countries){
   const tiers=[...new Set(leagues.filter(l=>l.countryId===country).map(l=>l.tier))].sort((a,b)=>a-b);
   const size=new Map(leagues.map(l=>[l.id,c.clubs.filter(club=>club.leagueId===l.id).length]));
   for(let i=0;i<tiers.length-1;i++){
     const upper=leagues.filter(l=>l.countryId===country&&l.tier===tiers[i]&&l.relegate!==undefined);
     const lower=leagues.filter(l=>l.countryId===country&&l.tier===tiers[i+1]);
     if(!upper.length||!lower.length||tiers[i+1]!==tiers[i]+1)continue;
     const down:number[]=[];
     for(const league of upper){
       const table=standings(c,league.id);
       if(table.length<4||!league.relegate||league.relegate<=0)continue;
       down.push(...table.slice(-Math.min(league.relegate??0,table.length-2)).map(row=>row.id));
     }
     const candidates=lower.flatMap(league=>standings(c,league.id).map((row,index)=>({
       id:row.id,league,position:index+1,ppg:row.p?row.pts/row.p:0,
       zone:index<(league.promote??1)?0:index<(league.promote??1)+(league.playoff??0)?1:2
     }))).filter(row=>row.zone<2||!lower.some(l=>l.promote!==undefined||l.playoff!==undefined));
     candidates.sort((a,b)=>a.zone-b.zone||a.position-b.position||b.ppg-a.ppg||a.id-b.id);
     const up=candidates.slice(0,down.length).map(row=>row.id);
     const relegated=down.slice(0,up.length);
     const place=(ids:number[],groups:CareerLeague[],leaving:number[])=>{
       const vacancy=new Map(groups.map(g=>[g.id,0]));
       for(const id of leaving){
         const from=clubById.get(id)?.leagueId;
         if(from&&vacancy.has(from))vacancy.set(from,(vacancy.get(from)??0)+1);
       }
       for(const id of ids){
         const region=regionOf(id);
         const scored=groups.map(g=>{
           const regional=g.region!==undefined?Number(g.region.toLocaleLowerCase("tr")===region)*100:
             Math.min(4,c.clubs.filter(club=>club.leagueId===g.id&&regionOf(club.id)===region).length);
           return {g,score:regional+(vacancy.get(g.id)??0)*10};
         }).sort((a,b)=>b.score-a.score);
         const target=scored[0]?.g;
         if(!target)continue;
         moves.set(id,target.id);
         vacancy.set(target.id,(vacancy.get(target.id)??0)-1);
       }
     };
     // Yükselenler düşenlerin, düşenler yükselenlerin boşalttığı yerleri doldurur.
     place(up,upper,relegated);
     place(relegated,lower,up);
   }
 }
 return moves;
}

function promotionPairs(c:Career){
 const pairs:{upper:CareerLeague;lower:CareerLeague}[]=[];
 for(const upper of c.leagues??[]){
   const upperGroups=c.leagues?.filter(league=>league.countryId===upper.countryId&&league.tier===upper.tier)??[];
   const lowerGroups=c.leagues?.filter(league=>league.countryId===upper.countryId&&league.tier===upper.tier+1)??[];
   if(upper.relegate!==undefined)continue;
   if(upperGroups.length===1&&lowerGroups.length===1)pairs.push({upper,lower:lowerGroups[0]});
 }
 return pairs;
}

function createTournaments(c:Career):Tournament[]{
 const countries=new Set(c.leagues?.map(league=>league.countryId)??["fictional"]);
 const tournaments:Tournament[]=[];
 for(const country of countries){
   const teams=c.leagues?c.clubs.filter(club=>c.leagues?.some(l=>l.id===club.leagueId&&l.countryId===country&&l.tier<=4)):c.clubs;
   if(teams.length>=4)tournaments.push({id:"cup:national:"+country,name:country==="fictional"?"Ulusal Kupa":country+" Ulusal Kupası",teams:teams.map(x=>x.id),byes:[]});
 }
 const nations=[...countries].flatMap(country=>{
   const top=c.leagues?.filter(league=>league.countryId===country&&league.tier===1)??[];
   if(top.length!==1)return [];
   const leader=standings(c,top[0].id)[0];
   return leader?[leader.id]:[];
 });
 const european=new Set(["TUR","ENG","FRA","DEU","ITA","ESP","NLD","BEL","PRT","AUT","CHE","SCO","GRC","CZE","POL","UKR","NOR","SWE","DNK","CRO","SRB","ROU","HUN","CYP","ISR","FIN","ISL","IRL","WAL","NIR","SVK","SVN","BGR"]);
 const europeanTiers=(c.leagues??[]).filter(league=>league.tier===1&&european.has(league.countryId));
 const inEurope=new Set(europeanTiers.flatMap(league=>standings(c,league.id).map(club=>club.id)));
 const regionals=[
   ["champions","Şampiyonlar Ligi",0],["europa","Avrupa Ligi",1],["conference","Konferans Ligi",2]
 ] as const;
 for(const [id,name,rank] of regionals){
   const teams=europeanTiers.flatMap(league=>{
     const club=standings(c,league.id)[rank];
     return club?[club.id]:[];
   });
   if(teams.length>=2)tournaments.push({id:`cup:europe:${id}`,name,teams,byes:[]});
 }
 const world=nations.filter(id=>!inEurope.has(id));
 if(world.length>=2)tournaments.push({id:"cup:international",name:"Uluslararası Kulüp Kupası",teams:world,byes:[]});
 for(const {upper,lower} of promotionPairs(c)){
   const a=standings(c,upper.id),b=standings(c,lower.id);
   if(a.length>=4&&b.length>=4)tournaments.push({
     id:"cup:playoff:"+lower.id,name:lower.name+" Yükselme Play-off'u",
     teams:[a[a.length-2].id,b[1].id,b[2].id],byes:[],promotion:{upper:upper.id,lower:lower.id,challenged:a[a.length-2].id}
   });
 }
 return tournaments;
}

export function extendCompetitions(c:Career):Career{
 if(c.week!==c.fixtures.length)return c;
 const last=c.fixtures[c.week-1]??[];
 let tournaments=c.tournaments??createTournaments(c);
 const played=tournaments.find(x=>x.id===last[0]?.competition);
 if(played){
   const winners=last.map(match=>match.winner).filter((id):id is number=>id!==undefined);
   if(winners.length!==last.length)throw Error("Eleme maçının galibi belirlenemedi.");
   const teams=[...played.byes,...winners];
   tournaments=tournaments.map(t=>t===played?{...t,teams,byes:[],winner:teams.length===1?teams[0]:undefined}:t);
 }
 const active=tournaments.find(t=>t.winner===undefined);
 if(!active)return {...c,tournaments};
 const count=active.teams.length;
 const bracket=2**Math.ceil(Math.log2(count));
 const byes=active.teams.slice(0,bracket-count);
 const playing=active.teams.slice(byes.length);
 const round:Match[]=Array.from({length:playing.length/2},(_,i)=>({
   home:playing[i],away:playing[playing.length-i-1],competition:active.id
 }));
 return {...c,tournaments:tournaments.map(t=>t===active?{...t,byes}:t),fixtures:[...c.fixtures,round]};
}

export function nextSeason(c:Career):Career {
  if(c.week<c.fixtures.length)return c;
  const champions=(c.leagues??[{id:"fictional",name:(c as Career & {leagueName?:string}).leagueName??"Türkiye Ulusal Ligi",countryId:"",tier:1}])
    .flatMap(league=>{
      const champion=standings(c,c.leagues?league.id:undefined)[0];
      return champion?[{competition:league.name,clubId:champion.id}]:[];
    });
  for(const tournament of c.tournaments??[]){
    if(tournament.winner!==undefined&&!tournament.promotion)champions.push({competition:tournament.name,clubId:tournament.winner});
  }
  const placement=new Map<number,string>();
  for(const {upper,lower} of promotionPairs(c)){
    const upperTable=standings(c,upper.id),lowerTable=standings(c,lower.id);
    if(upperTable.length<3||lowerTable.length<3)continue;
    placement.set(upperTable[upperTable.length-1].id,lower.id);
    placement.set(lowerTable[0].id,upper.id);
  }
  for(const tournament of c.tournaments??[]){
    const rule=tournament.promotion;
    if(rule&&tournament.winner!==undefined&&tournament.winner!==rule.challenged&&!placement.has(tournament.winner)&&!placement.has(rule.challenged)){
      placement.set(tournament.winner,rule.upper);
      placement.set(rule.challenged,rule.lower);
    }
  }
  for(const [clubId,leagueId] of pyramidMoves(c))if(!placement.has(clubId))placement.set(clubId,leagueId);
  const leaders=seasonLeaders(c.fixtures);
 const award=(title:string,eligible:SeasonPlayerStats|undefined)=>eligible?[{title,playerId:eligible.playerId}]:[];
 const awards=[...award("Gol kralı",leaders.find(row=>row.goals>0)),
   ...award("Asist kralı",leaders.slice().sort((a,b)=>b.assists-a.assists).find(row=>row.assists>0))];
 const coachingChanges:number[]=[];
 const tables=new Map((c.leagues??[{id:""}]).map(league=>[league.id,standings(c,league.id||undefined)]));
 const clubs=c.clubs.map(club=>{
   const table=tables.get(club.leagueId??"")??[];
   const position=table.findIndex(row=>row.id===club.id);
   const change=club.id!==c.clubId&&position>=0&&position>=table.length-3;
   if(change)coachingChanges.push(club.id);
   const coachPlan=change?plans[((plans as readonly string[]).indexOf(club.coachPlan??"Dengeli")+1)%plans.length]:club.coachPlan;
   return {...club,leagueId:placement.get(club.id)??club.leagueId,coachPlan,coachSince:change?c.season+1:club.coachSince,coach:change?undefined:club.coach};
 });
  return {
    ...c,season:c.season+1,week:0,clubs,tournaments:undefined,
    players:c.players.map(p=>{
      if(p.age===0||p.retired)return p;
      const age=p.age+1;
      const decline=age>(p.position==="KL"?34:31)?Math.min(3,1+Math.floor((age-(p.position==="KL"?34:31))/4)):0;
      // Yönetilen kulübün oyuncuları haftalık gelişir; diğer kulüplerin oyuncuları sezon arasında gelişir.
      const room=Math.max(0,p.potential-p.ability);
      const growth=p.clubId!==c.clubId&&p.clubId>=0&&age<=28?Math.round(room*(age<=19?.3:age<=22?.24:age<=25?.15:.07)):0;
      const ability=rating(p.ability-decline+growth);
      const potential=Math.max(ability,rating(p.potential-decline));
      const player={...p,age,ability,potential};
      return p.ratingVersion?{...player,value:marketValue(player)}:player;
    }),
    fixtures:c.leagues?leagueFixtures(clubs):schedule(clubs.map(x=>x.id)),
    seasonArchive:[...(c.seasonArchive??[]),{season:c.season,champions,leaders,awards,coachingChanges,fixtures:c.fixtures}]
  };
}
