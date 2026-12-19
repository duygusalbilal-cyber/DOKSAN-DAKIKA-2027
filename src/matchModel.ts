/**
 * Gerçekçi maç modeli: şut kalitesi (xG), kaleci, faul/kart/penaltı ve hakem karakteri.
 * xG ile gol olasılığı aynı pozisyon kalitesi modelinden türetilir:
 *   xG          = pozisyon kalitesi (mesafe, açı, şut türü, pas kalitesi, savunma baskısı)
 *   golOlasılığı = xG × bitirici/kaleci farkı × kondisyon
 * Gol, kurtarış, blok, direk ve aut aynı olasılık dağılımından tek zarla seçilir.
 */
import type {Attributes} from "./playerRatings";

export type ShotKind="open"|"header"|"oneOnOne"|"longShot"|"freeKick"|"penalty";
/** disallowed: VAR incelemesi sonrası iptal edilen gol. */
export type ShotOutcome="goal"|"saved"|"blocked"|"post"|"wide"|"disallowed";
/** creator: şutu hazırlayan pas (kilit pas / beklenen asist için). */
export interface ShotRecord {minute:number;side:0|1;player:number;x:number;y:number;xg:number;kind:ShotKind;outcome:ShotOutcome;assist?:number;creator?:number;setPiece?:boolean}

export interface Referee {name:string;strictness:number;tolerance:number;advantage:number}

const refereeNames=["Halil Umut Meler","Arda Kardeşler","Ali Şansalan","Atilla Karaoğlan","Cihan Aydın","Zorbay Küçük","Ozan Ergün","Volkan Bayarslan",
  "Mert Güzenge","Kadir Sağlam","Yasin Kol","Erkan Özdamar","Abdullah Buğra Taşkınsoy","Gürcan Hasova","Oğuzhan Çakır","Reşat Onur Coşkunses",
  "Burak Şeker","Alper Akarsu","Emre Kargın","Batuhan Kolak"];

/** Basit, tekrarlanabilir karma: aynı maç için aynı hakem. */
function hash(...values:number[]){
  let h=2166136261;
  for(const v of values){h^=v&0xffff;h=Math.imul(h,16777619);h^=v>>>16;h=Math.imul(h,16777619);}
  return h>>>0;
}

/** Maça hakem atar. Hakemlerin kart eğilimi, faul toleransı ve avantaj kullanımı farklıdır. */
export function assignReferee(home:number,away:number,season=0):Referee{
  const h=hash(home+1000,away+7,season);
  const index=h%refereeNames.length;
  const traits=hash(index,4242);
  return {
    name:refereeNames[index],
    // 0.80 – 1.24: kart eğilimi
    strictness:+(.8+((traits&255)/255)*.44).toFixed(2),
    // 0.85 – 1.15: düdük çalma eşiği (yüksek tolerans = daha az faul)
    tolerance:+(.85+(((traits>>8)&255)/255)*.3).toFixed(2),
    advantage:+(((traits>>16)&255)/255).toFixed(2)
  };
}

const bound=(v:number,lo:number,hi:number)=>Math.max(lo,Math.min(hi,v));

/** Şut noktası (kaleye uzaklık metre, merkeze yatay uzaklık metre). */
export function shotSpot(kind:ShotKind,position:string,rng:()=>number,range?:[number,number]):{depth:number;lateral:number}{
  const exp=(mean:number)=>-Math.log(1-rng()*.999)*mean;
  switch(kind){
    case "penalty":return {depth:11,lateral:0};
    case "header":return range?{depth:range[0]+rng()*(range[1]-range[0]),lateral:(rng()-.5)*14}:{depth:4+rng()*8,lateral:(rng()-.5)*14};
    case "oneOnOne":return {depth:7+rng()*7,lateral:(rng()-.5)*12};
    case "freeKick":return {depth:17+rng()*12,lateral:(rng()-.5)*26};
    case "longShot":return {depth:20+exp(5),lateral:(rng()-.5)*30};
    default:{
      const start=position==="FV"?6:position==="OS"?9:11;
      const depth=Math.min(32,start+exp(position==="FV"?7:8));
      return {depth,lateral:(rng()-.5)*2*Math.min(depth*.85,24)};
    }
  }
}

/** Kalenin şut noktasından görünen açısı (radyan). */
export function goalAngle(depth:number,lateral:number){
  const x=Math.max(.5,depth), y=Math.abs(lateral);
  const a=Math.atan2(7.32*x,x*x+y*y-3.66*3.66);
  return a<0?a+Math.PI:a;
}

export interface ShotInput {
  kind:ShotKind;
  depth:number;
  lateral:number;
  /** Pası veren oyuncunun pas/vizyon ortalaması (yoksa undefined). */
  assistQuality?:number;
  /** Hücum ile savunma bloklarının farkı (pozitif: hücum üstün). */
  pressure:number;
  /** Pozisyonun oluşma şekli: kontratak, ara pası vb. */
  transition?:boolean;
  /** Duran top organizasyonu / savunması çarpanı. */
  quality?:number;
}

/** Pozisyon kalitesi = xG. Oyuncu yetenekleri burada değil, gol olasılığında kullanılır. */
export function expectedGoal(s:ShotInput){
  if(s.kind==="penalty")return .76;
  const r=Math.hypot(s.depth,s.lateral);
  const angle=goalAngle(s.depth,s.lateral)/Math.max(.01,goalAngle(r,0));
  let q=.92*Math.exp(-r/6.6)*bound(angle,.22,1);
  if(s.kind==="header")q*=.52;
  if(s.kind==="oneOnOne")q*=1.45;
  if(s.kind==="freeKick")q=Math.max(.025,q*.75);
  if(s.assistQuality!==undefined)q*=1+bound((s.assistQuality-60)/220,-.12,.15);
  if(s.transition)q*=1.12;
  if(s.quality)q*=s.quality;
  // Savunma baskısı: üstün bir savunma bloğu pozisyon kalitesini düşürür.
  q*=bound(1+s.pressure/170,.72,1.2);
  return bound(q,.01,.92);
}

const average=(a:Attributes,keys:(keyof Attributes)[])=>keys.reduce((sum,k)=>sum+a[k],0)/keys.length;

/** Kaleci becerisi şut türüne göre farklı özelliklerden hesaplanır. */
export function keeperSkill(k:Attributes|undefined,kind:ShotKind,fitness=100,morale=70){
  if(!k)return 20;
  const reflex=k.reflexes, handling=k.goalkeeping, positioning=k.positioning, oneOnOne=(k.composure+k.reflexes)/2,
    aerial=(k.goalkeeping+k.heading+k.positioning)/3, concentration=k.decisions;
  const raw=kind==="header"?aerial*.45+handling*.25+reflex*.3:
    kind==="oneOnOne"?oneOnOne*.6+positioning*.25+concentration*.15:
    kind==="penalty"?reflex*.55+positioning*.25+concentration*.2:
    kind==="longShot"||kind==="freeKick"?positioning*.4+reflex*.35+handling*.25:
    reflex*.42+positioning*.33+handling*.15+concentration*.1;
  return raw-(100-fitness)*.08+(morale-70)*.04;
}

/** Şutçunun şut türüne uygun becerisi. */
export function finisherSkill(a:Attributes,kind:ShotKind,fitness=100){
  const raw=kind==="penalty"?a.penalties*.75+a.composure*.25:
    kind==="header"?a.heading*.7+a.positioning*.15+a.strength*.15:
    kind==="freeKick"?a.freeKicks*.75+a.technique*.25:
    kind==="longShot"?average(a,["longShots","shotPower","technique"]):
    kind==="oneOnOne"?a.finishing*.5+a.composure*.35+a.dribbling*.15:
    a.finishing*.55+a.composure*.25+a.technique*.1+a.weakFoot*.1;
  return raw-(100-fitness)*.1;
}

export interface ShotResolution {xg:number;outcome:ShotOutcome;goalChance:number}

/** Tek zarla tutarlı sonuç: gol < kurtarış < blok < direk < aut. */
export function resolveShot(input:ShotInput,finisher:number,keeper:number,rng:()=>number,baseline=3.3):ShotResolution{
  const xg=expectedGoal(input);
  // baseline: bu maçtaki ortalama şutçu–kaleci farkı. Böylece ortalama bir şutçu ortalama bir kaleciye karşı
  // tam olarak xG kadar gol olasılığına sahip olur; farklı liglerdeki derecelendirme ölçeği sonucu bozmaz.
  const edge=bound((finisher-keeper-baseline)/45,-.6,.5);
  // 0.89: şutçu dağılımının dışbükeylik düzeltmesi (ortalamada gol ≈ xG).
  const goalChance=bound(xg*Math.exp(edge)*.89,.004,.95);
  const penalty=input.kind==="penalty";
  // İsabet: yüksek kaliteli pozisyonlarda daha sık kaleyi bulur.
  const accuracy=bound((penalty?.9:.22+xg*.95)+(finisher-60)/350,goalChance+.04,.95);
  const block=penalty||input.kind==="header"?0:bound(.27-input.pressure/400+(input.depth>20?.05:0),.12,.4)*(1-accuracy);
  const post=penalty?.03:(1-accuracy-block)*.06;
  const roll=rng();
  const outcome:ShotOutcome=roll<goalChance?"goal":roll<accuracy?"saved":roll<accuracy+block?"blocked":roll<accuracy+block+post?"post":"wide";
  return {xg,outcome,goalChance};
}

export interface FoulInput {
  progress:number;
  action?:string;
  /** Faul yapan oyuncunun top kapma / markaj / karar ortalaması. */
  defending:number;
  press:number;
  minute:number;
  scoreGap:number;
  booked:boolean;
  referee:Referee;
}
export interface FoulResult {inBox:boolean;severity:number;card:"none"|"yellow"|"red";tactical:boolean;lastMan:boolean}

/** Faulün konumu, şiddeti, oyuncu özellikleri, hakem karakteri ve maçın gerginliği birlikte değerlendirilir. */
export function judgeFoul(f:FoulInput,rng:()=>number):FoulResult{
  const dangerous=f.action==="Top sürme"||f.action==="Ara pası"||f.action==="Kontratak"||f.action==="Orta";
  const inBox=f.progress>.78&&rng()<(dangerous?.34:.12)*bound((f.progress-.76)*5,.3,1.1);
  const tactical=f.action==="Kontratak"&&f.progress<.75;
  const lastMan=(f.action==="Kontratak"||f.action==="Ara pası")&&f.progress>.72&&rng()<.16;
  const tension=(f.minute>75&&Math.abs(f.scoreGap)<=1?.22:0)+(f.minute>60?.08:0);
  const recklessness=bound((62-f.defending)/90+(f.press-50)/220,-.2,.45);
  const severity=bound(rng()*.7+recklessness+tension*.6,0,1.5);
  // Kartlı oyuncular daha dikkatli müdahale eder.
  const caution=f.booked?.62:1;
  let card:FoulResult["card"]="none";
  const yellowChance=(.105+severity*.1+(tactical?.38:0)+(inBox?.12:0)+tension*.15)*f.referee.strictness*caution;
  const redChance=(severity>1.2?.035:.0012)+(lastMan&&!inBox?.32:0)+(lastMan&&inBox?.06:0);
  const roll=rng();
  if(roll<redChance*f.referee.strictness)card="red";
  else if(roll<redChance*f.referee.strictness+yellowChance)card="yellow";
  return {inBox,severity,card,tactical,lastMan};
}

/** Hakem karakteri ve pres yoğunluğuna göre dakika başına faul olasılığı. */
export function foulRate(press:number,referee:Referee,minute:number){
  return bound((.255+(press-50)/550+(minute>70?.02:0))/referee.tolerance,.12,.42);
}

/** Maçın iki kadrosu için ortalama şutçu–kaleci farkı (şut payına göre ağırlıklı). */
export function finishingBaseline(teams:{position:string;attributes:Attributes}[][]){
  let fin=0,weight=0,keep=0,keepers=0;
  for(const team of teams)for(const p of team){
    if(p.position==="KL"){keep+=keeperSkill(p.attributes,"open");keepers++;continue;}
    const w=p.position==="FV"?4.2:p.position==="OS"?2.1:.55;
    fin+=finisherSkill(p.attributes,"open")*w;weight+=w;
  }
  return weight&&keepers?fin/weight-keep/keepers:3.3;
}
