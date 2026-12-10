import type {Career} from "./engine";

export interface CareerSlot {
  id: string;
  revision: number;
  updatedAt: string;
  career: Career;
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
        if (id === "active" || id.startsWith("backup-")) {
          slots.push({id, revision:cursor.value?.revision ?? 0, updatedAt:cursor.value?.savedAt ?? "", career:cursor.value});
        } else if (id.startsWith("slot-")) {
          slots.push(cursor.value);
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
        store.put(id === "active" ? {...career,revision:slot.revision,savedAt:slot.updatedAt} : slot,id);
      };
      tx.oncomplete = () => resolve();
      tx.onabort = () => reject(conflict ? Error("Kayıt başka bir oturumda güncellendi. Kariyer listesinden son sürümü açın.") : tx.error);
    });
    return slot;
  } finally { db.close(); }
}

export async function loadCareer(): Promise<CareerSlot|null> {
  const slots = await listCareers();
  return slots.find(slot => !slot.id.startsWith("backup-")) ?? null;
}

export async function backupCareer(career: Career): Promise<void> {
  validateCareer(career);
  const db = await openDB();
  try {
    await new Promise<void>((resolve,reject) => {
      const tx = db.transaction("careers","readwrite");
      tx.objectStore("careers").put(career,"backup-"+crypto.randomUUID());
      tx.oncomplete = () => resolve();
      tx.onabort = () => reject(tx.error);
    });
  } finally { db.close(); }
}
