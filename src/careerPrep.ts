import type {Career} from "./engine";
import {ensureContracts} from "./management";
import {officialColors} from "./clubColors";
import {migrateCareer} from "./storage";

/**
 * Hafif kariyer hazırlığı. 12 MB'lık futbol veri paketini yalnızca
 * eski gerçek kariyer kayıtlarının puan göçü gerektiğinde yükler.
 */
export function needsRatingMigration(career:Career){
  const real=career as Career&{databaseMode?:string};
  return real.databaseMode==="real"&&
    !(career.shirtDataVersion===1&&career.players.every(p=>p.ratingVersion||p.simulated));
}

export async function prepareCareer(career:Career):Promise<Career>{
  let next=career;
  if(needsRatingMigration(next)){
    const {migrateCareerRatings}=await import("./realCareer");
    next=migrateCareerRatings(next);
  }
  return migrateCareer(ensureContracts(withOfficialColors(next)));
}

/** Eski kayıtlardaki kulüplere resmi renkleri uygular; kullanıcının seçtiği renklere dokunmaz. */
export function withOfficialColors(career:Career):Career{
  let changed=false;
  const clubs=career.clubs.map(club=>{
    if(club.color2)return club;
    const known=officialColors(club.name);
    if(!known)return club;
    changed=true;
    return {...club,color:known[0],color2:known[1]};
  });
  return changed?{...career,clubs}:career;
}
