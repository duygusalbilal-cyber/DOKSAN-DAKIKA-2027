import type {Player} from "./engine";

export const focuses=["Kondisyon","Taktik","Duran top","Dinlenme","Rehabilitasyon"] as const;
export type Focus=typeof focuses[number];
export const normalWeek:Focus[]=["Dinlenme","Kondisyon","Taktik","Duran top","Taktik","Dinlenme","Dinlenme"];
export interface DevelopmentOptions {
 trainingDays?:Focus[];
 personalTraining?:Record<number,Focus>;
}
export function trainingLoad(options:DevelopmentOptions,player:Player){
 const days=options.trainingDays??normalWeek;
 const focus=options.personalTraining?.[player.id];
 const active=days.filter(day=>day!=="Dinlenme"&&day!=="Rehabilitasyon").length;
 const rest=days.length-active;
 return {intensity:active+(focus==="Kondisyon"?1:0),recovery:rest+(focus==="Rehabilitasyon"?2:0),
   technique:days.filter(day=>day==="Taktik"||day==="Duran top").length+(focus==="Taktik"||focus==="Duran top"?1:0)};
}
