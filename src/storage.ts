import type {Career} from "./engine";

function openDB():Promise<IDBDatabase>{
  return new Promise((resolve,reject)=>{
    const req=indexedDB.open("doksan-dakika-2027",1);
    req.onupgradeneeded=()=>{
      req.result.createObjectStore("careers");
    };
    req.onsuccess=()=>resolve(req.result);
    req.onerror=()=>reject(req.error);
  });
}

export async function saveCareer(c:Career){
  const db=await openDB();
  try{
    await new Promise<void>((resolve,reject)=>{
      const tx=db.transaction("careers","readwrite");
      tx.objectStore("careers").put(c,"active");
      tx.oncomplete=()=>resolve();
      tx.onerror=()=>reject(tx.error);
      tx.onabort=()=>reject(tx.error);
    });
  }finally{db.close();}
}

export async function loadCareer():Promise<Career|null>{
  const db=await openDB();
  try{
    return await new Promise((resolve,reject)=>{
      const req=db.transaction("careers","readonly")
        .objectStore("careers").get("active");
      req.onsuccess=()=>resolve(req.result??null);
      req.onerror=()=>reject(req.error);
    });
  }finally{db.close();}
}
export async function backupCareer(c:Career){
  const db=await openDB();
  try{
    await new Promise<void>((resolve,reject)=>{
      const tx=db.transaction("careers","readwrite");
      tx.objectStore("careers").put(
        c,"backup-"+crypto.randomUUID()
      );
      tx.oncomplete=()=>resolve();
      tx.onerror=()=>reject(tx.error);
      tx.onabort=()=>reject(tx.error);
    });
  }finally{db.close();}
}