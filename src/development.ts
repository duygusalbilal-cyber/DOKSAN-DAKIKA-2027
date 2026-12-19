import {scheduleLoad,weekSchedule} from "./training";
import type {TrainingOptions} from "./training";
import type {Player} from "./engine";

export const focuses=["Kondisyon","Taktik","Duran top","Dinlenme","Rehabilitasyon"] as const;
export type Focus=typeof focuses[number];
export const normalWeek:Focus[]=["Dinlenme","Kondisyon","Taktik","Duran top","Taktik","Dinlenme","Dinlenme"];
export interface DevelopmentOptions {
 trainingDays?:Focus[];
 personalTraining?:Record<number,Focus>;
}
/** Haftalık antrenman yükü (yeni takvim; eski 5 seçenekli takvim otomatik dönüştürülür). */
export function trainingLoad(options:DevelopmentOptions&TrainingOptions,player:Player){
 const load=scheduleLoad(weekSchedule(options));
 const focus=options.personalTraining?.[player.id];
 return {intensity:+(load.intensity+(focus==="Kondisyon"?1:0)).toFixed(2),recovery:+(load.recovery+(focus==="Rehabilitasyon"||focus==="Dinlenme"?2:0)).toFixed(2),
   technique:+(load.technique+(focus==="Taktik"||focus==="Duran top"?1:0)).toFixed(2)};
}
