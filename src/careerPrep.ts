import type {Career} from "./engine";
import {ensureContracts} from "./management";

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
  return ensureContracts(next);
}
