/**
 * Sağlık merkezi: sakatlık türleri, tahmini iyileşme süresi, sağlık ekibinin etkisi ve erken dönüş riski.
 */
import type {Management} from "./management";

export interface InjuryInfo {type:string;total:number;since:number;aggravated?:boolean}
const types:{type:string;min:number;max:number;weight:number;contact:boolean}[]=[
  {type:"Darbe / ağrı",min:1,max:1,weight:30,contact:true},
  {type:"Kas zorlanması",min:1,max:2,weight:26,contact:false},
  {type:"Arka adale (hamstring) sakatlığı",min:2,max:5,weight:16,contact:false},
  {type:"Ayak bileği burkulması",min:1,max:4,weight:12,contact:true},
  {type:"Kasık ağrısı",min:2,max:4,weight:7,contact:false},
  {type:"Diz bağı zedelenmesi",min:4,max:10,weight:5,contact:true},
  {type:"Kemik çatlağı",min:5,max:10,weight:3,contact:true},
  {type:"Ön çapraz bağ yırtığı",min:20,max:32,weight:1,contact:true}
];

/** Yeni sakatlık: tür ve süre. Fizyoterapist seviyesi süreyi kısaltır; yorgunluk ağır sakatlık olasılığını artırır. */
export function createInjury(rng:()=>number,opts:{contact:boolean;physio:number;fatigue:number;minWeeks?:number}):{type:string;weeks:number}{
  const pool=types.filter(t=>t.contact||!opts.contact||t.weight>=5);
  const total=pool.reduce((s,t)=>s+t.weight*(t.max>=4?1+opts.fatigue/60:1),0);
  let r=rng()*total, pick=pool[0];
  for(const t of pool){r-=t.weight*(t.max>=4?1+opts.fatigue/60:1);if(r<=0){pick=t;break;}}
  const raw=pick.min+Math.floor(rng()*(pick.max-pick.min+1));
  const scaled=raw*(1-opts.physio*.08), weeks=Math.max(opts.minWeeks??1,Math.floor(scaled)+(rng()<scaled%1?1:0));
  return {type:pick.type,weeks};
}

/** Haftalık iyileşme: her hafta bir hafta azalır; iyi sağlık ekibi bazen bir hafta erken iyileştirir. */
export function healWeek(weeks:number,physio:number,rng:()=>number){
  const extra=weeks>2&&rng()<physio*.12?1:0;
  return Math.max(0,weeks-1-extra);
}

/** Erken dönüş: son haftasındaki oyuncu oynatılabilir; sakatlığın nüksetme olasılığı vardır (kesin değildir). */
export function earlyReturnAllowed(m:Pick<Management,"injuries"|"earlyReturn">,id:number){
  return (m.injuries?.[id]??0)===1&&(m.earlyReturn??[]).includes(id);
}
export function reinjuryChance(minutes:number,physio:number){return Math.min(.45,(.12+minutes/90*.18)*(1-physio*.1));}

/** Dinlenme önerisi: kondisyon, birikmiş yorgunluk ve yaş. */
export function restAdvice(condition:number,fatigue:number,age:number){
  if(condition<70||fatigue>40)return "Bu hafta dinlenmeli";
  if(condition<80||fatigue>28||age>=32&&fatigue>20)return "Antrenman yükü azaltılmalı";
  return "Normal programa devam";
}
