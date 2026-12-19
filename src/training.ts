/**
 * Gelişmiş antrenman: haftalık takvim (gün başına antrenman türü ve yoğunluğu), bireysel gelişim programları
 * (özellik, alternatif mevki, yeni rol), takım uyumu, taktik alışkanlık, maç hazırlığı ve haftalık rapor.
 * Eski kayıtlardaki 5 seçenekli takvim (Kondisyon/Taktik/Duran top/Dinlenme/Rehabilitasyon) otomatik dönüştürülür.
 */
import type {Player} from "./engine";
import type {Attribute} from "./playerRatings";
import {personalityOf,developmentFactor} from "./personality";
import {detailedPositions} from "./positions";
import type {DetailedPosition} from "./positions";
import {roleById} from "./roles";

export const sessionTypes=["Genel kondisyon","Dayanıklılık","Hız","Hücum","Savunma","Pas çalışması","Bitiricilik","Pres","Taktik çalışma",
  "Duran toplar","Kaleci antrenmanı","Takım uyumu","Maç hazırlığı","Rejenerasyon","Dinlenme"] as const;
export type SessionType=typeof sessionTypes[number];
export const intensities=["Düşük","Normal","Yüksek","Çok yüksek"] as const;
export type Intensity=typeof intensities[number];
export interface Session {type:SessionType;intensity:Intensity}
export const dayNames=["Pazartesi","Salı","Çarşamba","Perşembe","Cuma","Cumartesi","Pazar"];

const intensityLoad:Record<Intensity,number>={"Düşük":.55,"Normal":1,"Yüksek":1.4,"Çok yüksek":1.85};
interface Effect {load:number;attrs:Attribute[];cohesion?:number;familiarity?:number;prep?:number;setPiece?:number;rest?:number;keeper?:boolean}
export const sessionEffects:Record<SessionType,Effect>={
  "Genel kondisyon":{load:1,attrs:["stamina","strength"]},
  "Dayanıklılık":{load:1.2,attrs:["stamina"]},
  "Hız":{load:1.1,attrs:["pace","acceleration","agility"]},
  "Hücum":{load:.9,attrs:["dribbling","creativity","shooting"],familiarity:1},
  "Savunma":{load:.9,attrs:["marking","tackling","positioning","defending"],familiarity:1},
  "Pas çalışması":{load:.7,attrs:["passing","longPassing","vision","control"]},
  "Bitiricilik":{load:.7,attrs:["finishing","composure","longShots"]},
  "Pres":{load:1.2,attrs:["stamina","tackling","decisions"],familiarity:1},
  "Taktik çalışma":{load:.5,attrs:["decisions","positioning","teamwork"],familiarity:3},
  "Duran toplar":{load:.4,attrs:["freeKicks","corners","heading","penalties"],setPiece:1},
  "Kaleci antrenmanı":{load:.6,attrs:["reflexes","goalkeeping","positioning"],keeper:true},
  "Takım uyumu":{load:.4,attrs:["teamwork"],cohesion:2.5},
  "Maç hazırlığı":{load:.5,attrs:["decisions"],prep:1,familiarity:1},
  "Rejenerasyon":{load:.15,attrs:[],rest:.7},
  "Dinlenme":{load:0,attrs:[],rest:1}
};
const legacyMap:Record<string,SessionType>={Kondisyon:"Genel kondisyon",Taktik:"Taktik çalışma","Duran top":"Duran toplar",Dinlenme:"Dinlenme",Rehabilitasyon:"Rejenerasyon"};
export const defaultSchedule:Session[]=[
  {type:"Rejenerasyon",intensity:"Düşük"},{type:"Genel kondisyon",intensity:"Normal"},{type:"Taktik çalışma",intensity:"Normal"},
  {type:"Pas çalışması",intensity:"Normal"},{type:"Maç hazırlığı",intensity:"Normal"},{type:"Dinlenme",intensity:"Normal"},{type:"Dinlenme",intensity:"Normal"}
];
export interface TrainingOptions {schedule?:Session[];trainingDays?:string[]}
/** Haftalık takvim (eski kayıt dönüşümü dahil). */
export function weekSchedule(o:TrainingOptions):Session[]{
  if(o.schedule?.length===7)return o.schedule;
  if(o.trainingDays?.length===7)return o.trainingDays.map(d=>({type:legacyMap[d]??"Dinlenme",intensity:"Normal"}));
  return defaultSchedule;
}
/** Haftalık yük: yoğunluk (eski ölçekle uyumlu, normal hafta ≈4), dinlenme günleri, teknik çalışma. */
export function scheduleLoad(schedule:Session[]){
  let intensity=0,recovery=0,technique=0;
  for(const s of schedule){
    const e=sessionEffects[s.type];
    intensity+=e.load*intensityLoad[s.intensity];
    recovery+=(e.rest??0)*(s.type==="Dinlenme"?1:intensityLoad[s.intensity]<1?1.2:1);
    if(s.type==="Taktik çalışma"||s.type==="Duran toplar"||s.type==="Pas çalışması"||s.type==="Bitiricilik")technique+=intensityLoad[s.intensity];
  }
  return {intensity:+intensity.toFixed(2),recovery:+recovery.toFixed(2),technique:+technique.toFixed(2)};
}

export type ProgramKind="özellik"|"mevki"|"rol"|"dinlenme";
export interface Program {kind:ProgramKind;target:string;progress?:number}
export const attributeGroups:Record<string,Attribute[]>={
  "Bitiricilik":["finishing","composure","shooting"],"Pas ve vizyon":["passing","vision","longPassing"],"Teknik":["technique","control","dribbling"],
  "Hız ve çeviklik":["pace","acceleration","agility"],"Fizik":["strength","stamina"],"Savunma":["tackling","marking","positioning"],
  "Hava topları":["heading","strength"],"Duran top":["freeKicks","corners","penalties"],"Kalecilik":["reflexes","goalkeeping","positioning"],
  "Karar verme":["decisions","composure","teamwork"]
};

export interface TrainingContext {coach:number;facilities:number;intensity:number;minutes:(id:number)=>number;injured:(id:number)=>boolean}
export interface TrainingResult {players:Player[];programs:Record<number,Program>;report:string[];cohesion:number;familiarity:number;prep:number;setPiece:number}

const MAX_BONUS=8;
/**
 * Haftalık antrenman işlemi. Özellik artışları küçük ve sınırlıdır (oyuncu başına özellik başı en fazla +8);
 * genel yetenek artışı ayrı (advance) hesaplanır. Gelişim hızı yaş, kişilik, antrenör, tesis ve yoğunluğa bağlıdır.
 */
export function trainWeek(squad:Player[],schedule:Session[],programs:Record<number,Program>,ctx:TrainingContext,state:{cohesion:number;familiarity:number}):TrainingResult{
  const report:string[]=[];
  const load=scheduleLoad(schedule);
  const quality=1+ctx.coach*.12+ctx.facilities*.06;
  const attrCounts=new Map<Attribute,number>();
  let cohesion=0,familiarity=0,prep=0,setPiece=0;
  for(const s of schedule){
    const e=sessionEffects[s.type], k=intensityLoad[s.intensity];
    for(const a of e.attrs)attrCounts.set(a,(attrCounts.get(a)??0)+k*(e.keeper?0:1));
    cohesion+=(e.cohesion??0)*k;familiarity+=(e.familiarity??0)*k;prep+=(e.prep??0);setPiece+=(e.setPiece??0)*k;
  }
  const keeperSessions=schedule.filter(s=>s.type==="Kaleci antrenmanı").reduce((t,s)=>t+intensityLoad[s.intensity],0);
  const nextPrograms:Record<number,Program>={...programs};
  const improved:{name:string;gain:number}[]=[];
  const players=squad.map(p=>{
    if(ctx.injured(p.id))return p;
    const age=p.age||25, youth=age<=18?1.5:age<=21?1.3:age<=24?1.1:age<=28?.85:age<=31?.55:.3;
    const factor=developmentFactor(personalityOf(p))*youth*quality;
    const trained={...(p.trained??{})};
    let gain=0;
    const bump=(attr:Attribute,amount:number)=>{const v=trained[attr]??0;const next=Math.min(MAX_BONUS,v+amount*(1-Math.max(0,v)/MAX_BONUS*.6));gain+=next-v;trained[attr]=+next.toFixed(3);};
    // Takım antrenmanı: hafta içindeki oturumlar ilgili özelliklere küçük katkı verir.
    for(const [attr,count] of attrCounts)bump(attr,.012*count*factor);
    if(p.position==="KL")for(const attr of ["reflexes","goalkeeping","positioning"] as Attribute[])bump(attr,.02*keeperSessions*factor);
    // Bireysel program.
    const program=programs[p.id];
    let updated:Player={...p,trained};
    if(program&&program.kind==="özellik"){
      for(const attr of attributeGroups[program.target]??[])bump(attr,.06*factor);
    }else if(program&&(program.kind==="mevki"||program.kind==="rol")){
      const progress=Math.min(100,(program.progress??0)+(6+ctx.minutes(p.id)/30)*factor);
      nextPrograms[p.id]={...program,progress:+progress.toFixed(1)};
      if(progress>=100){
        delete nextPrograms[p.id];
        if(program.kind==="mevki"&&program.target in detailedPositions){
          updated={...updated,altPositions:[...new Set([...(p.altPositions??[]),program.target])]};
          report.push(`${p.name} ${detailedPositions[program.target as DetailedPosition].label} mevkisini öğrendi.`);
        }else if(program.kind==="rol"&&roleById.has(program.target)){
          updated={...updated,trainedRoles:[...new Set([...(p.trainedRoles??[]),program.target])]};
          report.push(`${p.name} “${roleById.get(program.target)!.label}” rolünü öğrendi.`);
        }
      }
    }
    if(gain>.05)improved.push({name:p.name,gain});
    return updated;
  });
  const cohesionNext=Math.max(0,Math.min(100,state.cohesion+cohesion*.8-(load.intensity>7?1:0)+.6));
  const familiarityNext=Math.max(0,Math.min(100,state.familiarity+familiarity*1.6+1));
  const top=improved.sort((a,b)=>b.gain-a.gain).slice(0,3);
  report.unshift(`Haftalık yük ${load.intensity.toFixed(1)} · dinlenme ${load.recovery.toFixed(1)} gün · takım uyumu ${Math.round(cohesionNext)} · taktik alışkanlık ${Math.round(familiarityNext)}.`);
  if(top.length)report.push(`En çok gelişenler: ${top.map(x=>x.name).join(", ")}.`);
  if(load.intensity>8)report.push("Antrenman yükü çok yüksek: sakatlık riski ve yorgunluk artıyor.");
  if(load.recovery<1)report.push("Hafta içinde dinlenme günü yok; toparlanma yavaşlayabilir.");
  return {players,programs:nextPrograms,report,cohesion:+cohesionNext.toFixed(1),familiarity:+familiarityNext.toFixed(1),prep:Math.min(2,prep),setPiece:+setPiece.toFixed(2)};
}

/** Taktik alışkanlık anahtarı: diziliş veya oyun planı değişince alışkanlık kısmen sıfırlanır. */
export function familiarityKey(formation:string,plan?:string){return `${formation}|${plan??"Dengeli"}`;}
