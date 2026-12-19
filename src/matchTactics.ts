/** Teknik direktörlerin kendi aralarında döndürdüğü temel planlar (yapay zekâ kulüpleri). */
export const coachPlans=["Dengeli","Gegenpress","Tiki-taka","Kontratak","Uzun top","Kanat oyunu"] as const;
/** Kullanıcının seçebileceği bütün hazır taktik profilleri. */
export const plans=[...coachPlans,"Kontrollü pas","Düşük blok","Yüksek pres","Skor koruma","Son dakika"] as const;
export const planLabels:Record<Plan,string>={
 "Dengeli":"Dengeli futbol","Gegenpress":"Gegenpress","Tiki-taka":"Tiki taka","Kontratak":"Kontratak","Uzun top":"Direkt futbol",
 "Kanat oyunu":"Kanat oyunu","Kontrollü pas":"Kontrollü pas oyunu","Düşük blok":"Düşük blok","Yüksek pres":"Yüksek pres",
 "Skor koruma":"Skor koruma","Son dakika":"Son dakika hücumu"
};
export const duties=["Savunma","Destek","Hücum"] as const;
export const transitionsOnWin=["Dengeli","Kontra","Topu tut"] as const;
export const transitionsOnLose=["Dengeli","Karşı pres","Geri çekil"] as const;
export type Plan=typeof plans[number];
export type Duty=typeof duties[number];
export type OnWin=typeof transitionsOnWin[number];
export type OnLose=typeof transitionsOnLose[number];
export interface TacticalPlan {
  plan?:Plan;
  width?:number;
  /** Rakip topa sahipken savunma çizgisi. */
  line?:number;
  /** Topa sahipken takımın ne kadar önde konumlandığı. */
  push?:number;
  timeWasting?:number;
  marking?:"Alan"|"Adam adama";
  duties?:Record<number,Duty>;
  /** Top kazanılınca ve kaybedilince takım davranışı. */
  onWin?:OnWin;
  onLose?:OnLose;
}
interface Profile {press:number;tempo:number;direct:number;wide:number;transition:number;line:number;push:number;onWin:OnWin;onLose:OnLose;hint:string}
const profiles:Record<Plan,Profile>={
 "Dengeli":{press:0,tempo:0,direct:0,wide:0,transition:0,line:0,push:0,onWin:"Dengeli",onLose:"Dengeli",hint:"Dengeli, risksiz futbol."},
 "Gegenpress":{press:20,tempo:12,direct:0,wide:0,transition:.13,line:8,push:6,onWin:"Kontra",onLose:"Karşı pres",hint:"Top kaybında anında karşı pres, hızlı geçiş."},
 "Tiki-taka":{press:8,tempo:4,direct:-.24,wide:-9,transition:-.04,line:6,push:8,onWin:"Topu tut",onLose:"Karşı pres",hint:"Kısa paslarla topa sahip olma, dar ve sabırlı oyun."},
 "Kontratak":{press:-10,tempo:9,direct:.19,wide:2,transition:.33,line:-10,push:-4,onWin:"Kontra",onLose:"Geri çekil",hint:"Derin savunma, top kazanınca hızlı kontra."},
 "Uzun top":{press:-3,tempo:7,direct:.46,wide:0,transition:.15,line:-4,push:0,onWin:"Kontra",onLose:"Geri çekil",hint:"Direkt futbol: hızla ileriye, hedef forvete uzun top."},
 "Kanat oyunu":{press:0,tempo:5,direct:.06,wide:24,transition:.08,line:0,push:2,onWin:"Dengeli",onLose:"Dengeli",hint:"Oyunu genişletir, kanatlardan ortalar."},
 "Kontrollü pas":{press:2,tempo:-6,direct:-.16,wide:-3,transition:-.06,line:2,push:4,onWin:"Topu tut",onLose:"Dengeli",hint:"Düşük tempo, güvenli pas, top kaybı az."},
 "Düşük blok":{press:-16,tempo:-4,direct:.12,wide:-8,transition:.18,line:-18,push:-10,onWin:"Kontra",onLose:"Geri çekil",hint:"Ceza sahası önünde kompakt blok, boşluk vermez."},
 "Yüksek pres":{press:24,tempo:8,direct:.04,wide:2,transition:.1,line:14,push:8,onWin:"Kontra",onLose:"Karşı pres",hint:"Rakip yarı sahada pres; savunma arkası açık kalabilir."},
 "Skor koruma":{press:-12,tempo:-12,direct:.06,wide:-6,transition:.05,line:-12,push:-10,onWin:"Topu tut",onLose:"Geri çekil",hint:"Skoru korur, tempoyu ve riski düşürür."},
 "Son dakika":{press:18,tempo:20,direct:.3,wide:12,transition:.12,line:14,push:14,onWin:"Kontra",onLose:"Karşı pres",hint:"Her şeyi hücuma: uzun top, kalabalık ceza sahası."}
};
export const planHints:Record<Plan,string>=Object.fromEntries(Object.entries(profiles).map(([k,v])=>[k,v.hint])) as Record<Plan,string>;
const bound=(v:number)=>Math.max(0,Math.min(100,v));
export function tactics(input:TacticalPlan={},tempo=50,press=50){
 const preset=profiles[input.plan??"Dengeli"]??profiles.Dengeli;
 const onWin=input.onWin??preset.onWin, onLose=input.onLose??preset.onLose;
 return {tempo:bound(tempo+preset.tempo),press:bound(press+preset.press),
  wide:bound((input.width??50)+preset.wide),line:bound((input.line??50)+preset.line),push:bound((input.push??50)+preset.push),
  direct:Math.max(.02,Math.min(.88,.22+preset.direct)),
  transition:preset.transition+(onWin==="Kontra"?.08:onWin==="Topu tut"?-.06:0),
  onWin,onLose,
  slow:bound(input.timeWasting??0),man:input.marking==="Adam adama",duties:input.duties??{},
  /** Yuva başına rol konum kayması (topa sahipken / değilken). */
  offsets:{} as Record<number,{in:[number,number];out:[number,number]}>};
}
