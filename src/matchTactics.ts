export const plans=["Dengeli","Gegenpress","Tiki-taka","Kontratak","Uzun top","Kanat oyunu"] as const;
export const duties=["Savunma","Destek","Hücum"] as const;
export type Plan=typeof plans[number];
export type Duty=typeof duties[number];
export interface TacticalPlan {
  plan?:Plan;
  width?:number;
  line?:number;
  timeWasting?:number;
  marking?:"Alan"|"Adam adama";
  duties?:Record<number,Duty>;
}
const profiles:Record<Plan,{press:number;tempo:number;direct:number;wide:number;transition:number}>={
 "Dengeli":{press:0,tempo:0,direct:0,wide:0,transition:0},
 "Gegenpress":{press:20,tempo:12,direct:0,wide:0,transition:.13},
 "Tiki-taka":{press:8,tempo:4,direct:-.24,wide:-9,transition:-.04},
 "Kontratak":{press:-10,tempo:9,direct:.19,wide:2,transition:.33},
 "Uzun top":{press:-3,tempo:7,direct:.46,wide:0,transition:.15},
 "Kanat oyunu":{press:0,tempo:5,direct:.06,wide:24,transition:.08}
};
const bound=(v:number)=>Math.max(0,Math.min(100,v));
export function tactics(input:TacticalPlan={},tempo=50,press=50){
 const preset=profiles[input.plan??"Dengeli"]??profiles.Dengeli;
 return {tempo:bound(tempo+preset.tempo),press:bound(press+preset.press),
  wide:bound((input.width??50)+preset.wide),line:bound(input.line??50),
  direct:Math.max(.02,Math.min(.88,.22+preset.direct)),transition:preset.transition,
  slow:bound(input.timeWasting??0),man:input.marking==="Adam adama",duties:input.duties??{}};
}
