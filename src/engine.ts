import type {MatchSummary} from "./liveMatch";

export interface Player {
  id: number;
  clubId: number;
  name: string;
  age: number;
  birthDate?: string;
  nationality?: string;
  source?: string;
  sourceId?: string;
  simulated?: boolean;
  position: string;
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
  stadium?: string;
  president?: string;
  stadiumCapacity?: number;
}

export interface Match {
  home: number;
  away: number;
  hg?: number;
  ag?: number;
  report?: MatchSummary;
}

export interface Career {
  version: 1;
  manager: string;
  clubId: number;
  season: number;
  week: number;
  clubs: Club[];
  players: Player[];
  fixtures: Match[][];
}

const names = [
  "İstanbul Yıldızları", "Boğaziçi FK", "Ankara Kartalları",
  "İzmir Körfez", "Bursa Yeşilordu", "Trabzon Fırtına",
  "Antalya Güneş", "Adana Şimşek", "Konya Anadolu",
  "Samsun Kuzey", "Eskişehir Demir", "Kayseri Hisar",
  "Gaziantep Zafer", "Sivas Yiğitler", "Rize Doğa",
  "Kocaeli Sanayi", "Sakarya Nehir", "Mersin Akdeniz"
];

const first = [
  "Arda","Emir","Kerem","Mert","Efe","Barış","Deniz",
  "Can","Yiğit","Oğuz","Burak","Kaan","Ali","Umut",
  "Berk","Onur","Selim","Tolga","Eren","Yusuf"
];

const last = [
  "Yılmaz","Kaya","Demir","Çelik","Şahin","Aydın",
  "Koç","Arslan","Öztürk","Aksoy","Kurt","Güneş",
  "Yıldız","Doğan","Tekin","Kaplan","Acar","Polat",
  "Erdem","Bulut","Keskin","Çetin","Kılıç"
];

export function createWorld() {
  const clubs: Club[] = names.map((name,id) => ({
    id, name,
    strength: 82-id,
    budget: (30-id)*1000000,
    color: ["#26e88a","#4388ff","#ff5656","#eac84a"][id%4]
  }));

  const players: Player[] = clubs.flatMap(c =>
    Array.from({length:25},(_,i) => {
      const id = c.id*25+i;
      const ability = Math.max(40,c.strength+(id*17%15)-7);
      return {
        id, clubId:c.id,
        name:first[id%first.length]+" "+last[Math.floor(id/20)%last.length],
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
  const next:Career=JSON.parse(JSON.stringify(c));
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

export function standings(c:Career){
  const rows=c.clubs.map(club=>({
    ...club,p:0,w:0,d:0,l:0,gf:0,ga:0,pts:0
  }));
  const map=new Map(rows.map(r=>[r.id,r]));
  for(const round of c.fixtures){
    for(const m of round){
      if(m.hg===undefined || m.ag===undefined)continue;
      const h=map.get(m.home)!;
      const a=map.get(m.away)!;
      h.p++;a.p++;
      h.gf+=m.hg;h.ga+=m.ag;
      a.gf+=m.ag;a.ga+=m.hg;
      if(m.hg>m.ag){h.w++;a.l++;h.pts+=3;}
      else if(m.hg<m.ag){a.w++;h.l++;a.pts+=3;}
      else {h.d++;a.d++;h.pts++;a.pts++;}
    }
  }
  return rows.sort((a,b)=>b.pts-a.pts ||
    (b.gf-b.ga)-(a.gf-a.ga) || b.gf-a.gf ||
    a.name.localeCompare(b.name,"tr"));
}

export function nextSeason(c:Career):Career {
  if(c.week<c.fixtures.length)return c;
  return {
    ...c,season:c.season+1,week:0,
    players:c.players.map(p=>({...p,age:p.sourceId&&!p.birthDate?p.age:p.age+1})),
    fixtures:schedule(c.clubs.map(x=>x.id))
  };
}