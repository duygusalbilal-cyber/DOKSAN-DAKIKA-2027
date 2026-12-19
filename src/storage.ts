import type {Career} from "./engine";

export interface CareerSlot {
  id: string;
  revision: number;
  updatedAt: string;
  career: Career;
  /** Kullanıcının verdiği kayıt adı. */
  name?: string;
  /** Kayıt okunamadı veya doğrulanamadıysa nedeni. */
  corrupt?: string;
}

/** Kayıt veri sürümü. Eski kayıtlar migrateCareer ile bu sürüme taşınır. */
export const SAVE_SCHEMA=2;
/** Her kariyer için saklanan dönüşümlü otomatik yedek sayısı. */
export const AUTO_BACKUPS=3;

/** Yedek kayıtlar (manuel, otomatik, sezon) doğrudan üzerine yazılmaz; yeni kayıt olarak geri yüklenir. */
export function isBackupId(id:string){return id.startsWith("backup-")||id.startsWith("auto-")||id.startsWith("season-");}
export function backupKind(id:string){
  return id.startsWith("auto-")?"Otomatik yedek":id.startsWith("season-")?"Sezon yedeği":id.startsWith("backup-")?"Manuel yedek":"Kariyer";
}

/**
 * Eski kayıtları güncel veri sürümüne taşır. Hiçbir oyun verisini silmez; yalnızca eksik alanları
 * tamamlar ve aralık dışı değerleri düzeltir. Aynı kayıt birden fazla kez taşınırsa sonuç değişmez.
 */
export function migrateCareer<T extends Career>(career:T):T{
  const c=career as T&{schema?:number;management?:{fitness?:Record<number,number>;fatigue?:Record<number,number>;sharpness?:Record<number,number>}};
  if((c.schema??1)>=SAVE_SCHEMA)return career;
  const m=c.management;
  const fitness=m?.fitness?Object.fromEntries(Object.entries(m.fitness).map(([id,v])=>[id,Number.isFinite(v)?Math.max(30,Math.min(100,v)):100])):undefined;
  return {...c,schema:SAVE_SCHEMA,...(m?{management:{...m,fitness,fatigue:m.fatigue??{},sharpness:m.sharpness??{}}}:{})};
}

function quotaError(error:unknown){
  const name=(error as {name?:string})?.name;
  return name==="QuotaExceededError"||name==="NS_ERROR_DOM_QUOTA_REACHED"
    ?Error("Tarayıcı depolama alanı dolu. Eski yedekleri silin veya kariyeri JSON olarak dışa aktarın."):undefined;
}

/** Depolama durumu: kullanılan/kota (destekleyen tarayıcılarda) ve kalıcı depolama izni. */
export async function storageHealth(){
  try{
    const estimate=await navigator.storage?.estimate?.();
    const persisted=await navigator.storage?.persisted?.();
    return {usage:estimate?.usage??0,quota:estimate?.quota??0,persisted:!!persisted};
  }catch{return {usage:0,quota:0,persisted:false};}
}
/** Tarayıcıdan kayıtların otomatik temizlenmemesini ister (izin verilmezse sessizce devam eder). */
export async function requestPersistentStorage(){
  try{return await navigator.storage?.persist?.()??false;}catch{return false;}
}

export function validateCareer(value: unknown): Career {
  const c = value as Career;
  if (!c || c.version !== 1 || typeof c.manager !== "string" || !c.manager.trim() ||
      !Number.isInteger(c.season) || !Number.isInteger(c.week) ||
      !Array.isArray(c.clubs) || !Array.isArray(c.players) || !Array.isArray(c.fixtures) ||
      c.week < 0 || c.week > c.fixtures.length) throw Error("Geçersiz kariyer kaydı.");
  const clubs = new Set<number>();
  for (const club of c.clubs) {
    if (!club || !Number.isInteger(club.id) || clubs.has(club.id) ||
        typeof club.name !== "string" || !Number.isFinite(club.strength) ||
        !Number.isFinite(club.budget)) throw Error("Geçersiz kulüp kaydı.");
    clubs.add(club.id);
  }
  if (!clubs.has(c.clubId)) throw Error("Yönetilen kulüp bulunamadı.");
  const players = new Set<number>();
  for (const player of c.players) {
    if (!player || !Number.isInteger(player.id) || players.has(player.id) ||
        (!clubs.has(player.clubId) && player.clubId !== -1) ||
        typeof player.name !== "string" || typeof player.position !== "string" ||
        !Number.isFinite(player.ability) || !Number.isFinite(player.age) ||
        !Number.isFinite(player.potential) || !Number.isFinite(player.value))
      throw Error("Geçersiz futbolcu kaydı.");
    players.add(player.id);
  }
  c.fixtures.forEach((round, index) => {
    if (!Array.isArray(round)) throw Error("Geçersiz fikstür.");
    for (const match of round) {
      if (!match || match.home === match.away || !clubs.has(match.home) || !clubs.has(match.away) ||
          (index < c.week && (!Number.isInteger(match.hg) || !Number.isInteger(match.ag))) ||
          (match.hg !== undefined && (!Number.isInteger(match.hg) || match.hg < 0)) ||
          (match.ag !== undefined && (!Number.isInteger(match.ag) || match.ag < 0)))
        throw Error("Geçersiz maç kaydı.");
    }
  });
  const managed = c as Career & {management?: Record<string,unknown>};
  const options = managed.management;
  if (options!==undefined && (!options || !Array.isArray(options.lineup) ||
      !Array.isArray(options.news) || !Array.isArray(options.ledger) ||
      typeof options.formation!=="string" || typeof options.fitness!=="object" || !options.fitness ||
      !Number.isFinite(options.tempo) || !Number.isFinite(options.press) || !Number.isFinite(options.morale)))
    throw Error("Geçersiz yönetim kaydı.");
  if (c.leagues!==undefined && (!Array.isArray(c.leagues) || c.leagues.some(league=>
      !league || typeof league.id!=="string" || typeof league.name!=="string" ||
      typeof league.countryId!=="string" || !Number.isInteger(league.tier))))
    throw Error("Geçersiz lig kaydı.");
  if (c.seasonArchive!==undefined && (!Array.isArray(c.seasonArchive) || c.seasonArchive.some(season=>
      !season || !Number.isInteger(season.season) || !Array.isArray(season.champions) ||
      !Array.isArray(season.leaders) || !Array.isArray(season.fixtures))))
    throw Error("Geçersiz sezon arşivi.");
  return c;
}

function openDB(): Promise<IDBDatabase> {
  return new Promise((resolve,reject) => {
    const request = indexedDB.open("doksan-dakika-2027", 1);
    request.onupgradeneeded = () => request.result.createObjectStore("careers");
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

export async function listCareers(): Promise<CareerSlot[]> {
  const db = await openDB();
  try {
    return await new Promise((resolve,reject) => {
      const request = db.transaction("careers").objectStore("careers").openCursor();
      const slots: CareerSlot[] = [];
      request.onerror = () => reject(request.error);
      request.onsuccess = () => {
        const cursor = request.result;
        if (!cursor) { resolve(slots.sort((a,b) => b.updatedAt.localeCompare(a.updatedAt))); return; }
        const id = String(cursor.key);
        let slot:CareerSlot|undefined;
        if (id === "active" || id.startsWith("backup-")) {
          slot={id, revision:cursor.value?.revision ?? 0, updatedAt:cursor.value?.savedAt ?? "", career:cursor.value, name:cursor.value?.name};
        } else if (id.startsWith("slot-") || id.startsWith("auto-") || id.startsWith("season-")) {
          slot={...cursor.value,id};
        }
        if(slot){
          // Bozuk kayıt tespiti: doğrulanamayan kayıt listede işaretlenir, açılmaz ve diğer kayıtları engellemez.
          try{validateCareer(slot.career);}catch(e){slot={...slot,corrupt:e instanceof Error?e.message:"Okunamayan kayıt"};}
          slots.push(slot);
        }
        cursor.continue();
      };
    });
  } finally { db.close(); }
}

export async function saveCareer(career: Career, previous?: CareerSlot): Promise<CareerSlot> {
  validateCareer(career);
  const db = await openDB();
  const id = previous?.id ?? "slot-" + crypto.randomUUID();
  const slot = {id, revision:(previous?.revision ?? 0)+1, updatedAt:new Date().toISOString(), career};
  let rotation:{before:Career;name?:string}|undefined;
  try {
    await new Promise<void>((resolve,reject) => {
      const tx = db.transaction("careers","readwrite");
      const store = tx.objectStore("careers");
      let conflict = false;
      const request = store.get(id);
      request.onsuccess = () => {
        const latest = request.result;
        const revision = latest?.revision ?? 0;
        if ((previous && !latest) || (!previous && latest) || revision !== (previous?.revision ?? 0)) {
          conflict = true;
          tx.abort();
          return;
        }
        if(id==="active"&&revision===0)store.put(latest,"backup-legacy-active");
        const storedName:string|undefined = previous?.name ?? latest?.name;
        const stored = id === "active" ? {...career,revision:slot.revision,savedAt:slot.updatedAt,name:storedName} : {...slot,name:storedName};
        store.put(stored,id);
        // Dönüşümlü otomatik yedek: yeni oyun haftasına geçildiğinde (maç sonrası) önceki durum ayrı bir işlemle saklanır.
        const before:Career|undefined = id==="active" ? latest : latest?.career;
        if(before && (before.week!==career.week || before.season!==career.season))rotation={before,name:storedName};
      };
      tx.oncomplete = () => resolve();
      tx.onabort = () => reject(conflict ? Error("Kayıt başka bir oturumda güncellendi. Kariyer listesinden son sürümü açın.") : quotaError(tx.error) ?? tx.error);
      tx.onerror = () => { if(quotaError(tx.error)) tx.abort(); };
    });
    if(rotation)await writeRotation(db,id,slot.revision,slot.updatedAt,rotation.before,rotation.name).catch(()=>undefined);
    return {...slot,name:previous?.name};
  } finally { db.close(); }
}

/** Otomatik ve sezon yedekleri. Başarısız olursa (ör. depolama dolu) ana kayıt etkilenmez. */
function writeRotation(db:IDBDatabase,id:string,revision:number,updatedAt:string,before:Career,name?:string){
  return new Promise<void>((resolve,reject)=>{
    const tx=db.transaction("careers","readwrite"), store=tx.objectStore("careers");
    const key=id.replace(/^slot-/,""), auto=`auto-${key}-${revision%AUTO_BACKUPS}`;
    store.put({id:auto,revision:revision-1,updatedAt,career:before,name},auto);
    // Sezon geçişinde biten sezonun son hali ayrıca saklanır (son iki sezon).
    const season=(before as Career).season;
    const next=(store.get(id));
    next.onsuccess=()=>{
      const current:Career|undefined=id==="active"?next.result:next.result?.career;
      if(current&&current.season!==season){
        store.put({id:`season-${key}-${season}`,revision:revision-1,updatedAt,career:before,name},`season-${key}-${season}`);
        store.delete(`season-${key}-${season-2}`);
      }
    };
    tx.oncomplete=()=>resolve();
    tx.onabort=()=>reject(tx.error);
  });
}

export async function loadCareer(): Promise<CareerSlot|null> {
  const slots = await listCareers();
  return slots.find(slot => !isBackupId(slot.id) && !slot.corrupt) ?? null;
}

/** Kayda isim verir (yalnızca isim değişir, oyun verisine dokunulmaz). */
export async function renameCareer(id:string,name:string):Promise<void>{
  const db=await openDB();
  try{
    await new Promise<void>((resolve,reject)=>{
      const tx=db.transaction("careers","readwrite"), store=tx.objectStore("careers"), request=store.get(id);
      request.onsuccess=()=>{
        const value=request.result;
        if(!value){tx.abort();return;}
        store.put({...value,name:name.trim().slice(0,60)},id);
      };
      tx.oncomplete=()=>resolve();
      tx.onabort=()=>reject(Error("Kayıt bulunamadı."));
    });
  }finally{db.close();}
}

/** Yalnızca yedek kayıtları siler (kullanıcı onayından sonra çağrılmalı). Aktif kariyer yuvaları silinemez. */
export async function deleteBackup(id:string):Promise<void>{
  if(!isBackupId(id))throw Error("Yalnızca yedek kayıtlar silinebilir.");
  const db=await openDB();
  try{
    await new Promise<void>((resolve,reject)=>{
      const tx=db.transaction("careers","readwrite");
      tx.objectStore("careers").delete(id);
      tx.oncomplete=()=>resolve();
      tx.onabort=()=>reject(tx.error);
    });
  }finally{db.close();}
}

export async function backupCareer(career: Career): Promise<void> {
  validateCareer(career);
  const db = await openDB();
  try {
    await new Promise<void>((resolve,reject) => {
      const tx = db.transaction("careers","readwrite");
      tx.objectStore("careers").put(career,"backup-"+crypto.randomUUID());
      tx.oncomplete = () => resolve();
      tx.onabort = () => reject(quotaError(tx.error) ?? tx.error);
    });
  } finally { db.close(); }
}
