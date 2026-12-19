/**
 * Altyapı ve genç oyuncu gelişimi: genç takım maçları, bireysel gelişim planı, tecrübeli oyuncu mentorluğu,
 * kiralık gönderme ve her gencin farklı gelişim eğrisi. Yüksek potansiyel garanti değildir: süre almayan ve
 * profesyonelliği düşük gençlerin potansiyeli zamanla düşebilir.
 */
import type {Career,Player} from "./engine";
import {personalityOf,developmentFactor} from "./personality";
import {attributeGroups} from "./training";
import type {Attribute} from "./playerRatings";
import {rating} from "./playerRatings";

function hash(n:number,s:number){let h=Math.imul(n^s*0x9e3779b9,0x85ebca6b);h^=h>>>13;h=Math.imul(h,0xc2b2ae35);h^=h>>>16;return h>>>0;}
export type Curve="Erken gelişen"|"Düzenli"|"Geç gelişen"|"Duraklayan";
/** Gizli gelişim eğrisi (kararlı): scout/altyapı antrenörü yorumuyla gösterilir, kesin değer gösterilmez. */
export function growthCurve(p:Player):Curve{
  const r=hash(p.id,31)%100;
  return r<22?"Erken gelişen":r<70?"Düzenli":r<88?"Geç gelişen":"Duraklayan";
}
function curveRate(curve:Curve,age:number){
  if(curve==="Erken gelişen")return age<=18?1.45:age<=21?.9:.5;
  if(curve==="Geç gelişen")return age<=18?.65:age<=22?1.3:.9;
  if(curve==="Duraklayan")return age<=19?.9:.35;
  return age<=21?1.05:.75;
}

export interface YouthContext {facilities:number;youthCoach:number;mentors:Record<number,number>;plans:Record<number,string>;seniors:Player[];week:number}
export interface YouthWeek {academy:Player[];result:string;news:string[]}

/**
 * Haftalık genç takım çalışması ve maçı. Gelişim: potansiyel farkı × yaş/eğri × kişilik × antrenör/tesis × süre × mentorluk.
 */
export function youthWeek(academy:Player[],ctx:YouthContext,rng:()=>number):YouthWeek{
  if(!academy.length)return {academy,result:"",news:[]};
  const news:string[]=[];
  const starters=new Set([...academy].sort((a,b)=>b.ability-a.ability).slice(0,11).map(p=>p.id));
  // Genç takım maçı: altyapı gücü ile tesis/antrenör seviyesine göre rakip.
  const strength=[...academy].sort((a,b)=>b.ability-a.ability).slice(0,11).reduce((s,p)=>s+p.ability,0)/Math.min(11,academy.length);
  const opp=44+rng()*12;
  const lam=(x:number)=>Math.max(.3,1.35+(x)/14);
  const poisson=(l:number)=>{let k=0,p=Math.exp(-l),s=p;const u=rng();while(u>s&&k<9){k++;p*=l/k;s+=p;}return k;};
  const gf=poisson(lam(strength-opp)), ga=poisson(lam(opp-strength));
  const result=`U19 maçı: ${gf} - ${ga} ${gf>ga?"galibiyet":gf<ga?"mağlubiyet":"beraberlik"}`;
  const quality=1+ctx.youthCoach*.12+ctx.facilities*.05;
  const next=academy.map(p=>{
    const t=personalityOf(p), curve=growthCurve(p);
    const minutes=starters.has(p.id)?90:20;
    const mentor=ctx.seniors.find(s=>s.id===ctx.mentors[p.id]);
    const mentorBoost=mentor?1+(personalityOf(mentor).professionalism-10)/40:1;
    const gap=Math.max(0,p.potential-p.ability);
    const progress=(p.development??0)+gap*.006*curveRate(curve,p.age||25)*developmentFactor(t)*quality*(.7+minutes/300)*mentorBoost;
    const gain=Math.floor(progress);
    let potential=p.potential;
    // Potansiyel garanti değil: duraklayan veya profesyonelliği düşük gençlerde potansiyel zamanla aşınabilir.
    if(p.age>=18&&(curve==="Duraklayan"||t.professionalism<=7)&&rng()<.035)potential=Math.max(p.ability+2,potential-1);
    if(curve==="Geç gelişen"&&p.age>=19&&t.determination>=14&&rng()<.02)potential=Math.min(95,potential+1);
    const trained={...(p.trained??{})};
    for(const attr of (attributeGroups[ctx.plans[p.id]]??[]) as Attribute[])trained[attr]=Math.min(8,(trained[attr]??0)+.08*developmentFactor(t)*quality);
    return {...p,ability:rating(p.ability+gain),potential:Math.max(rating(p.ability+gain),potential),development:+(progress-gain).toFixed(3),trained};
  });
  const risers=next.filter((p,i)=>p.ability>academy[i].ability).map(p=>p.name);
  if(risers.length)news.push(`Altyapı · ${risers.slice(0,3).join(", ")} gelişme gösterdi.`);
  return {academy:next,result,news};
}

/** Kiralıktaki genç oyuncu gelişimi: oynadığı kulüpteki sırasına göre süre alır. */
export function loanDevelopment(p:Player,squadAtClub:Player[],ctxFacilities:number,rng:()=>number):Player{
  const order=squadAtClub.filter(x=>x.position===p.position).sort((a,b)=>b.ability-a.ability).findIndex(x=>x.id===p.id);
  const minutes=order<2?85:order<4?45:10;
  const t=personalityOf(p);
  const gap=Math.max(0,p.potential-p.ability);
  const progress=(p.development??0)+gap*.006*curveRate(growthCurve(p),p.age||25)*developmentFactor(t)*(1+ctxFacilities*.02)*(.6+minutes/200);
  const gain=Math.floor(progress);
  void rng;
  return {...p,ability:rating(p.ability+gain),development:+(progress-gain).toFixed(3),formHistory:minutes>=45?[...(p.formHistory??[]),6.5].slice(-12):p.formHistory};
}

/** Yıllık altyapı seçmeleri: sayı ve kalite tesis + altyapı antrenörüne bağlı; potansiyel dağılımı gerçekçi (çok az yıldız adayı). */
export function intakeQuality(facilities:number,youthCoach:number,rng:()=>number){
  const ability=36+Math.floor(rng()*12)+facilities*2+youthCoach;
  const r=rng();
  const extra=r<.04?30+rng()*15:r<.2?20+rng()*10:r<.6?12+rng()*8:5+rng()*7;
  return {ability,potential:Math.min(95,Math.round(ability+extra))};
}

/** Mentor uygunluğu: 26+ yaş, A takımda, profesyonelliği veya liderliği yüksek. */
export function mentorCandidates(seniors:Player[]){
  return seniors.filter(p=>p.age>=26&&!p.retired).map(p=>({p,score:personalityOf(p).professionalism+personalityOf(p).leadership}))
    .sort((a,b)=>b.score-a.score).slice(0,8).map(x=>x.p);
}
export function curveHint(p:Player,knowledge:number){
  if(knowledge<60)return "Altyapı antrenörü henüz yorum yapamıyor";
  const curve=growthCurve(p);
  return curve==="Erken gelişen"?"Erken gelişiyor; zirvesine erken ulaşabilir":curve==="Geç gelişen"?"Geç gelişen tip; sabır isteyebilir":curve==="Duraklayan"?"Gelişimi duraklayabilir":"Düzenli gelişiyor";
}
export type {Career};
