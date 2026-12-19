/**
 * Ayrıntılı maç istatistikleri ve analiz verisi. Hepsi maç motorunun gerçek olaylarından üretilir:
 * her dakikanın aksiyonu (pas, orta, top sürme, uzun top…), topun hangi takımda kaldığı, şut kaydı ve oyuncu konumları.
 */
import type {PitchFrame} from "./pitchEngine";

export interface TeamStats {
  passAtt:number; passOk:number; crossAtt:number; crossOk:number;
  won:number; lost:number; tackles:number; interceptions:number;
  duels:number; duelsWon:number; aerials:number; aerialsWon:number; clearances:number;
}
export interface Analysis {
  teams:[TeamStats,TeamStats];
  /** Takım ısı haritası: topa sahipken topun bulunduğu bölgeler (12×8 ızgara). */
  heat:[number[],number[]];
  /** Oyuncu ortalama konumu: [x toplamı, y toplamı, örnek]. */
  pos:Record<number,[number,number,number]>;
  /** Pas ağı: "pasör-alıcı" sayıları. */
  pairs:[Record<string,number>,Record<string,number>];
  /** Hücum yönleri: sol, orta, sağ (takımın kendi hücum yönüne göre). */
  lanes:[[number,number,number],[number,number,number]];
}
const team=():TeamStats=>({passAtt:0,passOk:0,crossAtt:0,crossOk:0,won:0,lost:0,tackles:0,interceptions:0,duels:0,duelsWon:0,aerials:0,aerialsWon:0,clearances:0});
export const emptyAnalysis=():Analysis=>({teams:[team(),team()],heat:[Array(96).fill(0),Array(96).fill(0)],pos:{},pairs:[{},{}],lanes:[[0,0,0],[0,0,0]]});

const PASSES=new Set(["Pas","Ara pası","Uzun top","Kanat oyunu","Kontratak"]);
/**
 * Motor her dakikayı tek bir hücum evresiyle temsil eder; gerçek bir dakikada birden çok ikili mücadele ve top kaybı olur.
 * Bu çarpanlar bir evrenin içerdiği ortalama olay sayısıdır (sabit model, rastgele değil).
 */
export const PER_PHASE={duels:1,aerials:2,turnover:3,cross:4};

/**
 * Bir dakikanın kaydı. prev: önceki dakikanın sahası; frame: bu dakika; side: topa sahip takım.
 * Top el değiştirdiyse (şut, faul, gol, ofsayt olmadan) önceki aksiyon başarısız sayılır.
 */
export function recordMinute(a:Analysis,prev:PitchFrame|undefined,frame:PitchFrame,side:0|1,stoppedBefore:boolean,passCount:number,passSkill:number,oppPress:number):Analysis{
  const next:Analysis={teams:[{...a.teams[0]},{...a.teams[1]}],heat:[a.heat[0],a.heat[1]],pos:a.pos,pairs:[a.pairs[0],a.pairs[1]],lanes:[[...a.lanes[0]],[...a.lanes[1]]] as Analysis["lanes"]};
  const t=next.teams[side], o=next.teams[1-side];
  // Önceki aksiyonun sonucu: top aynı takımda kaldı mı?
  if(prev?.action&&prev.side!==undefined&&!stoppedBefore){
    const p=next.teams[prev.side], q=next.teams[1-prev.side];
    const kept=prev.side===side;
    const D=PER_PHASE;
    // Her evrede ikili mücadele olur; topu koruyan taraf çoğunu kazanmış sayılır.
    const duels=D.duels+(prev.action==="Top sürme"?2:0)+(kept?0:1);
    p.duels+=duels;q.duels+=duels;
    const share=prev.action==="Top sürme"?(kept?.7:.3):(kept?.6:.4);
    p.duelsWon+=Math.round(duels*share);q.duelsWon+=duels-Math.round(duels*share);
    if(prev.action==="Uzun top"||prev.action==="Orta"||prev.action==="Kanat oyunu"){
      p.aerials+=D.aerials;q.aerials+=D.aerials;
      const won=Math.round(D.aerials*(kept?.65:.35));p.aerialsWon+=won;q.aerialsWon+=D.aerials-won;if(!kept)q.clearances+=2;
    }
    if(prev.action==="Orta"&&kept)p.crossOk+=2;else if(prev.action==="Kanat oyunu"&&kept)p.crossOk+=1;
    if(!kept){
      p.lost+=D.turnover;q.won+=D.turnover;
      if(frame.action==="Top kapma"||prev.action==="Top sürme"){q.tackles+=2;q.interceptions+=1;}else{q.interceptions+=2;q.tackles+=1;}
      if(PASSES.has(prev.action))p.passOk=Math.max(0,p.passOk-1);
    }
  }
  // Ortalar: orta evresi birkaç orta denemesi, kanat oyunu bir orta denemesi içerir; başarı top takımda kalınca sayılır.
  if(frame.action==="Orta")t.crossAtt+=PER_PHASE.cross;
  else if(frame.action==="Kanat oyunu"||frame.action==="Kontratak")t.crossAtt+=1;
  // Bu dakikadaki paslar: ilk pas zinciri başarılı, son pas ancak top takımda kalırsa sayılır (sonraki dakikada kesinleşir).
  if(frame.action&&PASSES.has(frame.action)&&frame.target!==undefined){
    const accuracy=Math.max(.45,Math.min(.93,.79+(passSkill-60)/170-(oppPress-50)/450-(frame.action==="Uzun top"?.17:frame.action==="Ara pası"?.12:0)));
    t.passAtt+=passCount;t.passOk+=Math.round(passCount*accuracy);
    if(frame.actor!==undefined){const key=`${frame.actor}-${frame.target}`;next.pairs[side]={...next.pairs[side],[key]:(next.pairs[side][key]??0)+1};}
  }
  void o;
  // Isı haritası ve hücum yönü (topa sahip takım).
  const [bx,by]=frame.ball;
  const cell=Math.min(11,Math.max(0,Math.floor(bx/100*12)))+Math.min(7,Math.max(0,Math.floor(by/100*8)))*12;
  const heat=[...next.heat[side]];heat[cell]++;next.heat[side]=heat;
  const progress=side===0?bx/100:1-bx/100;
  if(progress>.6){const left=side===0?by<33:by>67, right=side===0?by>67:by<33;next.lanes[side][left?0:right?2:1]++;}
  // Ortalama konumlar (her takım kendi hücum yönüne göre aynalanmadan ham saha koordinatı).
  const pos={...next.pos};
  for(const p of frame.players){const cur=pos[p.id]??[0,0,0];pos[p.id]=[cur[0]+p.point[0],cur[1]+p.point[1],cur[2]+1];}
  next.pos=pos;
  return next;
}
