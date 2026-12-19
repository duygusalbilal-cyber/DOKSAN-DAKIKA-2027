/**
 * Kondisyon, birikmiş yorgunluk ve maç keskinliği.
 * - Kondisyon (0–100): o anki fiziksel tazelik. Maç içinde düşer, maçlar arasında geçen gün sayısına göre toparlanır.
 * - Birikmiş yorgunluk (0–60): sık oynamanın ve yoğun antrenmanın yükü. Yavaş azalır; tam toparlanmayı ve
 *   sakatlık riskini etkiler.
 * - Maç keskinliği (30–100): süre aldıkça artar, oynamadıkça azalır; maç içi verimi hafifçe etkiler.
 */
export interface FitnessInput {
  condition:number;
  fatigue:number;
  sharpness:number;
  minutes:number;
  /** Maç sonu kondisyonu (canlı motordan); yoksa dakikalardan tahmin edilir. */
  endCondition?:number;
  stamina:number;
  age:number;
  keeper:boolean;
  press:number;
  /** Haftalık antrenman yoğunluğu (aktif gün sayısı + bireysel ek). */
  intensity:number;
  /** Haftalık dinlenme günleri. */
  recoveryDays:number;
  physio:number;
  /** Bir sonraki maça kadar geçen gün. */
  days:number;
  /** Bireysel dinlenme veya genel dinlenme haftası. */
  rest:boolean;
}

const clamp=(v:number,lo:number,hi:number)=>Math.max(lo,Math.min(hi,v));

export function matchDrain(minutes:number,stamina:number,press:number,keeper:boolean,age:number){
  if(keeper)return minutes/90*5;
  return minutes/90*(13+(press-50)/9)*(1.32-stamina/185)*(age>31?1.1:1);
}

export function recoverWeek(i:FitnessInput){
  const afterMatch=i.minutes>0?(i.endCondition??i.condition-matchDrain(i.minutes,i.stamina,i.press,i.keeper,i.age)):i.condition;
  const load=i.minutes/90*(i.keeper?3:7)+i.intensity*.35;
  const fatigue=clamp(i.fatigue*(i.rest?.5:.72)+load,0,60);
  const tau=2.6*(i.age>30?1+(i.age-30)*.04:1)/(1+i.physio*.06);
  const recovered=(100-afterMatch)*(1-Math.exp(-i.days/tau));
  const ceiling=100-fatigue*.2;
  const condition=clamp(Math.min(ceiling,afterMatch+recovered-i.intensity*.6+i.recoveryDays*.4+(i.rest?4:0)),30,100);
  const sharpness=clamp(i.sharpness+(i.minutes>0?i.minutes/90*12:0)-(i.minutes>=45?3:7)+(i.intensity>=4?1:0),30,100);
  return {condition:+condition.toFixed(1),fatigue:+fatigue.toFixed(1),sharpness:+sharpness.toFixed(1)};
}

/** Maça hazır olma durumu: kondisyon, keskinlik ve yorgunluktan. */
export function readiness(condition:number,sharpness=75,fatigue=0){
  const value=condition*.6+sharpness*.3+(60-fatigue)/60*10;
  return value>=88?"Maça hazır":value>=78?"Oynayabilir":value>=66?"Yorgun":"Dinlenmeli";
}

/** Sakatlık riski (0–1, maç başına) – sağlık merkezi ve maç sonrası sakatlık zarı aynı değeri kullanır. */
export function injuryRisk(condition:number,fatigue:number,intensity:number,age:number){
  return clamp(.005+intensity*.0012+(100-condition)/3200+fatigue/2600+(age>31?(age-31)*.0008:0),.003,.08);
}
