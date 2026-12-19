/**
 * Oyuncu kişiliği ve psikolojik özellikleri. Kaynak veride kişilik bilgisi olmadığı için her oyuncu için
 * kimliğinden ve maç içi özelliklerinden (liderlik, soğukkanlılık, takım oyunu, karar verme) kararlı biçimde türetilir;
 * aynı oyuncu her zaman aynı kişiliğe sahiptir. Arayüzde "gözlem/tahmin" olarak sunulur.
 */
import type {Player} from "./engine";
import {attributesFor} from "./playerRatings";

export interface Personality {
  professionalism:number; ambition:number; leadership:number; loyalty:number; discipline:number;
  pressure:number; teamPlayer:number; confidence:number; determination:number;
}
export const traitLabels:Record<keyof Personality,string>={
  professionalism:"Profesyonellik",ambition:"Hırs",leadership:"Liderlik",loyalty:"Sadakat",discipline:"Disiplin",
  pressure:"Baskı altında oynama",teamPlayer:"Takım oyunculuğu",confidence:"Özgüven",determination:"Kararlılık"
};

function hash(n:number,salt:number){let h=Math.imul(n^0x9e3779b9^salt*0x85ebca6b,2654435761);h^=h>>>16;h=Math.imul(h,0x45d9f3b);h^=h>>>13;return h>>>0;}
const roll=(id:number,salt:number)=>hash(id,salt)%1000/1000;
const clamp=(v:number)=>Math.max(1,Math.min(20,Math.round(v)));

const cache=new WeakMap<Player,Personality>();
/** 1–20 ölçeğinde kişilik özellikleri. */
export function personalityOf(p:Player):Personality{
  const hit=cache.get(p);if(hit)return hit;
  const a=attributesFor(p);
  const base=(salt:number,attr=50)=>clamp(4+roll(p.id,salt)*12+(attr-55)/10);
  const result:Personality={
    professionalism:base(1,(a.decisions+a.teamwork)/2),ambition:base(2,p.potential),leadership:base(3,a.leadership),
    loyalty:base(4),discipline:base(5,100-Math.max(0,a.strength-a.decisions)),pressure:base(6,a.composure),
    teamPlayer:base(7,a.teamwork),confidence:base(8,(a.composure+p.ability)/2),determination:base(9,(a.stamina+a.decisions)/2)
  };
  cache.set(p,result);
  return result;
}

/** Kısa kişilik tanımı (FM tarzı). */
export function personalityLabel(t:Personality){
  if(t.professionalism>=16&&t.determination>=14)return "Model profesyonel";
  if(t.leadership>=16&&t.teamPlayer>=13)return "Doğal lider";
  if(t.ambition>=16&&t.loyalty<=8)return "Hırslı, kariyer odaklı";
  if(t.loyalty>=16)return "Kulübüne sadık";
  if(t.discipline<=6)return "Disiplin sorunu yaşayabilir";
  if(t.pressure<=6)return "Baskı altında zorlanabilir";
  if(t.professionalism<=6)return "Profesyonelliği düşük";
  if(t.confidence>=16)return "Özgüvenli";
  return "Dengeli";
}

/** Gelişim çarpanı (0.75–1.3): profesyonellik ve kararlılık gelişimi hızlandırır. */
export function developmentFactor(t:Personality){return .75+(t.professionalism*.6+t.determination*.4-1)/19*.55;}
