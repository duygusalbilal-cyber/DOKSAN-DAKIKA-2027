/**
 * Scout ekibi ve oyuncu keşfi. Scout görevleri her hafta kriterlere uyan oyuncuları bulur ve bu oyuncular hakkındaki
 * bilgi düzeyini (0–100) artırır. Bilgi düzeyi düşük oyuncuların özellikleri ve potansiyeli kesin gösterilmez; aralık olarak verilir.
 */
import type {Career,Player} from "./engine";
import {attributesFor,descriptions,weeklyWage} from "./playerRatings";
import type {Attribute} from "./playerRatings";
import {naturalPosition,alternativePositions,detailedPositions,slotPosition} from "./positions";
import {personalityLabel,personalityOf} from "./personality";
import {formationRows,slotFit} from "./management";
import type {Management} from "./management";

export const taskKinds=["Genç yetenek","Ucuz oyuncu","Sözleşmesi bitecek","Mevkiye göre","Ülke veya lig","Yüksek potansiyel","Kiralık","İlk 11 seviyesi"] as const;
export type TaskKind=typeof taskKinds[number];
export interface ScoutTask {id:number;kind:TaskKind;position?:string;country?:string;leagueId?:string;maxFee?:number;started:number;weeks:number;found:number[]}

function hash(n:number,s:number){let h=Math.imul(n^s*0x27d4eb2d,0x165667b1);h^=h>>>15;return h>>>0;}
/** Diğer kulüplerdeki oyuncuların tahmini sözleşme bitiş sezonu (kararlı). */
export function contractYear(p:Player,season:number,m?:Management){
  return m?.contracts?.[p.id]?.until??season+(hash(p.id,77)%4);
}
/** Kendi kadromuz tam bilinir; kendi ligimizdeki oyuncular maçlardan kısmen tanınır; diğerleri az bilinir. */
export function knowledgeOf(c:Career,m:Management,p:Player){
  if(p.clubId===c.clubId)return 100;
  const known=m.knowledge?.[p.id];
  const leagueId=c.clubs.find(x=>x.id===c.clubId)?.leagueId;
  const sameLeague=c.clubs.find(x=>x.id===p.clubId)?.leagueId===leagueId;
  return Math.max(known??0,sameLeague?35:10);
}
/** Bilgi düzeyine göre değer aralığı (gerçek değer kararlı bir sapmayla aralığın içinde kalır). */
export function estimate(value:number,knowledge:number,salt:number){
  const margin=Math.round((100-knowledge)/7);
  if(margin<=0)return {low:value,high:value,exact:true};
  const offset=(hash(salt,knowledge>>3)%(margin*2+1))-margin;
  const centre=value+Math.round(offset/2);
  return {low:Math.max(1,centre-margin),high:Math.min(99,centre+margin),exact:false};
}

function matches(task:ScoutTask,c:Career,m:Management,p:Player){
  if(p.retired||p.clubId===c.clubId)return false;
  const club=c.clubs.find(x=>x.id===p.clubId), league=c.leagues?.find(l=>l.id===club?.leagueId);
  if(task.position&&p.position!==task.position&&naturalPosition(p)!==task.position)return false;
  if(task.country&&league?.countryId!==task.country&&p.nationality!==task.country)return false;
  if(task.leagueId&&club?.leagueId!==task.leagueId)return false;
  const own=c.clubs.find(x=>x.id===c.clubId);
  switch(task.kind){
    case "Genç yetenek":return p.age>0&&p.age<=20&&p.potential>=p.ability+8;
    case "Ucuz oyuncu":return p.value<=(task.maxFee??Math.max(150000,(own?.budget??0)*.1))&&p.ability>=(own?.strength??60)-8;
    case "Sözleşmesi bitecek":return contractYear(p,c.season,m)<=c.season;
    case "Mevkiye göre":return !!task.position;
    case "Ülke veya lig":return !!task.country||!!task.leagueId;
    case "Yüksek potansiyel":return p.potential>=(own?.strength??60)+8&&p.age>0&&p.age<=24;
    case "Kiralık":{const mates=c.players.filter(x=>x.clubId===p.clubId&&x.position===p.position).sort((a,b)=>b.ability-a.ability);
      return p.age>0&&p.age<=23&&mates.findIndex(x=>x.id===p.id)>=2&&(club?.strength??0)>=(own?.strength??60);}
    case "İlk 11 seviyesi":return p.ability>=(own?.strength??60)+2;
  }
}

/**
 * Haftalık scout çalışması: her görev kriterlere uyan oyunculardan birkaçını bulur ve bilgi düzeyini artırır.
 * Scout seviyesi hem bulunan oyuncu sayısını hem bilgi artışını belirler. Bölge uzmanlığı bilgiyi hızlandırır.
 */
export function scoutWeek(c:Career,m:Management,week:number,rng:()=>number):{tasks:ScoutTask[];knowledge:Record<number,number>;news:string[]}{
  const level=m.staff?.scout??0, knowledge={...(m.knowledge??{})}, news:string[]=[];
  const tasks=(m.scoutTasks??[]).map(task=>{
    if(week>=task.started+task.weeks||!level)return task;
    const pool=c.players.filter(p=>matches(task,c,m,p));
    // Rastgele değil: scout önce daha değerli adayları görür, ama gözden kaçırma olasılığı vardır.
    const ranked=pool.map(p=>({p,score:(task.kind==="Genç yetenek"||task.kind==="Yüksek potansiyel"?p.potential:p.ability)+rng()*(14-level*3)}))
      .sort((a,b)=>b.score-a.score).filter(x=>!task.found.includes(x.p.id)).slice(0,1+level);
    const found=[...task.found,...ranked.map(x=>x.p.id)].slice(0,30);
    for(const id of found){
      const p=c.players.find(x=>x.id===id)!;
      const region=m.scoutRegion&&c.leagues?.find(l=>l.id===c.clubs.find(x=>x.id===p.clubId)?.leagueId)?.countryId===m.scoutRegion;
      knowledge[id]=Math.min(96,Math.max(knowledge[id]??knowledgeOf(c,m,p),knowledgeOf(c,m,p))+8+level*6+(region?5:0));
    }
    if(ranked.length)news.push(`Scout raporu · “${task.kind}${task.position?` (${task.position})`:""}” görevi ${ranked.length} yeni oyuncu buldu.`);
    return {...task,found};
  });
  // Tek oyuncu gözlemleri (eski sistem) bilgi düzeyini de artırır.
  for(const [id,a] of Object.entries(m.scoutAssignments??{}))if(week<=a.started+a.weeks)knowledge[+id]=Math.min(96,(knowledge[+id]??20)+10+a.quality*6);
  return {tasks,knowledge,news};
}

export interface FullReport {
  knowledge:number; current:{low:number;high:number;exact:boolean}; potential:{low:number;high:number;exact:boolean};
  strengths:string[]; weaknesses:string[]; position:string; alternatives:string[]; tacticalFit:string;
  fee:number; wage:number; injuries:string; personality:string; interest:string; reliability:string;
}
/** Ayrıntılı scout raporu. Bilinmeyen bilgiler kesin gösterilmez. */
export function fullReport(c:Career,m:Management,p:Player,asking:number,interest:number):FullReport{
  const k=knowledgeOf(c,m,p), a=attributesFor(p);
  const keys=(Object.keys(a) as Attribute[]).filter(x=>p.position==="KL"?["reflexes","goalkeeping","positioning","composure","decisions","leadership"].includes(x):!["reflexes","goalkeeping"].includes(x));
  const sorted=keys.sort((x,y)=>a[y]-a[x]);
  const visible=k>=40;
  const formation=m.formation;
  const fits=Array.from({length:11},(_,slot)=>({slot,fit:slotFit(p,formation,slot)})).sort((x,y)=>y.fit-x.fit)[0];
  return {
    knowledge:k,current:estimate(p.ability,k,p.id),potential:estimate(p.potential,Math.max(0,k-15),p.id+1),
    strengths:visible?sorted.slice(0,3).map(x=>descriptions[x]):["Daha fazla gözlem gerekli"],
    weaknesses:visible?sorted.slice(-3).reverse().map(x=>descriptions[x]):["Daha fazla gözlem gerekli"],
    position:detailedPositions[naturalPosition(p)].label+(p.detail?"":" (tahmini)"),
    alternatives:alternativePositions(p).filter(x=>x.fit>=.9).slice(0,3).map(x=>x.position),
    tacticalFit:`${formation} dizilişinde en uygun yuva: ${slotPosition(formation,fits.slot,formationRows(formation))} (uyum %${Math.round(fits.fit*100)})`,
    fee:asking,wage:Math.round(weeklyWage(p)/50)*50,
    injuries:p.clubId===c.clubId?`${m.injuryCount?.[p.id]??0} sakatlık kaydı`:"Sakatlık geçmişi kaydı yok (veri bulunmuyor)",
    personality:k>=55?personalityLabel(personalityOf(p)):"Kişilik için daha fazla gözlem gerekli",
    interest:interest>=60?"Transfere açık":interest>=45?"İkna edilebilir":"İlgisiz",
    reliability:k>=80?"Yüksek":k>=55?"Orta":"Düşük"
  };
}
