/**
 * Oyuncu rolleri ve görevleri. Roller ekranda yazı değildir: maç motorunda oyuncunun
 * pas/hücum/savunma katkısını, şut ve fırsat üretme payını, sahadaki konumunu (topa sahipken / değilken)
 * ve pres katkısını değiştirir.
 */
import type {Attribute,Attributes} from "./playerRatings";
import type {DetailedPosition} from "./positions";
import {detailedPositions} from "./positions";

export type Duty="Savunma"|"Destek"|"Hücum";
export interface RoleEffect {
  /** Ünite katkıları (puan, ±). */
  control:number; attack:number; defense:number;
  /** Şut payı ve fırsat yaratma payı çarpanı. */
  shots:number; creation:number;
  /** Saha konumu: topa sahipken / değilken ileri (+) geri (-), içe (-) dışa (+) kayma. */
  inPossession:[number,number]; outPossession:[number,number];
  /** Pres katkısı ve kontratak hızı. */
  press:number; transition:number;
  /** Rol uygunluğunu belirleyen özellikler. */
  keys:Attribute[];
}
export interface Role {id:string;label:string;group:"KL"|"DF"|"OS"|"FV";positions:DetailedPosition[];duties:Duty[];effect:RoleEffect;hint:string}

const e=(p:Partial<RoleEffect>&{keys:Attribute[]}):RoleEffect=>({control:0,attack:0,defense:0,shots:1,creation:1,inPossession:[0,0],outPossession:[0,0],press:0,transition:0,...p});
const ALL_FB:DetailedPosition[]=["SĞB","SLB"], ALL_WB:DetailedPosition[]=["SĞKB","SLKB"], WIDE_MID:DetailedPosition[]=["SĞO","SLO"], WINGS:DetailedPosition[]=["SĞK","SLK"];

export const roles:Role[]=[
  {id:"kaleci",label:"Standart kaleci",group:"KL",positions:["KL"],duties:["Savunma"],hint:"Kalesini bekler, güvenli dağıtım yapar.",
    effect:e({defense:1,keys:["reflexes","positioning","goalkeeping"]})},
  {id:"liberoKaleci",label:"Libero kaleci",group:"KL",positions:["KL"],duties:["Destek","Hücum"],hint:"Yüksek savunma çizgisinin arkasını süpürür, oyun kurulumuna katılır.",
    effect:e({control:2,defense:-.5,inPossession:[6,0],keys:["reflexes","passing","composure","pace"]})},
  {id:"klasikStoper",label:"Klasik stoper",group:"DF",positions:["STP"],duties:["Savunma","Destek"],hint:"Alanını korur, hava toplarında güçlüdür.",
    effect:e({defense:3,control:-1,keys:["marking","heading","strength","positioning"]})},
  {id:"pasorStoper",label:"Pasör stoper",group:"DF",positions:["STP"],duties:["Savunma","Destek"],hint:"Oyunu geriden kurar, uzun ve dikine pasla hücum başlatır.",
    effect:e({defense:1,control:3,creation:1.15,keys:["passing","longPassing","composure","marking"]})},
  {id:"kesiciStoper",label:"Kesici stoper",group:"DF",positions:["STP"],duties:["Savunma","Destek"],hint:"Öne çıkıp topu erken keser; arkasında boşluk kalabilir.",
    effect:e({defense:2,press:4,outPossession:[5,0],keys:["tackling","pace","strength","decisions"]})},
  {id:"standartBek",label:"Standart bek",group:"DF",positions:[...ALL_FB],duties:["Savunma","Destek","Hücum"],hint:"Savunma ve hücum arasında dengeli oynar.",
    effect:e({defense:1.5,attack:.5,keys:["tackling","marking","stamina","pace"]})},
  {id:"hucumcuBek",label:"Hücumcu bek",group:"DF",positions:[...ALL_FB,...ALL_WB],duties:["Destek","Hücum"],hint:"Bindirme yapar, orta açar; savunma arkası açık kalabilir.",
    effect:e({attack:3,defense:-1.5,creation:1.2,inPossession:[12,6],keys:["corners","pace","stamina","dribbling"]})},
  {id:"kanatBek",label:"Kanat bek",group:"DF",positions:[...ALL_WB,...ALL_FB],duties:["Destek","Hücum"],hint:"Bütün kanadı tek başına kullanır.",
    effect:e({attack:2.5,defense:-.5,creation:1.15,inPossession:[14,8],press:2,keys:["stamina","pace","corners","tackling"]})},
  {id:"iceKatBek",label:"İçe kat eden bek",group:"DF",positions:[...ALL_FB],duties:["Savunma","Destek"],hint:"Topa sahipken orta sahaya katılır, merkezde sayı üstünlüğü kurar.",
    effect:e({control:3,defense:.5,inPossession:[8,-14],keys:["passing","decisions","composure","positioning"]})},
  {id:"onLibero",label:"Ön libero",group:"OS",positions:["DOS"],duties:["Savunma"],hint:"Savunmanın önünde boşlukları kapatır.",
    effect:e({defense:3.5,control:.5,shots:.4,outPossession:[-5,0],keys:["positioning","marking","decisions","tackling"]})},
  {id:"topKazanan",label:"Top kazanan orta saha",group:"OS",positions:["DOS","MO"],duties:["Savunma","Destek"],hint:"Agresif pres ile top kazanır; kart riski yüksektir.",
    effect:e({defense:3,press:6,shots:.6,keys:["tackling","stamina","strength","defending"]})},
  {id:"derinOyunKurucu",label:"Derin oyun kurucu",group:"OS",positions:["DOS","MO"],duties:["Savunma","Destek"],hint:"Oyunu geriden yönlendirir, uzun ve dikine pas atar.",
    effect:e({control:4,creation:1.35,shots:.5,inPossession:[-3,0],keys:["passing","longPassing","vision","composure"]})},
  {id:"ikiYonlu",label:"İki yönlü orta saha",group:"OS",positions:["MO"],duties:["Destek"],hint:"Ceza sahasından ceza sahasına koşar; yüksek dayanıklılık ister.",
    effect:e({control:1,attack:1.5,defense:1.5,shots:1.1,press:3,inPossession:[6,0],keys:["stamina","tackling","passing","longShots"]})},
  {id:"merkezOrtaSaha",label:"Merkez orta saha",group:"OS",positions:["MO","DOS","OOS"],duties:["Savunma","Destek","Hücum"],hint:"Dengeli; görevine göre öne veya geriye kayar.",
    effect:e({control:2,attack:.5,defense:.5,keys:["passing","decisions","stamina","technique"]})},
  {id:"ileriOyunKurucu",label:"İleri oyun kurucu",group:"OS",positions:["MO","OOS",...WIDE_MID],duties:["Destek","Hücum"],hint:"Savunma arkasına ara pası atar, hücumu yönlendirir.",
    effect:e({control:2.5,attack:2,creation:1.5,shots:.9,inPossession:[8,0],keys:["vision","passing","technique","creativity"]})},
  {id:"onNumara",label:"On numara",group:"OS",positions:["OOS"],duties:["Hücum"],hint:"Savunma görevi yok; bütün enerjisini yaratıcılığa harcar.",
    effect:e({attack:3,control:2,defense:-2,creation:1.6,shots:1.2,press:-4,inPossession:[10,0],keys:["creativity","vision","technique","dribbling"]})},
  {id:"klasikKanat",label:"Klasik kanat",group:"FV",positions:[...WINGS,...WIDE_MID],duties:["Destek","Hücum"],hint:"Çizgiye iner, orta açar.",
    effect:e({attack:2,creation:1.3,shots:.8,inPossession:[6,8],keys:["corners","pace","dribbling","acceleration"]})},
  {id:"iceKatKanat",label:"İçe kat eden kanat",group:"FV",positions:[...WINGS,...WIDE_MID],duties:["Destek","Hücum"],hint:"Ters ayağıyla içeri girip pas veya şut arar.",
    effect:e({attack:2.5,creation:1.25,shots:1.15,inPossession:[6,-8],keys:["dribbling","technique","passing","longShots"]})},
  {id:"icForvet",label:"İç forvet",group:"FV",positions:[...WINGS],duties:["Destek","Hücum"],hint:"Kanattan ceza sahasına kat eder, golcü gibi oynar.",
    effect:e({attack:3.5,shots:1.5,creation:.9,defense:-1,inPossession:[10,-10],keys:["finishing","dribbling","pace","composure"]})},
  {id:"hedefSantrfor",label:"Hedef santrfor",group:"FV",positions:["SNT"],duties:["Destek","Hücum"],hint:"Uzun topları ve ortaları karşılar, topu takıma bağlar.",
    effect:e({attack:2,control:1,shots:1.2,creation:1.1,keys:["heading","strength","finishing","composure"]})},
  {id:"firsatciGolcu",label:"Fırsatçı golcü",group:"FV",positions:["SNT"],duties:["Hücum"],hint:"Savunma çizgisinde oynar, ceza sahasında bitirir.",
    effect:e({attack:4,shots:1.6,creation:.6,defense:-1.5,press:-3,inPossession:[6,0],keys:["finishing","composure","acceleration","positioning"]})},
  {id:"kompleForvet",label:"Komple forvet",group:"FV",positions:["SNT","GF"],duties:["Destek","Hücum"],hint:"Gol atar, oyun kurar, hava toplarında ve presde katkı verir.",
    effect:e({attack:3,control:1.5,shots:1.3,creation:1.15,press:2,keys:["finishing","passing","heading","dribbling"]})},
  {id:"sahteDokuz",label:"Sahte dokuz",group:"FV",positions:["SNT","GF"],duties:["Destek"],hint:"Orta sahaya düşer, stoperleri peşinden sürükleyip boşluk açar.",
    effect:e({control:3,attack:1.5,shots:.8,creation:1.45,inPossession:[-8,0],keys:["vision","technique","passing","dribbling"]})},
  {id:"presForvet",label:"Pres yapan forvet",group:"FV",positions:["SNT","GF",...WINGS],duties:["Savunma","Destek","Hücum"],hint:"Rakip savunmayı ilk hatta sıkıştırır, top kazanır.",
    effect:e({attack:2,defense:1,press:8,shots:1.05,keys:["stamina","pace","acceleration","finishing"]})}
];
export const roleById=new Map(roles.map(r=>[r.id,r]));

/** Eski kayıtlardaki basit roller yeni rollere eşlenir. */
const legacy:Record<string,Record<string,string>>={
  "Oyun kurucu":{OS:"derinOyunKurucu",DF:"pasorStoper",FV:"sahteDokuz"},
  "Bitirici":{FV:"firsatciGolcu",OS:"onNumara",DF:"hucumcuBek"},
  "Markajcı":{DF:"klasikStoper",OS:"topKazanan",FV:"presForvet"}
};

/** Ayrıntılı mevki için varsayılan rol. */
export function defaultRole(position:DetailedPosition):Role{
  const id:Record<DetailedPosition,string>={KL:"kaleci","SĞB":"standartBek",SLB:"standartBek",STP:"klasikStoper","SĞKB":"kanatBek",SLKB:"kanatBek",
    DOS:"onLibero",MO:"merkezOrtaSaha",OOS:"ileriOyunKurucu","SĞO":"klasikKanat",SLO:"klasikKanat","SĞK":"iceKatKanat",SLK:"iceKatKanat",SNT:"kompleForvet",GF:"sahteDokuz"};
  return roleById.get(id[position])!;
}
/** Yuva için kullanılabilir roller (önce o mevkiye özel olanlar). */
export function rolesFor(position:DetailedPosition){
  const group=detailedPositions[position].group;
  return roles.filter(r=>r.positions.includes(position)).concat(roles.filter(r=>r.group===group&&!r.positions.includes(position)));
}
/** Yuvadaki rol: kayıtlı rol (eski adlar dahil) veya mevkinin varsayılanı. */
export function slotRole(stored:string|undefined,position:DetailedPosition):Role{
  if(stored&&roleById.has(stored))return roleById.get(stored)!;
  const group=detailedPositions[position].group;
  const mapped=stored?legacy[stored]?.[group]:undefined;
  return (mapped&&roleById.get(mapped))||defaultRole(position);
}
/** Görevin etkisi: hücum görevi ileri ve hücuma, savunma görevi geriye ve savunmaya kaydırır. */
export function dutyEffect(duty:Duty|undefined){
  return duty==="Hücum"?{attack:2,defense:-1.5,shots:1.15,forward:6}:duty==="Savunma"?{attack:-1.5,defense:2,shots:.8,forward:-6}:{attack:0,defense:0,shots:1,forward:0};
}
/** Oyuncunun role uygunluğu (0.6–1.15): rolün anahtar özelliklerinin oyuncunun genel özellik ortalamasına göre durumu. */
export function roleSuitability(a:Attributes,role:Role){
  const key=role.effect.keys.reduce((s,k)=>s+a[k],0)/role.effect.keys.length;
  const all=Object.values(a).reduce((s,v)=>s+v,0)/Object.values(a).length;
  return Math.max(.6,Math.min(1.15,1+(key-all)/60));
}
export function suitabilityStars(value:number){return value>=1.08?"★★★★★":value>=1.02?"★★★★☆":value>=.96?"★★★☆☆":value>=.88?"★★☆☆☆":"★☆☆☆☆";}
