/**
 * Ayrıntılı mevki sistemi. Mevcut KL/DF/OS/FV sınıflandırması korunur; her oyuncunun ayrıca
 * doğal ayrıntılı mevkisi, alternatif mevkileri ve mevki uyum puanı vardır.
 * Kaynak veri yalnızca KL/DF/OS/FV içerdiğinden, ayrıntılı mevki kaydedilmemiş oyuncular için
 * forma numarası, tercih edilen ayak ve oyuncu kimliğinden kararlı bir tahmin yapılır (detailSource="tahmin").
 */
import type {Player} from "./engine";

export const detailedPositions={
  KL:{label:"Kaleci",group:"KL"},
  "SĞB":{label:"Sağ bek",group:"DF"},
  SLB:{label:"Sol bek",group:"DF"},
  STP:{label:"Stoper",group:"DF"},
  "SĞKB":{label:"Sağ kanat bek",group:"DF"},
  SLKB:{label:"Sol kanat bek",group:"DF"},
  DOS:{label:"Defansif orta saha",group:"OS"},
  MO:{label:"Merkez orta saha",group:"OS"},
  OOS:{label:"Ofansif orta saha",group:"OS"},
  "SĞO":{label:"Sağ orta saha",group:"OS"},
  SLO:{label:"Sol orta saha",group:"OS"},
  "SĞK":{label:"Sağ kanat",group:"FV"},
  SLK:{label:"Sol kanat",group:"FV"},
  SNT:{label:"Santrfor",group:"FV"},
  GF:{label:"Geri forvet",group:"FV"}
} as const;
export type DetailedPosition=keyof typeof detailedPositions;
export const detailedList=Object.keys(detailedPositions) as DetailedPosition[];

/** Mevkiler arası uyum (simetrik değil: bir STP sağ bekte, bir sağ bek stoperde farklı verim verir). */
const affinity:Partial<Record<DetailedPosition,Partial<Record<DetailedPosition,number>>>>={
  "SĞB":{"SĞKB":.95,STP:.82,"SĞO":.8,SLB:.78,DOS:.7,SLKB:.72},
  SLB:{SLKB:.95,STP:.82,SLO:.8,"SĞB":.78,DOS:.7,"SĞKB":.72},
  STP:{DOS:.84,"SĞB":.78,SLB:.78,"SĞKB":.66,SLKB:.66,MO:.66},
  "SĞKB":{"SĞB":.95,"SĞO":.9,"SĞK":.82,SLKB:.8,SLB:.74,STP:.66},
  SLKB:{SLB:.95,SLO:.9,SLK:.82,"SĞKB":.8,"SĞB":.74,STP:.66},
  DOS:{MO:.95,STP:.84,OOS:.72,"SĞB":.68,SLB:.68,"SĞO":.68,SLO:.68},
  MO:{DOS:.93,OOS:.92,"SĞO":.82,SLO:.82,GF:.72,STP:.66},
  OOS:{GF:.95,MO:.9,"SĞK":.82,SLK:.82,"SĞO":.8,SLO:.8,SNT:.76,DOS:.7},
  "SĞO":{"SĞK":.95,"SĞKB":.86,MO:.84,SLO:.82,OOS:.8,"SĞB":.76},
  SLO:{SLK:.95,SLKB:.86,MO:.84,"SĞO":.82,OOS:.8,SLB:.76},
  "SĞK":{"SĞO":.95,SLK:.86,OOS:.84,SNT:.8,GF:.8,"SĞKB":.76},
  SLK:{SLO:.95,"SĞK":.86,OOS:.84,SNT:.8,GF:.8,SLKB:.76},
  SNT:{GF:.92,"SĞK":.78,SLK:.78,OOS:.74},
  GF:{SNT:.92,OOS:.94,"SĞK":.82,SLK:.82,MO:.76}
};

const groupDefault:Record<string,DetailedPosition>={KL:"KL",DF:"STP",OS:"MO",FV:"SNT"};
const shirtHints:Record<number,DetailedPosition>={1:"KL",2:"SĞB",3:"SLB",4:"STP",5:"STP",6:"DOS",8:"MO",10:"OOS",7:"SĞK",11:"SLK",9:"SNT"};

function hash(n:number){let h=Math.imul(n^0x9e3779b9,2654435761);h^=h>>>15;return h>>>0;}

/** Oyuncunun doğal ayrıntılı mevkisi (kayıtlı değilse kararlı tahmin). */
export function naturalPosition(p:Pick<Player,"id"|"position"|"shirtNumber"|"preferredFoot">&{detail?:string}):DetailedPosition{
  if(p.detail&&p.detail in detailedPositions&&detailedPositions[p.detail as DetailedPosition].group===p.position)return p.detail as DetailedPosition;
  if(p.position==="KL")return "KL";
  const hint=p.shirtNumber!==undefined?shirtHints[p.shirtNumber]:undefined;
  if(hint&&detailedPositions[hint].group===p.position)return hint;
  const left=p.preferredFoot==="left", roll=hash(p.id)%100;
  if(p.position==="DF")return roll<52?"STP":roll<74?(left?"SLB":"SĞB"):roll<92?(left?"SĞB":"SLB"):(left?"SLKB":"SĞKB");
  if(p.position==="OS")return roll<26?"DOS":roll<56?"MO":roll<76?"OOS":roll<88?(left?"SLO":"SĞO"):(left?"SĞO":"SLO");
  if(p.position==="FV")return roll<56?"SNT":roll<74?(left?"SLK":"SĞK"):roll<90?(left?"SĞK":"SLK"):"GF";
  return groupDefault[p.position]??"MO";
}

/** Doğal mevkiden ve kayıtlı/çalışılmış ek mevkilerden alternatif mevkiler. */
export function alternativePositions(p:Parameters<typeof naturalPosition>[0]&{altPositions?:string[]}):{position:DetailedPosition;fit:number}[]{
  const natural=naturalPosition(p);
  const trained=(p.altPositions??[]).filter((x):x is DetailedPosition=>x in detailedPositions);
  const rows=Object.entries(affinity[natural]??{}).map(([position,fit])=>({position:position as DetailedPosition,fit:trained.includes(position as DetailedPosition)?Math.max(fit,.95):fit}));
  for(const t of trained)if(t!==natural&&!rows.some(r=>r.position===t))rows.push({position:t,fit:.92});
  return rows.sort((a,b)=>b.fit-a.fit);
}

/** Mevki uyum puanı (0.4 – 1). */
export function positionFit(p:Parameters<typeof alternativePositions>[0],target:DetailedPosition|string):number{
  if(!(target in detailedPositions)){
    // Genel grup (KL/DF/OS/FV) istenirse grubun varsayılan mevkisiyle karşılaştır.
    if(target===p.position)return 1;
    target=groupDefault[target]??"MO";
  }
  const natural=naturalPosition(p);
  if(natural===target)return 1;
  if(target==="KL"||natural==="KL")return .42;
  const alt=alternativePositions(p).find(a=>a.position===target);
  if(alt)return alt.fit;
  return detailedPositions[target as DetailedPosition].group===p.position?.72:.55;
}

export type FitBand="dogal"|"uygun"|"alternatif"|"dusuk"|"uygunDegil";
export function fitBand(fit:number):FitBand{
  return fit>=.999?"dogal":fit>=.9?"uygun":fit>=.78?"alternatif":fit>=.62?"dusuk":"uygunDegil";
}
export const fitLabels:Record<FitBand,{label:string;color:string}>={
  dogal:{label:"Doğal mevki",color:"#2fbf4a"},
  uygun:{label:"Uygun mevki",color:"#9be36b"},
  alternatif:{label:"Alternatif mevki",color:"#f2c500"},
  dusuk:{label:"Düşük uyum",color:"#ff8c1a"},
  uygunDegil:{label:"Uygun olmayan mevki",color:"#e53935"}
};

/** Dizilişler: her yuvanın ayrıntılı mevkisi (0 = kaleci; her satır soldan sağa, hücum yönüne bakarak). */
export const formationSlots:Record<string,DetailedPosition[]>={
  "4-4-2":["KL","SLB","STP","STP","SĞB","SLO","MO","MO","SĞO","SNT","SNT"],
  "4-3-3":["KL","SLB","STP","STP","SĞB","MO","DOS","MO","SLK","SNT","SĞK"],
  "4-2-3-1":["KL","SLB","STP","STP","SĞB","DOS","DOS","SLK","OOS","SĞK","SNT"],
  "3-5-2":["KL","STP","STP","STP","SLKB","MO","DOS","MO","SĞKB","SNT","SNT"],
  "3-4-3":["KL","STP","STP","STP","SLKB","MO","MO","SĞKB","SLK","SNT","SĞK"],
  "5-3-2":["KL","SLKB","STP","STP","STP","SĞKB","MO","DOS","MO","SNT","SNT"],
  "4-1-4-1":["KL","SLB","STP","STP","SĞB","DOS","SLO","MO","MO","SĞO","SNT"],
  "4-2-2-2":["KL","SLB","STP","STP","SĞB","DOS","DOS","OOS","OOS","SNT","SNT"],
  "4-3-1-2":["KL","SLB","STP","STP","SĞB","MO","DOS","MO","OOS","SNT","SNT"],
  "3-4-2-1":["KL","STP","STP","STP","SLKB","MO","MO","SĞKB","OOS","OOS","SNT"],
  "5-4-1":["KL","SLKB","STP","STP","STP","SĞKB","SLO","MO","MO","SĞO","SNT"],
  "4-5-1":["KL","SLB","STP","STP","SĞB","SLO","MO","DOS","MO","SĞO","SNT"]
};

/** Kullanıcının özel dizilişindeki yuva mevkilerini kaydeder. */
export function registerFormationSlots(name:string,slots:DetailedPosition[]){if(slots.length===11)formationSlots[name]=slots;}

/** Yuvanın ayrıntılı mevkisi; özel dizilişlerde genel gruptan türetilir. */
export function slotPosition(formation:string,slot:number,rows?:number[]):DetailedPosition{
  const known=formationSlots[formation]?.[slot];
  if(known)return known;
  if(slot===0)return "KL";
  const shape=rows??[4,4,2];
  let index=slot-1;
  for(let r=0;r<shape.length;r++){
    if(index<shape[r]){
      const count=shape[r], last=r===shape.length-1, first=r===0;
      // Satırlar soldan sağa sıralanır (hücum yönüne bakarak).
      const side=count>=3&&index===0?"left":count>=3&&index===count-1?"right":"centre";
      if(first)return side==="right"?(count>=5?"SĞKB":"SĞB"):side==="left"?(count>=5?"SLKB":"SLB"):"STP";
      if(last)return side==="right"?"SĞK":side==="left"?"SLK":"SNT";
      // Orta saha satırları: savunmanın hemen önündeki tek/çift oyuncu DOS, forvetlerin hemen arkasındaki tek oyuncu OOS.
      const lastMid=r===shape.length-2, firstMid=r===1;
      if(side!=="centre")return side==="right"?"SĞO":"SLO";
      if(firstMid&&shape.length>3&&count<=2)return "DOS";
      if(lastMid&&shape.length>3&&count<=2)return "OOS";
      return "MO";
    }
    index-=shape[r];
  }
  return "MO";
}
