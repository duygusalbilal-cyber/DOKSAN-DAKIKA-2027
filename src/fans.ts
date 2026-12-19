/**
 * Taraftar sistemi: memnuniyet, derbi beklentisi, tribün doluluğu, kombine ve forma satışları,
 * yıldız transfer heyecanı ve başarısızlık tepkisi.
 */
export interface FanState {
 /** Son iç saha maçında tribün doluluğu (0–1). */
 occupancy?:number;
 attendance?:number;
 /** Bu sezon satılan kombine sayısı. */
 seasonTickets?:number;
 seasonTicketSeason?:number;
 /** Son haftanın forma satış geliri ve sezon toplamı. */
 shirtWeek?:number;
 shirtSeason?:number;
 shirtSeasonId?:number;
 /** Yıldız transfer heyecanı (0–100, haftalık söner). */
 hype?:number;
 /** Sıradaki derbi için beklenti (0–100). */
 derby?:number;
 /** Seri: + galibiyet, − mağlubiyet. */
 streak?:number;
 /** Son tepki (protesto, kutlama vb.). */
 reaction?:string;
 reactionWeek?:number;
}

const clamp=(v:number,lo=0,hi=100)=>Math.max(lo,Math.min(hi,v));

export function satisfactionLabel(v:number){return v>=80?"Coşkulu":v>=65?"Memnun":v>=50?"Kararsız":v>=35?"Huzursuz":v>=20?"Öfkeli":"Tepkili";}

/** Kombine satışı: taraftar memnuniyeti, itibar ve kulüp gücü. Fiyat kulüp gücüne göre. */
export function seasonTicketSale(capacity:number,fans:number,reputation:number,strength:number){
 const share=clamp(.12+fans/100*.5+reputation/100*.12,.08,.8);
 const sold=Math.round(capacity*share);
 const price=Math.round(140+Math.max(0,strength-50)*9);
 return {sold,price,revenue:sold*price,share};
}

/** Kombine sahipleri iç saha maçında bilet ödemez: bilet gelirinden düşülen pay. */
export function gateAfterSeasonTickets(gate:number,attendance:number,seasonTickets:number){
 if(!attendance)return gate;
 return Math.round(gate*Math.max(0,1-Math.min(attendance,seasonTickets)/attendance));
}

export interface FanWeekInput {
 fans:number;
 result:number|null;
 goalDiff:number;
 derby:boolean;
 nextDerby:boolean;
 /** Rakip gücü / bizim güç: >1 güçlü rakip. */
 opponentRatio:number;
 home:boolean;
 occupancy?:number;
 attendance?:number;
 starSigning?:string;
 starSold?:string;
 position:number;
 target:number;
 week:number;
}

export function fanWeek(state:FanState,i:FanWeekInput){
 const news:string[]=[];
 let fans=i.fans;
 let streak=state.streak??0;
 if(i.result!==null){
  const r=Math.sign(i.result);
  // Beklentiye göre: güçlü rakibi yenmek daha çok sevindirir, zayıfa kaybetmek daha çok üzer.
  const expect=i.opponentRatio>1.08?-1:i.opponentRatio<.92?1:0;
  let delta=r>0?3+(expect<0?2:0):r<0?-3-(expect>0?2:0):(expect>0?-1:expect<0?1:0);
  if(Math.abs(i.goalDiff)>=3)delta+=Math.sign(i.goalDiff)*2;
  if(i.derby)delta*=2;
  fans+=delta;
  streak=r>0?Math.max(1,streak+1):r<0?Math.min(-1,streak-1):0;
 }
 // Sezon hedefine göre yavaş kayma.
 if(i.week>=6&&i.week%2===0)fans+=i.position<=i.target?1:i.position-i.target>=3?-1:0;
 let hype=Math.round((state.hype??0)*.85);
 if(i.starSigning){hype=clamp(hype+30);fans+=4;news.push(`Taraftar · ${i.starSigning} transferi büyük heyecan yarattı; forma satışları arttı.`);}
 if(i.starSold){fans-=5;news.push(`Taraftar · ${i.starSold} satışı tribünlerde tepkiyle karşılandı.`);}
 fans=clamp(Math.round(fans));
 let reaction=state.reaction, reactionWeek=state.reactionWeek;
 const fresh=(text:string)=>{if(reaction!==text||(reactionWeek??-99)<i.week-4){reaction=text;reactionWeek=i.week;news.push(`Taraftar · ${text}`);}};
 if(streak<=-3&&fans<35)fresh("Kötü gidiş sonrası taraftarlar stadyum önünde protesto yaptı; yönetime tepki büyüyor.");
 else if(fans<20)fresh("Tribünlerden teknik direktörün istifası isteniyor.");
 else if(streak>=4&&fans>=70)fresh("Galibiyet serisi taraftarı coşturdu; tribünler bayram yerine döndü.");
 const derby=i.nextDerby?clamp(55+(fans-50)*.5+Math.max(0,streak)*4):0;
 if(i.nextDerby&&!state.derby)news.push("Taraftar · Derbi haftası başladı; biletler hızla tükeniyor.");
 return {fans,state:{...state,streak,hype,derby,reaction,reactionWeek,
  occupancy:i.home&&i.occupancy!==undefined?i.occupancy:state.occupancy,attendance:i.home&&i.attendance!==undefined?i.attendance:state.attendance} as FanState,news};
}
