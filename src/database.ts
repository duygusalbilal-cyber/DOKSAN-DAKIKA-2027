import type {PerformanceEvidence} from "./playerRatings";
import bundledFootball from "./bundledFootball";
import {withTurkishPyramid} from "./turkishPyramid";
export {footballCoverage} from "./bundledFootball";
export interface Country {
  id: string;
  name: string;
}

export interface League {
  id: string;
  countryId: string;
  name: string;
  tier: number;
  tieBreak?: "overall" | "headToHead";
  promote?: number;
  playoff?: number;
  relegate?: number;
  region?: string;
}

export interface RealClub {
  id: string;
  leagueId: string;
  name: string;
  /** Resmi kulüp renkleri (birincil, ikincil). */
  colors?: string[];
  city: string;
  stadium: string;
  president?: string;
  stadiumCapacity?: number;
  source?: string;
}

export interface RealPlayer {
  id: string;
  clubId: string;
  name: string;
  birthDate: string;
  nationality: string;
  position: string;
  source: string;
  sourceIdentity?: string;
  shirtNumber?: number;
  performance?: PerformanceEvidence;
  /** Kaynakta kadrosu olmayan alt lig kulüpleri için oyunun ürettiği oyuncu puanları. */
  generated?: {ability:number;potential:number;value?:number};
}

let source:Database|undefined;
export function sourceDatabase():Database {
 source??=withTurkishPyramid(bundledFootball as Database);
 return source;
}

export interface Transfer {
  id: string;
  playerId: string;
  fromClubId: string;
  toClubId: string;
  date: string;
  type: string;
  fee: number | null;
  source: string;
}

export interface Database {
  version: 1;
  season: string;
  updatedAt: string;
  revision?: number;
  countries: Country[];
  leagues: League[];
  clubs: RealClub[];
  players: RealPlayer[];
  transfers: Transfer[];
}

export function emptyDatabase(): Database {
  return {
    version: 1,
    season: "2026/2027",
    updatedAt: new Date().toISOString(),
    countries: [],
    leagues: [],
    clubs: [],
    players: [],
    transfers: []
  };
}

export function uid(): string {
  return crypto.randomUUID();
}

function check(ok: unknown, message: string): asserts ok {
  if (!ok) throw Error(message);
}

function text(x: unknown): x is string {
  return typeof x === "string" && x.trim().length > 0;
}

function date(x: unknown): x is string {
  return typeof x === "string" &&
    /^\d{4}-\d{2}-\d{2}$/.test(x) &&
    Number.isFinite(Date.parse(x)) &&
    new Date(x).toISOString().slice(0,10) === x;
}

export function validateDatabase(value: unknown): Database {
  check(value && typeof value === "object", "Geçersiz veri paketi");
  const d = value as Database;

  check(d.version === 1, "Desteklenmeyen veri sürümü");
  check(d.season === "2026/2027", "Sezon 2026/2027 olmalı");
  check(text(d.updatedAt) && Number.isFinite(Date.parse(d.updatedAt)),
    "Geçersiz güncelleme tarihi");

  check(d.revision===undefined || (Number.isInteger(d.revision)&&d.revision>=0),"Geçersiz veritabanı revizyonu");
  const lists = [d.countries,d.leagues,d.clubs,d.players,d.transfers];

  for (const list of lists) {
    check(Array.isArray(list), "Eksik veri tablosu");
    const ids = new Set<string>();
    for (const item of list) {
      check(item && text(item.id), "Geçersiz kimlik");
      check(!ids.has(item.id), "Tekrarlanan kimlik");
      ids.add(item.id);
    }
  }

  const countries = new Set(d.countries.map(x=>x.id));
  const leagues = new Set(d.leagues.map(x=>x.id));
  const clubs = new Set(d.clubs.map(x=>x.id));
  const players = new Set(d.players.map(x=>x.id));

  for (const c of d.countries)
    check(text(c.name), "Ülke adı eksik");

  for (const l of d.leagues) {
    check(text(l.name), "Lig adı eksik");
    check(countries.has(l.countryId), "Lig ülkesi bulunamadı");
    check(Number.isInteger(l.tier) && l.tier>0, "Geçersiz lig seviyesi");
    check(l.tieBreak===undefined||l.tieBreak==="overall"||l.tieBreak==="headToHead","Geçersiz eşitlik kuralı");
  }

  for (const c of d.clubs) {
    check(c.stadiumCapacity===undefined||(Number.isInteger(c.stadiumCapacity)&&c.stadiumCapacity>0),"Geçersiz stadyum kapasitesi");
    check(text(c.name), "Kulüp adı eksik");
    check(leagues.has(c.leagueId), "Kulüp ligi bulunamadı");
    check(typeof c.city==="string" && typeof c.stadium==="string",
      "Geçersiz kulüp bilgisi");
  }

  for (const p of d.players) {
    check(text(p.name), "Futbolcu adı eksik");
    check(p.clubId==="" || clubs.has(p.clubId), "Futbolcu kulübü bulunamadı");
    check(p.birthDate==="" || date(p.birthDate), "Geçersiz doğum tarihi");
    check(typeof p.nationality==="string", "Geçersiz milliyet");
    check(["KL","DF","OS","FV","?"].includes(p.position), "Geçersiz mevki");
    check(typeof p.source==="string", "Geçersiz kaynak");
    if(p.performance!==undefined){
      check(p.performance&&typeof p.performance==="object"&&!Array.isArray(p.performance),"Geçersiz performans verisi");
      for(const [field,value] of Object.entries(p.performance)){
        if(field==="sources"){
          check(Array.isArray(value)&&value.every(url=>typeof url==="string"),"Geçersiz performans kaynağı");
        }else{
          check(typeof value==="number"&&Number.isFinite(value)&&value>=0,"Geçersiz performans istatistiği");
        }
      }
    }
  }

  for (const t of d.transfers) {
    check(players.has(t.playerId), "Transfer futbolcusu bulunamadı");
    check(t.fromClubId==="" || clubs.has(t.fromClubId), "Eski kulüp bulunamadı");
    check(t.toClubId==="" || clubs.has(t.toClubId), "Yeni kulüp bulunamadı");
    check(t.fromClubId!==t.toClubId, "Aynı kulübe transfer");
    check(date(t.date), "Geçersiz transfer tarihi");
    check(["Bonservis","Kiralik","Bedelsiz","Kiralik donusu"].includes(t.type),
      "Geçersiz transfer türü");
    check(t.fee===null || (Number.isFinite(t.fee)&&t.fee>=0),
      "Geçersiz bonservis");
    check(typeof t.source==="string", "Geçersiz transfer kaynağı");
  }

  return d;
}

export function applyTransfer(
  d: Database,
  t: Transfer
): Database {
  const player = d.players.find(p=>p.id===t.playerId);
  check(player, "Futbolcu bulunamadı");
  check(player.clubId===t.fromClubId, "Eski kulüp uyuşmuyor");

  return validateDatabase({
    ...d,
    updatedAt: new Date().toISOString(),
    players: d.players.map(p=>
      p.id===t.playerId ? {...p,clubId:t.toClubId} : p),
    transfers: [...d.transfers,t]
  });
}

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve,reject)=>{
    const r=indexedDB.open("dd27-master-database",1);
    r.onupgradeneeded=()=>{
      r.result.createObjectStore("data");
    };
    r.onsuccess=()=>resolve(r.result);
    r.onerror=()=>reject(r.error);
  });
}

export async function readDatabase(): Promise<Database> {
  const db=await openDatabase();
  try {
    return await new Promise((resolve,reject)=>{
      const r=db.transaction("data","readonly")
        .objectStore("data").get("master");
      r.onsuccess=()=>{
        try {
          const stored=r.result as Database|undefined;
          const useStored=stored&&(stored.revision!==undefined||stored.clubs?.length);
          resolve(validateDatabase(useStored?withTurkishPyramid(stored):sourceDatabase()));
        } catch(e) { reject(e); }
      };
      r.onerror=()=>reject(r.error);
    });
  } finally { db.close(); }
}

export function mergeDatabases(current:Database,incoming:Database):Database {
 const merge=<T extends {id:string}>(local:T[],source:T[])=>{
   const rows=new Map(source.map(row=>[row.id,row]));
   local.forEach(row=>rows.set(row.id,{...rows.get(row.id),...row}));
   return [...rows.values()];
 };
 return validateDatabase({
   ...current,
   countries:merge(current.countries,incoming.countries),
   leagues:merge(current.leagues,incoming.leagues),
   clubs:merge(current.clubs,incoming.clubs),
   players:merge(current.players,incoming.players),
   transfers:merge(current.transfers,incoming.transfers)
 });
}

export async function writeDatabase(d: Database,expected=d.revision??0):Promise<Database> {
  const next=validateDatabase({...d,revision:expected+1,updatedAt:new Date().toISOString()});
  const db=await openDatabase();
  try {
    await new Promise<void>((resolve,reject)=>{
      const tx=db.transaction("data","readwrite"),store=tx.objectStore("data");
      let conflict=false;
      const request=store.get("master");
      request.onsuccess=()=>{
        const current=request.result as Database|undefined;
        if((current?.revision??0)!==expected){conflict=true;tx.abort();return;}
        store.put(current??bundledFootball,"backup");
        store.put(next,"master");
      };
      tx.oncomplete=()=>resolve();
      tx.onabort=()=>reject(conflict?Error("Veritabanı başka bir oturumda değişti. Editörü yeniden açın."):tx.error);
    });
    return next;
  } finally { db.close(); }
}

export async function readDatabaseBackup():Promise<Database|null>{
 const db=await openDatabase();
 try{
   const value=await new Promise<unknown>((resolve,reject)=>{
     const request=db.transaction("data").objectStore("data").get("backup");
     request.onsuccess=()=>resolve(request.result);
     request.onerror=()=>reject(request.error);
   });
   return value?validateDatabase(value):null;
 }finally{db.close();}
}
