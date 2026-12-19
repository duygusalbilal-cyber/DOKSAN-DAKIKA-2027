/**
 * Akıllı yardımcı antrenör.
 * Maç öncesi, sırası ve sonrasında kullanıcı takımı için karar verir; aynı karar çekirdeği rakip
 * teknik direktörler tarafından da kullanılır (opponentAI.ts). Bütün fonksiyonlar saftır: verilen maç
 * durumundan karar üretir, durumu kendisi değiştirmez. Uygulama applySub / applyTactic ile yapılır.
 */
import type {Career,Player} from "./engine";
import type {Live} from "./liveMatch";
import {liveRating} from "./liveMatch";
import {formationRows,management,slotFit,unavailable} from "./management";
import type {Management} from "./management";
import {attributesFor} from "./playerRatings";
import {slotPosition,detailedPositions} from "./positions";
import type {Plan} from "./matchTactics";

export type AssistantMode="manuel"|"oneri"|"otomatik";
export interface AssistantSettings {
  mode:AssistantMode;
  /** Otomasyon izinleri (yalnızca tam otomatik modda uygulanır). */
  allowSubs:boolean; allowTactics:boolean; allowRotation:boolean;
  subTired:boolean; subInjured:boolean; subInjuryRisk:boolean; subSecondYellow:boolean; subLowRating:boolean;
  subByScore:boolean; youth:boolean; restStars:boolean; keepKeeper:boolean; confirmSubs:boolean;
  conditionLimit:number; ratingLimit:number; startMinute:number;
  notifications:boolean;
}
export const defaultAssistant:AssistantSettings={
  mode:"oneri",allowSubs:true,allowTactics:true,allowRotation:false,
  subTired:true,subInjured:true,subInjuryRisk:true,subSecondYellow:true,subLowRating:true,
  subByScore:true,youth:false,restStars:false,keepKeeper:true,confirmSubs:false,
  conditionLimit:65,ratingLimit:6,startMinute:60,notifications:true
};
export function assistantSettings(m:Pick<Management,"assistant">):AssistantSettings{
  return {...defaultAssistant,...(m.assistant??{})};
}

export interface LiveTactic {
  tempo:number; press:number; attitude:string; passing:string; plan:Plan; line:number; width:number; timeWasting:number;
}
export type AlertLevel="düşük"|"orta"|"yüksek"|"kritik";
export type AlertKind="kondisyon"|"sakatlık"|"sakatlıkRiski"|"ikinciSarı"|"performans"|"savunma"|"rakipTaktik"|"ortaSaha"|
  "hücum"|"kanat"|"değişiklik"|"diziliş"|"skorKoruma"|"hak";
/** reason: uygulandığında anlatıma yazılan cümle; advice: öneri olarak gösterilen cümle. */
export interface SubProposal {out:number;in:number;slot:number;reason:string;urgency:number;kind:string;advice?:string}
export interface TacticDecision {profile:string;patch:Partial<LiveTactic>;reason:string;formationNote?:string;advice?:string}
export interface Alert {
  key:string; kind:AlertKind; level:AlertLevel; minute:number; text:string;
  sub?:SubProposal; tactic?:TacticDecision;
}
/** Bir takımın maç içi teknik heyet durumu (kullanıcı ve rakip için aynı yapı). */
export interface CoachState {
  lineup:number[]; formation:string; used:number[]; windowsUsed:number;
  tactic:LiveTactic; base:LiveTactic; profile?:string;
  lastTactic?:number; lastSub?:number; manualUntil?:number;
  bench?:number[];
  /** Kırmızı kart düzeni uygulanmış oyuncular. */
  handledReds?:number[];
  seen?:Record<string,number>; snoozed?:Record<string,number>; dismissed?:string[];
}
export const MAX_SUBS=5, MAX_WINDOWS=3;

const LEVEL_ORDER:Record<AlertLevel,number>={kritik:3,yüksek:2,orta:1,düşük:0};
const clamp=(v:number,lo=0,hi=100)=>Math.max(lo,Math.min(hi,v));

export function baseTactic(m:Management):LiveTactic{
  return {tempo:m.tempo,press:m.press,attitude:m.attitude??"Dengeli",passing:m.passing??"Karma",plan:(m.plan??"Dengeli") as Plan,
    line:m.line??50,width:m.width??50,timeWasting:m.timeWasting??0};
}
export function newCoachState(m:Management,lineup=m.lineup,formation=m.formation,bench?:number[]):CoachState{
  const base=baseTactic(m);
  return {lineup:[...lineup],formation,used:[],windowsUsed:0,tactic:{...base},base,bench};
}

/** Devre arası ve başlama vuruşu serbest değişiklik penceresidir. */
export function freeWindow(live:Live){return live.minute===0||live.minute===(live.halfEnd??45);}

/** Son "span" dakikadaki istatistik farkı (5 dakikalık anlık görüntülerden). */
export function recent(live:Live,span=10){
  const snaps=live.snapshots??[];
  const from=[...snaps].reverse().find(s=>s.minute<=live.minute-span)??{minute:0,possession:[0,0] as [number,number],xg:[0,0] as [number,number],shots:[0,0] as [number,number]};
  const d=(now:[number,number],then:[number,number])=>[now[0]-then[0],now[1]-then[1]] as [number,number];
  return {minutes:live.minute-from.minute,possession:d(live.possession,from.possession),xg:d(live.xg,from.xg),shots:d(live.shots,from.shots)};
}

export interface TeamContext {
  career:Career; live:Live; side:0|1; state:CoachState; squad:Player[];
  /** Takımın kullanabileceği yedekler (kulübe). */
  bench:Player[];
  settings:AssistantSettings;
  /** Kendi gücü / rakip gücü. */
  strength:number;
  mg?:Management;
  character?:CoachCharacter;
}
export type CoachCharacter="Hücumcu"|"Savunmacı"|"Genç odaklı"|"Esnek"|"Dengeli";

const condition=(ctx:TeamContext,id:number)=>ctx.live.condition?.[id]??ctx.mg?.fitness[id]??100;
const onPitch=(ctx:TeamContext)=>ctx.state.lineup.map((id,slot)=>({id,slot})).filter(({id})=>id>=0&&!ctx.live.players[id]?.red);
const player=(ctx:TeamContext,id:number)=>ctx.squad.find(p=>p.id===id);
const name=(ctx:TeamContext,id:number)=>player(ctx,id)?.name??"Oyuncu";
const scoreDiff=(ctx:TeamContext)=>ctx.live.score[ctx.side]-ctx.live.score[1-ctx.side];

/** Kulübede kalan, oyuna girebilecek oyuncular. */
export function availableBench(ctx:Pick<TeamContext,"bench"|"state"|"live"|"mg">){
  return ctx.bench.filter(p=>!ctx.state.lineup.includes(p.id)&&!ctx.state.used.includes(p.id)&&
    !ctx.live.players[p.id]?.red&&!ctx.live.players[p.id]?.injured&&!(ctx.mg&&unavailable(ctx.mg,p.id)));
}

interface Need {id:number;slot:number;kind:string;urgency:number;reason:string;style?:"attack"|"defend"|"young"}

/** Oyundaki her oyuncu için değişiklik ihtiyacı (kondisyon, sakatlık, kart, performans, skor). */
export function substitutionNeeds(ctx:TeamContext):Need[]{
  const {live,settings:s}=ctx, minute=live.minute, diff=scoreDiff(ctx), needs:Need[]=[];
  const late=minute>=s.startMinute;
  const opp=1-ctx.side, rec=recent(live,15);
  for(const {id,slot} of onPitch(ctx)){
    const p=player(ctx,id); if(!p)continue;
    const stats=live.players[id], cond=condition(ctx,id), keeper=p.position==="KL";
    const onFor=(live.minutes[id]??0);
    if(stats?.injured){if(s.subInjured)needs.push({id,slot,kind:"sakatlık",urgency:100,reason:"sakatlandığı için"});continue;}
    if(keeper&&s.keepKeeper){
      if(cond<35)needs.push({id,slot,kind:"kondisyon",urgency:70,reason:`kondisyonu %${Math.round(cond)} seviyesine düştüğü için`});
      continue;
    }
    if(s.subInjuryRisk&&minute>=45&&cond<s.conditionLimit-12)
      needs.push({id,slot,kind:"sakatlıkRiski",urgency:62+(s.conditionLimit-12-cond),reason:`kondisyonu %${Math.round(cond)} ve sakatlık riski yüksek olduğu için`});
    else if(s.subTired&&late&&cond<s.conditionLimit)
      needs.push({id,slot,kind:"kondisyon",urgency:40+(s.conditionLimit-cond)*2,reason:`kondisyonu %${Math.round(cond)} seviyesine düştüğü için`});
    // Son bölümde taze güç: sınırın biraz üstündeki yorgun oyuncular da değerlendirilir.
    else if(s.subTired&&minute>=Math.max(68,s.startMinute+6)&&cond<s.conditionLimit+14)
      needs.push({id,slot,kind:"kondisyon",urgency:30+Math.round((s.conditionLimit+14-cond)*1.5),reason:`kondisyonu %${Math.round(cond)} olduğu için taze güç`});
    if(s.subSecondYellow&&(stats?.yellow??0)===1&&minute>=50){
      const defensive=p.position==="DF"||slotPosition(ctx.state.formation,slot,formationRows(ctx.state.formation))==="DOS";
      const risk=.25+(defensive?.15:0)+((stats?.fouls??0)>=2?.25:0)+(rec.shots[opp]>=3?.15:0)+(attributesFor(p).decisions<55?.1:0);
      if(risk>=.5)needs.push({id,slot,kind:"ikinciSarı",urgency:Math.round(risk*80),reason:"sarı kartlı ve ikinci sarı kart riski yüksek olduğu için"});
    }
    if(s.subLowRating&&late&&onFor>=30){
      const rating=liveRating(live,p,ctx.side);
      if(rating!==undefined&&rating<s.ratingLimit)
        needs.push({id,slot,kind:"performans",urgency:35+Math.round((s.ratingLimit-rating)*20),reason:`performansı düşük kaldığı için (${rating.toFixed(1)})`});
    }
  }
  const pitch=onPitch(ctx).map(x=>({...x,p:player(ctx,x.id)!})).filter(x=>x.p&&x.p.position!=="KL");
  if(s.subByScore&&!needs.some(n=>n.urgency>=60)){
    if(diff<0&&minute>=62){
      const cand=pitch.filter(x=>x.p.position!=="FV").sort((a,b)=>(liveRating(live,a.p,ctx.side)??6)-(liveRating(live,b.p,ctx.side)??6))[0];
      if(cand)needs.push({id:cand.id,slot:cand.slot,kind:"skor",urgency:minute>=75?45:32,reason:"skoru çevirmek için hücum gücü artırılıyor",style:"attack"});
    }else if(diff===1&&minute>=76){
      const cand=pitch.filter(x=>x.p.position==="FV"||x.p.position==="OS").sort((a,b)=>condition(ctx,a.id)-condition(ctx,b.id))[0];
      if(cand)needs.push({id:cand.id,slot:cand.slot,kind:"skor",urgency:30,reason:"skoru korumak için savunma dengesi güçlendiriliyor",style:"defend"});
    }
  }
  if(s.youth&&diff>=3&&minute>=70){
    const cand=pitch.filter(x=>x.p.age>23).sort((a,b)=>condition(ctx,a.id)-condition(ctx,b.id))[0];
    if(cand)needs.push({id:cand.id,slot:cand.slot,kind:"genç",urgency:24,reason:"genç bir oyuncuya süre vermek için",style:"young"});
  }
  if(s.restStars&&diff>=2&&minute>=65){
    const star=pitch.sort((a,b)=>b.p.ability-a.p.ability)[0];
    if(star)needs.push({id:star.id,slot:star.slot,kind:"dinlendirme",urgency:26,reason:"sonraki maçlar için dinlendirildiği için"});
  }
  // Aynı oyuncu için en acil ihtiyaç kalır.
  const best=new Map<number,Need>();
  for(const n of needs)if((best.get(n.id)?.urgency??-1)<n.urgency)best.set(n.id,n);
  return [...best.values()].sort((a,b)=>b.urgency-a.urgency);
}

/** Yuvaya en uygun yedek: doğal/alternatif mevki şart; sırf kondisyonu yüksek diye yanlış mevkideki oyuncu alınmaz. */
export function bestReplacement(ctx:TeamContext,need:Pick<Need,"slot"|"style"|"urgency">,taken=new Set<number>()):Player|undefined{
  const keeperSlot=need.slot===0;
  const pool=availableBench(ctx).filter(p=>!taken.has(p.id)&&(p.position==="KL")===keeperSlot);
  const minFit=need.urgency>=90?.62:.78;
  let best:Player|undefined,bestValue=-Infinity;
  for(const p of pool){
    const fit=slotFit(p,ctx.state.formation,need.slot);
    if(fit<minFit)continue;
    const a=attributesFor(p);
    const cond=condition(ctx,p.id);
    let value=p.ability*fit*Math.sqrt(cond/100);
    if(need.style==="attack")value+=(a.finishing+a.dribbling+a.pace)/30;
    if(need.style==="defend")value+=(a.tackling+a.marking+a.stamina)/30;
    if(need.style==="young")value+=p.age<=21?25:-50;
    if(value>bestValue){best=p;bestValue=value;}
  }
  return best;
}

/** Değişiklik planı: hak ve pencere bütçesi, son bölüm için hak saklama ve bekleme süresi uygulanır. */
export function planSubstitutions(ctx:TeamContext,reserved:SubProposal[]=[]):SubProposal[]{
  const {live,state}=ctx, minute=live.minute;
  const free=freeWindow(live);
  let remaining=MAX_SUBS-state.used.length-reserved.length;
  const windowsLeft=MAX_WINDOWS-state.windowsUsed;
  if(remaining<=0||(!free&&windowsLeft<=0)||live.minute>=(live.endMinute??90))return [];
  const needs=substitutionNeeds(ctx).filter(n=>!reserved.some(r=>r.out===n.id)), out:SubProposal[]=[], taken=new Set<number>(reserved.map(r=>r.in));
  for(const need of needs){
    if(remaining<=0)break;
    const urgent=need.urgency>=90;
    if(!urgent){
      if(minute>=88)continue;
      if(state.lastSub!==undefined&&minute-state.lastSub<5&&!out.length)continue;
      // Son bölüm için bir hak ve son pencereyi sakla.
      if(remaining<=1&&minute<80&&need.urgency<60)continue;
      if(!free&&windowsLeft<=1&&minute<75&&need.urgency<60&&remaining>1)continue;
      if(need.urgency<30)continue;
    }
    // Aynı pencerede en fazla üç değişiklik; acil olmayanları ek olarak gruplar.
    if(out.length>=3||(out.length>0&&need.urgency<40))break;
    const incoming=bestReplacement(ctx,need,taken);
    if(!incoming)continue;
    taken.add(incoming.id);remaining--;
    out.push({out:need.id,in:incoming.id,slot:need.slot,urgency:need.urgency,kind:need.kind,
      reason:`${name(ctx,need.id)}, ${need.reason} ${incoming.name} ile değiştirildi.`,
      advice:`${name(ctx,need.id)} yerine ${incoming.name} girsin (${need.reason.replace(/ için$/,"")}).`});
  }
  return out;
}

/** Kırmızı kart sonrası savunma yeniden kurulur: hücumcu çıkar, savunmacı/kaleci boşalan yere girer. */
export function redCardReshuffle(ctx:TeamContext):SubProposal|undefined{
  const {live,state}=ctx;
  if(MAX_SUBS-state.used.length<=0||(!freeWindow(live)&&state.windowsUsed>=MAX_WINDOWS))return;
  const redSlot=state.lineup.findIndex(id=>id>=0&&live.players[id]?.red&&!(state.handledReds??[]).includes(id));
  if(redSlot<0)return;
  const redPlayer=player(ctx,state.lineup[redSlot]);
  const group=redPlayer?.position;
  if(group!=="KL"&&group!=="DF")return;
  const attackers=onPitch(ctx).map(x=>({...x,p:player(ctx,x.id)!})).filter(x=>x.p&&x.p.position==="FV")
    .sort((a,b)=>(liveRating(live,a.p,ctx.side)??6)-(liveRating(live,b.p,ctx.side)??6));
  const sacrifice=attackers[0]??onPitch(ctx).map(x=>({...x,p:player(ctx,x.id)!})).filter(x=>x.p&&x.p.position==="OS")[0];
  if(!sacrifice)return;
  const incoming=bestReplacement(ctx,{slot:redSlot,urgency:95});
  if(!incoming)return;
  return {out:sacrifice.id,in:incoming.id,slot:redSlot,urgency:95,kind:"kırmızı",
    reason:`Kırmızı kart sonrası ${group==="KL"?"kaleye":"savunmaya"} ${incoming.name} girdi; ${name(ctx,sacrifice.id)} oyundan çıktı.`,
    advice:`Kırmızı kart sonrası ${name(ctx,sacrifice.id)} çıksın, ${group==="KL"?"kaleye":"savunmaya"} ${incoming.name} girsin.`};
}

/** Değişikliği uygular. Kırmızı kart düzeninde atılan oyuncunun yeri boşalır, giren oyuncu savunmadaki yuvaya geçer. */
export function applySub(state:CoachState,proposal:SubProposal,live:Live):CoachState{
  const lineup=[...state.lineup];
  const outSlot=lineup.indexOf(proposal.out);
  if(outSlot<0||state.used.length>=MAX_SUBS)return state;
  if(outSlot===proposal.slot)lineup[outSlot]=proposal.in;
  else{
    // Kırmızı kart düzeni: atılan oyuncunun kimliği çıkan oyuncunun yuvasına taşınır (motor onu sahada saymaz).
    const red=lineup[proposal.slot];
    lineup[proposal.slot]=proposal.in;
    lineup[outSlot]=red;
  }
  const free=freeWindow(live);
  const sameWindow=state.lastSub===live.minute;
  const red=outSlot===proposal.slot?undefined:state.lineup[proposal.slot];
  return {...state,lineup,used:[...state.used,proposal.out],lastSub:live.minute,
    handledReds:red!==undefined?[...(state.handledReds??[]),red]:state.handledReds,
    windowsUsed:state.windowsUsed+(free||sameWindow?0:1)};
}

/** Kalan oyunculara göre diziliş açıklaması (ör. 4-4-1). */
export function shapeNote(ctx:TeamContext){
  const counts={DF:0,OS:0,FV:0};
  for(const {slot} of onPitch(ctx)){
    const group=detailedPositions[slotPosition(ctx.state.formation,slot,formationRows(ctx.state.formation))].group;
    if(group in counts)counts[group as keyof typeof counts]++;
  }
  return `${counts.DF}-${counts.OS}-${counts.FV}`;
}

/**
 * Skora, dakikaya, rakip gücüne ve maç istatistiklerine göre uyarlanabilir taktik.
 * Sabit kural değil: güç oranı ve karakter eşikleri kaydırır. Kararlar arasında bekleme süresi vardır.
 */
export function decideTactic(ctx:TeamContext):TacticDecision|undefined{
  const {live,state}=ctx, minute=live.minute, diff=scoreDiff(ctx), base=state.base;
  if(minute<5||live.minute>=(live.endMinute??90))return;
  const ownRed=live.timeline.some(e=>e.kind==="red"&&e.side===ctx.side);
  const oppRed=live.timeline.some(e=>e.kind==="red"&&e.side!==ctx.side);
  const rec=recent(live,10), side=ctx.side, opp=1-side;
  const share=rec.possession[side]/Math.max(1,rec.possession[0]+rec.possession[1]);
  const ch=ctx.character??"Dengeli";
  const attackShift=ch==="Hücumcu"?-6:ch==="Savunmacı"?6:0;
  const stronger=ctx.strength>=1.04, weaker=ctx.strength<=.94;
  let d:TacticDecision;
  const t=(patch:Partial<LiveTactic>)=>({...patch});
  if(ownRed&&!(diff<0&&minute>=80))
    d={profile:"onKisi",patch:t({attitude:diff<0?"Dengeli":diff>0?"Savunma":"Dengeli",press:clamp(base.press-12),tempo:clamp(base.tempo-6),line:clamp(base.line-10),width:clamp(base.width-5)}),
      reason:"Kırmızı kart sonrası takım daha kompakt savunmaya geçti"};
  else if(diff<0&&minute>=85-(attackShift>0?0:2))
    d={profile:"sonDakika",patch:t({attitude:"Hücum",passing:"Direkt",tempo:clamp(base.tempo+20),press:clamp(base.press+18),line:clamp(base.line+12),width:clamp(base.width+10),timeWasting:0}),
      reason:"Son dakikalarda geride olduğumuz için en yüksek hücum riskine geçildi"};
  else if(diff>=3&&minute>=70)
    d={profile:"dinlen",patch:t({attitude:"Dengeli",passing:"Kısa",tempo:clamp(base.tempo-18),press:clamp(base.press-15),timeWasting:35}),
      reason:"Üç farklı üstünlükte tempo düşürüldü, oyuncular korunuyor"};
  else if(diff>=1&&minute>=75+attackShift)
    d={profile:"kontrol",patch:t({attitude:diff===1&&live.minute>=85?"Savunma":"Dengeli",passing:"Kısa",tempo:clamp(base.tempo-10),line:clamp(base.line-6),timeWasting:25}),
      reason:"Önde olduğumuz için kontrollü oyun ve topa sahip olma"};
  else if(diff<0&&minute>=60+attackShift)
    d={profile:"hucum",patch:t({attitude:"Hücum",tempo:clamp(base.tempo+12),press:clamp(base.press+10),line:clamp(base.line+8)}),
      reason:"Geride olduğumuz için hücum gücü artırıldı"};
  else if(diff===0&&minute>=70+attackShift&&(stronger||ch==="Hücumcu"))
    d={profile:"risk",patch:t({attitude:"Hücum",tempo:clamp(base.tempo+8),press:clamp(base.press+5)}),
      reason:"Beraberlikte rakipten güçlü olduğumuz için kazanmak adına risk alındı"};
  else if(diff===0&&minute>=75&&weaker&&ch!=="Hücumcu")
    d={profile:"puanKoru",patch:t({attitude:"Dengeli",line:clamp(base.line-5),press:clamp(base.press-5)}),
      reason:"Güçlü rakibe karşı beraberlik korunuyor"};
  else if(oppRed&&diff<=1)
    d={profile:"rakipEksik",patch:t({attitude:"Hücum",press:clamp(base.press+8),width:clamp(base.width+10)}),
      reason:"Rakip eksik kaldığı için alan genişletildi ve baskı artırıldı"};
  else if(rec.minutes>=10&&(rec.xg[opp]>=.55||rec.shots[opp]>=4)&&rec.xg[opp]>rec.xg[side]*2&&diff>=0)
    d={profile:"baskiAltinda",patch:t({line:clamp(base.line-10),press:clamp(base.press-5),attitude:diff>0?"Savunma":"Dengeli"}),
      reason:"Rakip yoğun baskı kurduğu için savunma dengesi güçlendirildi"};
  else if(rec.minutes>=10&&share>=.6&&rec.xg[side]<.2&&diff<=0&&minute>=25)
    d={profile:"kapaliRakip",patch:t({plan:"Kanat oyunu",width:clamp(base.width+15),tempo:clamp(base.tempo+5),passing:"Karma"}),
      reason:"Rakip kapandığı için oyun genişletildi ve hücum çeşitliliği artırıldı"};
  else if(minute<60&&diff>=1&&state.profile&&state.profile!=="baslangic")
    d={profile:"baslangic",patch:{},reason:"Belirlenen ana taktiğe dönüldü"};
  else return;
  if(d.profile===state.profile)return;
  d.advice=adviceFor[d.profile];
  // Kararların etkisini görmek için bekleme süresi (kırmızı kart ve son dakika hariç).
  const cooldown=d.profile==="onKisi"||d.profile==="sonDakika"?0:8;
  if(state.lastTactic!==undefined&&minute-state.lastTactic<cooldown)return;
  if(ownRed&&d.profile==="onKisi")d.formationNote=shapeNote(ctx);
  return d;
}

export const profileLabels:Record<string,string>={
  baslangic:"Başlangıç taktiği",onKisi:"10 kişi düzeni",sonDakika:"Son dakika hücumu",dinlen:"Tempo düşür, dinlen",kontrol:"Skoru koru",
  hucum:"Hücum gücünü artır",risk:"Kazanmak için risk",puanKoru:"Beraberliği koru",rakipEksik:"Eksik rakibe baskı",baskiAltinda:"Savunma dengesi",kapaliRakip:"Kapalı rakibi aç"
};
const adviceFor:Record<string,string>={
  onKisi:"Kırmızı kart sonrası daha kompakt savunmaya geç",
  sonDakika:"Son dakikalarda en yüksek hücum riskine geç",
  dinlen:"Tempoyu düşür, oyuncuları koru",
  kontrol:"Kontrollü oyna, topa sahip ol ve skoru koru",
  hucum:"Hücum gücünü artır",
  risk:"Kazanmak için risk al: hücum ağırlığını artır",
  puanKoru:"Güçlü rakibe karşı beraberliği koru",
  rakipEksik:"Eksik rakibe karşı alanı genişlet ve baskıyı artır",
  baskiAltinda:"Savunma çizgisini geri çekip dengeyi güçlendir",
  kapaliRakip:"Oyunu kanatlara yay, hücum çeşitliliğini artır",
  baslangic:"Belirlenen ana taktiğe dön"
};
export function applyTactic(state:CoachState,d:TacticDecision,minute:number):CoachState{
  return {...state,tactic:{...state.base,...d.patch},profile:d.profile,lastTactic:minute};
}

/** Yardımcı antrenör uyarıları. Aynı uyarı tekrar edilmez; ertelenen uyarı belirtilen dakikada döner. */
export function collectAlerts(ctx:TeamContext,subs:SubProposal[],tactic?:TacticDecision):Alert[]{
  const {live,state,settings:s}=ctx, minute=live.minute, side=ctx.side, opp=1-side, alerts:Alert[]=[];
  const add=(a:Omit<Alert,"minute">)=>alerts.push({...a,minute});
  // Değişiklik önerisi olan oyuncu için ayrıca bilgi uyarısı gösterilmez (aynı uyarı iki kez görünmesin).
  const proposed=new Set(subs.map(x=>x.out));
  for(const {id} of onPitch(ctx)){
    const p=player(ctx,id); if(!p||proposed.has(id))continue;
    const cond=condition(ctx,id), stats=live.players[id];
    if(stats?.injured)add({key:`sakat-${id}`,kind:"sakatlık",level:"kritik",text:`${p.name} sakatlandı; değişiklik gerekiyor.`});
    else if(cond<s.conditionLimit-12&&minute>=45)add({key:`risk-${id}`,kind:"sakatlıkRiski",level:"yüksek",text:`${p.name} için sakatlık riski yüksek (kondisyon %${Math.round(cond)}).`});
    else if(cond<s.conditionLimit&&p.position!=="KL")add({key:`kond-${id}`,kind:"kondisyon",level:"orta",text:`${p.name} yoruldu: kondisyon %${Math.round(cond)}.`});
    if((stats?.yellow??0)===1&&((stats?.fouls??0)>=2||p.position==="DF")&&minute>=50)
      add({key:`sari-${id}`,kind:"ikinciSarı",level:"yüksek",text:`${p.name} sarı kartlı; ikinci sarı kart riski var.`});
    const rating=liveRating(live,p,side);
    if(rating!==undefined&&rating<s.ratingLimit&&(live.minutes[id]??0)>=30)
      add({key:`perf-${id}`,kind:"performans",level:"orta",text:`${p.name} beklentinin altında (${rating.toFixed(1)}).`});
  }
  const rec=recent(live,10), rec15=recent(live,15);
  if(rec.minutes>=10&&rec.xg[opp]>=.5&&rec.xg[opp]>rec.xg[side]*2)
    add({key:`savunma-${Math.floor(minute/15)}`,kind:"savunma",level:"yüksek",text:`Savunmada zaaf: rakip son 10 dakikada ${rec.xg[opp].toFixed(2)} xG üretti.`});
  const share=rec.possession[side]/Math.max(1,rec.possession[0]+rec.possession[1]);
  if(rec.minutes>=10&&share<.38)
    add({key:`ortasaha-${Math.floor(minute/15)}`,kind:"ortaSaha",level:"orta",text:`Orta saha kontrolü kaybedildi: son 10 dakikada topa sahip olma %${Math.round(share*100)}.`});
  if(rec15.minutes>=15&&rec15.shots[side]===0&&scoreDiff(ctx)<=0&&minute>=30)
    add({key:`hucum-${Math.floor(minute/15)}`,kind:"hücum",level:"orta",text:"Hücumda üretkenlik düştü: son 15 dakikada şut yok."});
  const flank=(live.shotLog??[]).filter(x=>x.side===opp&&x.minute>minute-20);
  const left=flank.filter(x=>x.y<35).length, right=flank.filter(x=>x.y>65).length;
  if(flank.length>=4&&Math.max(left,right)>=flank.length*.6)
    add({key:`kanat-${left>right?"sol":"sag"}`,kind:"kanat",level:"orta",text:`Rakip ${(side===0)===(left>right)?"sol":"sağ"} kanadımızdan etkili; o bölgeye destek gerekebilir.`});
  if(live.opponentPlan&&live.minute>=20)
    add({key:`rakip-${live.opponentPlan}`,kind:"rakipTaktik",level:"orta",text:`Rakip taktiğini değiştirdi: ${live.opponentPlan}.`});
  const remaining=MAX_SUBS-state.used.length;
  if(remaining<=1&&minute<70&&state.used.length>0)
    add({key:`hak-${remaining}`,kind:"hak",level:"düşük",text:`Kalan değişiklik hakkı: ${remaining}. Son bölüm için saklamak iyi olabilir.`});
  for(const sub of subs)
    add({key:`sub-${sub.out}-${sub.in}`,kind:"değişiklik",level:sub.urgency>=90?"kritik":sub.urgency>=60?"yüksek":"orta",text:`Öneri: ${sub.advice??sub.reason}`,sub});
  if(tactic)
    add({key:`taktik-${tactic.profile}`,kind:tactic.profile==="kontrol"||tactic.profile==="puanKoru"?"skorKoruma":tactic.formationNote?"diziliş":"rakipTaktik",
      level:tactic.profile==="onKisi"||tactic.profile==="sonDakika"?"yüksek":"orta",text:`Taktik önerisi: ${tactic.advice??tactic.reason}.${tactic.formationNote?` (diziliş ${tactic.formationNote})`:""}`,tactic});
  return alerts;
}

/** Yinelenen, reddedilen ve ertelenen uyarıları ayıklar; görünen uyarıları önem sırasına koyar. */
export function filterAlerts(state:CoachState,alerts:Alert[],minute:number){
  const dismissed=new Set(state.dismissed??[]), snoozed=state.snoozed??{};
  return alerts.filter(a=>!dismissed.has(a.key)&&!(snoozed[a.key]!==undefined&&snoozed[a.key]>minute))
    .sort((a,b)=>LEVEL_ORDER[b.level]-LEVEL_ORDER[a.level]);
}

export interface StepResult {state:CoachState;applied:string[];alerts:Alert[];subsMade:SubProposal[];tacticMade?:TacticDecision}

/**
 * Bir dakikalık yardımcı antrenör adımı.
 * - Manuel: yalnızca bilgi uyarıları.
 * - Öneri: değişiklik ve taktik önerileri uyarı olarak sunulur, kullanıcı onaylar.
 * - Tam otomatik: izin verilen kararlar uygulanır ve gerekçesi anlatıma yazılır.
 * Kullanıcının elle yaptığı taktik değişikliği (manualUntil) otomatik taktikten önceliklidir.
 */
export function assistantStep(ctx:TeamContext):StepResult{
  let state=ctx.state;
  const {live,settings:s}=ctx, applied:string[]=[], subsMade:SubProposal[]=[];
  const red=redCardReshuffle(ctx);
  let subs=[...(red?[red]:[]),...planSubstitutions(ctx,red?[red]:[])];
  let tactic=state.manualUntil!==undefined&&state.manualUntil>live.minute?undefined:decideTactic(ctx);
  const auto=s.mode==="otomatik";
  if(auto&&s.allowSubs&&!s.confirmSubs){
    for(const sub of subs){
      const next=applySub(state,sub,live);
      if(next===state)continue;
      state=next;subsMade.push(sub);
      applied.push(`Yardımcı antrenör · ${sub.reason}`);
    }
    subs=[];
  }
  let tacticMade:TacticDecision|undefined;
  if(auto&&s.allowTactics&&tactic){
    state=applyTactic(state,tactic,live.minute);
    applied.push(`Yardımcı antrenör · Taktik: ${tactic.reason}.${tactic.formationNote?` Diziliş ${tactic.formationNote} düzenine geçti.`:""}`);
    tacticMade=tactic;tactic=undefined;
  }
  const show=s.mode==="manuel"?[]:subs;
  const all=s.notifications?collectAlerts({...ctx,state},show,s.mode==="manuel"?undefined:tactic):[];
  // Aynı uyarı sürekli tekrar edilmesin: görülen anahtar ve dakika kaydedilir.
  const seen={...(state.seen??{})};
  for(const a of all)seen[a.key]??=a.minute;
  state={...state,seen};
  return {state,applied,alerts:filterAlerts(state,all,live.minute),subsMade,tacticMade};
}

export function dismissAlert(state:CoachState,key:string):CoachState{return {...state,dismissed:[...(state.dismissed??[]),key]};}
export function snoozeAlert(state:CoachState,key:string,minute:number,delay=10):CoachState{return {...state,snoozed:{...(state.snoozed??{}),[key]:minute+delay}};}
/** Kullanıcı taktiğe elle müdahale ettiğinde otomatik taktik 15 dakika devre dışı kalır. */
export function markManual(state:CoachState,minute:number,lock=15):CoachState{return {...state,manualUntil:minute+lock};}
/** "Başlangıç taktiğine dön": başlangıç planı, profil ve elle müdahale kilidi sıfırlanır. */
export function resetToBase(state:CoachState,minute:number):CoachState{
  return {...state,tactic:{...state.base},profile:"baslangic",lastTactic:minute,manualUntil:undefined};
}

/** Maç kadrosu için kulübe: seçilmiş yedekler; yoksa mevki dağılımına uygun 9 kişi (1 KL, 3 DF, 3 OS, 2 FV). */
export function autoBench(squad:Player[],m:Management,lineup:number[]):number[]{
  if(m.bench?.length)return m.bench.filter(id=>!lineup.includes(id));
  const pool=squad.filter(p=>!lineup.includes(p.id)&&!unavailable(m,p.id)&&!p.retired)
    .sort((a,b)=>b.ability*(.7+.3*(m.fitness[b.id]??100)/100)-a.ability*(.7+.3*(m.fitness[a.id]??100)/100)||a.id-b.id);
  const bench:number[]=[];
  for(const [group,count] of [["KL",1],["DF",3],["OS",3],["FV",2]] as const)
    bench.push(...pool.filter(p=>p.position===group).slice(0,count).map(p=>p.id));
  for(const p of pool)if(bench.length<9&&!bench.includes(p.id)&&p.position!=="KL")bench.push(p.id);
  return bench.slice(0,9);
}

export function managementFor(c:Career){return management(c);}
