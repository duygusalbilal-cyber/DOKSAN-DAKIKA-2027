/**
 * Oyuncu morali, takım konuşmaları, bireysel görüşmeler, talepler ve verilen sözler.
 * Moral; maç sonucu, oynama süresi, performans, sözleşme durumu, teknik direktör ilişkisi, transfer söylentileri,
 * takım arkadaşları (takım morali), taraftar tepkisi ve verilen sözlerden etkilenir. Etkiler sınırlıdır:
 * tek bir konuşma maç sonucunu aşırı derecede belirlemez.
 */
import type {Career,Player} from "./engine";
import {personalityOf} from "./personality";

export type SquadStatus="Yıldız"|"İlk 11"|"Rotasyon"|"Yedek"|"Genç";
export const expectedMinutes:Record<SquadStatus,number>={"Yıldız":80,"İlk 11":65,"Rotasyon":35,"Yedek":12,"Genç":15};
export interface Promise {id:number;player:number;kind:"forma"|"sözleşme"|"transfer";made:number;due:number;minutes?:number;status:"açık"|"tutuldu"|"bozuldu";text:string}
export interface Request {id:number;player:number;kind:"forma"|"görüşme"|"sözleşme";week:number;text:string}
export interface RelationsState {
  playerMorale?:Record<number,number>;
  relationship?:Record<number,number>;
  recentMinutes?:Record<number,number[]>;
  promises?:Promise[];
  requests?:Request[];
  requestCooldown?:Record<number,number>;
  talkWeek?:Record<number,number>;
}
const clamp=(v:number,lo=5,hi=100)=>Math.max(lo,Math.min(hi,v));

/** Kadrodaki statü: güç sırası ve yaş. */
/** Takımın en fazla üç doğal lideri (liderlik ≥15, en yüksekten). */
export function squadLeaders(squad:Player[]){return squad.map(p=>({p,l:personalityOf(p).leadership})).filter(x=>x.l>=15).sort((a,b)=>b.l-a.l||b.p.ability-a.p.ability).slice(0,3).map(x=>x.p);}

export function squadStatus(squad:Player[],p:Player):SquadStatus{
  const order=squad.filter(x=>!x.retired).sort((a,b)=>b.ability-a.ability).findIndex(x=>x.id===p.id);
  if(p.age>0&&p.age<=20&&order>=11)return "Genç";
  return order<3?"Yıldız":order<11?"İlk 11":order<16?"Rotasyon":"Yedek";
}

export interface WeekInput {
  career:Career; squad:Player[]; teamMorale:number; result:number; played:(id:number)=>number; rating:(id:number)=>number|undefined;
  week:number; season:number; captain?:number; fans:number; listed:number[]; contractUntil:(id:number)=>number|undefined; rumors:string[];
}
export interface WeekOutput {state:RelationsState;teamMorale:number;news:string[]}

/** Haftalık moral ve ilişki güncellemesi, söz takibi ve yeni talepler. */
export function relationsWeek(state:RelationsState,i:WeekInput):WeekOutput{
  const morale:Record<number,number>={}, recent:Record<number,number[]>={}, rel={...(state.relationship??{})};
  const news:string[]=[];
  let promises=(state.promises??[]).map(p=>({...p}));
  const captain=i.squad.find(p=>p.id===i.captain);
  const leaders=squadLeaders(i.squad).filter(p=>i.played(p.id)>0);
  // Kaptan ve liderler kötü sonuçlarda takım moralini korur, iyi sonuçlarda yükseltir.
  const leadership=((captain?personalityOf(captain).leadership:10)-10)/10+leaders.length*.15;
  let teamMorale=clamp(i.teamMorale+Math.sign(i.result)*4+(i.result<0?leadership*1.5:leadership*.5)+(i.fans-65)/40,5,100);
  for(const p of i.squad){
    const t=personalityOf(p), status=squadStatus(i.squad,p);
    const minutes=i.played(p.id);
    const log=[...(state.recentMinutes?.[p.id]??[]),minutes].slice(-4);recent[p.id]=log;
    const avg=log.reduce((a,b)=>a+b,0)/log.length;
    const current=state.playerMorale?.[p.id]??i.teamMorale;
    let delta=(teamMorale-current)*.15;
    // Sonuç: baskı altında zorlanan oyuncu kötü sonuçtan daha çok etkilenir.
    delta+=minutes>0?Math.sign(i.result)*(i.result<0?2+(10-t.pressure)/6:2.5):Math.sign(i.result)*.8;
    // Oynama süresi beklentisi (hırslı oyuncu süre alamayınca daha çok üzülür).
    const gap=(avg-expectedMinutes[status])/expectedMinutes[status];
    if(log.length>=2)delta+=Math.max(-4,Math.min(2,gap*3*(t.ambition/10)));
    // Performans.
    const r=i.rating(p.id);
    if(r!==undefined)delta+=(r-6.6)*1.2;
    // Sözleşme durumu: son sezonundaki hırslı oyuncu tedirgin olur.
    const until=i.contractUntil(p.id);
    if(until!==undefined&&until<=i.season+1&&t.ambition>=12&&t.loyalty<14)delta-=1.2;
    // Transfer listesi / söylentiler.
    if(i.listed.includes(p.id))delta-=t.loyalty>=14?3:1.5;
    if(i.rumors.some(x=>x.includes(p.name))&&t.ambition>=13)delta-=1;
    // Teknik direktör ilişkisi.
    delta+=(rel[p.id]??0)*.15;
    morale[p.id]=Math.round(clamp(current+Math.max(-12,Math.min(10,delta))));
  }
  // Verilen sözlerin takibi.
  promises=promises.map(pr=>{
    if(pr.status!=="açık")return pr;
    if(pr.kind==="forma"){
      const total=(recent[pr.player]??[]).slice(-Math.max(1,Math.min(4,i.week-pr.made))).reduce((a,b)=>a+b,0);
      if(total>=(pr.minutes??180)){
        morale[pr.player]=clamp((morale[pr.player]??60)+6);rel[pr.player]=Math.min(10,(rel[pr.player]??0)+3);
        news.push(`Söz tutuldu · ${name(i.squad,pr.player)} beklediği süreyi aldı.`);return {...pr,status:"tutuldu" as const};
      }
      if(i.week>=pr.due){
        morale[pr.player]=clamp((morale[pr.player]??60)-12);rel[pr.player]=Math.max(-10,(rel[pr.player]??0)-5);
        news.push(`Söz bozuldu · ${name(i.squad,pr.player)} verilen forma sözünün tutulmadığını düşünüyor.`);return {...pr,status:"bozuldu" as const};
      }
    }
    return pr;
  });
  // Yeni talepler: süre alamayan mutsuz oyuncular forma ister, çok mutsuzlar görüşme talep eder.
  const requests=[...(state.requests??[])].filter(r=>i.week-r.week<6&&i.squad.some(p=>p.id===r.player));
  const cooldown={...(state.requestCooldown??{})};
  for(const p of i.squad){
    if((cooldown[p.id]??-99)>i.week-6||requests.some(r=>r.player===p.id))continue;
    const log=recent[p.id], status=squadStatus(i.squad,p), m=morale[p.id];
    const avg=log.reduce((a,b)=>a+b,0)/log.length;
    if(m<45&&log.length>=3&&avg<expectedMinutes[status]*.5&&status!=="Yedek"){
      requests.push({id:i.week*1000+p.id%1000,player:p.id,kind:"forma",week:i.week,text:`${p.name} daha fazla forma şansı istiyor (son ${log.length} haftada ortalama ${Math.round(avg)} dk).`});
      cooldown[p.id]=i.week;
    }else if(m<32){
      requests.push({id:i.week*1000+p.id%1000+500,player:p.id,kind:"görüşme",week:i.week,text:`${p.name} mutsuz ve teknik direktörle görüşmek istiyor.`});
      cooldown[p.id]=i.week;
    }else if(i.contractUntil(p.id)===i.season&&personalityOf(p).ambition>=14&&m<60){
      requests.push({id:i.week*1000+p.id%1000+700,player:p.id,kind:"sözleşme",week:i.week,text:`${p.name} sözleşmesinin geleceğini konuşmak istiyor.`});
      cooldown[p.id]=i.week;
    }
  }
  return {state:{...state,playerMorale:morale,recentMinutes:recent,relationship:rel,promises,requests,requestCooldown:cooldown},teamMorale:Math.round(teamMorale),news};
}
const name=(squad:Player[],id:number)=>squad.find(p=>p.id===id)?.name??"Oyuncu";

export const individualTalks=[
  {id:"övgü",label:"Performansını öv"},{id:"uyarı",label:"Uyar"},{id:"forma",label:"Forma sözü ver"},{id:"gelişim",label:"Gelişim tavsiyesi ver"},{id:"sabır",label:"Sabırlı olmasını iste"}
] as const;
export type IndividualTalk=typeof individualTalks[number]["id"];

/** Bireysel görüşme: tepki kişiliğe, morale ve son performansa göre değişir. Haftada oyuncu başına bir görüşme. */
export function talkToPlayer(state:RelationsState,p:Player,kind:IndividualTalk,ctx:{week:number;rating?:number;teamMorale:number}):{state:RelationsState;text:string;delta:number;promise?:Promise}{
  if(state.talkWeek?.[p.id]===ctx.week)throw Error(`${p.name} ile bu hafta zaten görüşüldü.`);
  const t=personalityOf(p), morale=state.playerMorale?.[p.id]??ctx.teamMorale, r=ctx.rating??6.6;
  let delta=0,text="",promise:Promise|undefined,rel=0;
  switch(kind){
    case "övgü":delta=r>=7?6:r>=6.4?3:-1;rel=r>=6.4?1:0;text=r>=7?"Övgüden çok memnun kaldı.":r>=6.4?"Teşekkür etti.":"Övgüyü samimi bulmadı; son maçlarda iyi oynamadığını biliyor.";break;
    case "uyarı":delta=r<6.4?(t.professionalism>=12?4:t.confidence<=8?-5:1):-5;rel=r<6.4?0:-2;
      text=r>=6.4?"Haksız bir uyarı olduğunu düşünüyor.":t.professionalism>=12?"Uyarıyı kabul etti, daha çok çalışacağını söyledi.":t.confidence<=8?"Uyarı özgüvenini sarstı.":"Uyarıyı dinledi.";break;
    case "forma":delta=8;rel=2;promise={id:ctx.week*1000+p.id%1000,player:p.id,kind:"forma",made:ctx.week,due:ctx.week+4,minutes:180,status:"açık",
      text:`${p.name}'a önümüzdeki 4 haftada en az 180 dakika süre sözü verildi.`};text="Sözünü tutmanı bekliyor.";break;
    case "gelişim":delta=t.professionalism>=12||t.ambition>=13?4:t.professionalism<=7?-1:1;text=delta>1?"Tavsiyeleri dikkatle dinledi.":delta<0?"Tavsiyeye ilgisiz kaldı.":"Tavsiyeleri not etti.";break;
    case "sabır":delta=t.loyalty>=13||t.teamPlayer>=14?3:t.ambition>=15?-4:0;text=delta>0?"Takım için sabırlı olacağını söyledi.":delta<0?"Sabretmek istemiyor; daha fazla süre bekliyor.":"Durumu anlayışla karşıladı ama ikna olmadı.";break;
  }
  const next:RelationsState={...state,playerMorale:{...state.playerMorale,[p.id]:Math.round(clamp(morale+delta))},
    relationship:{...state.relationship,[p.id]:Math.max(-10,Math.min(10,(state.relationship?.[p.id]??0)+rel))},
    talkWeek:{...state.talkWeek,[p.id]:ctx.week},promises:promise?[...(state.promises??[]),promise]:state.promises,
    requests:(state.requests??[]).filter(r=>r.player!==p.id)};
  return {state:next,text:`${p.name}: ${text}`,delta,promise};
}

export const teamTalkOptions=[
  {id:"övgü",label:"Övgü",text:"Harika gidiyorsunuz, böyle devam!"},
  {id:"motive",label:"Motive et",text:"Bugün tarih yazabiliriz, inanın!"},
  {id:"sakin",label:"Sakinleştir",text:"Sakin olun, planımıza güvenin."},
  {id:"fazlası",label:"Daha fazlasını iste",text:"Bu yetmez, daha fazlasını istiyorum!"},
  {id:"uyar",label:"Uyar",text:"Dikkatli olun, rakip boşluğu bekliyor."},
  {id:"sert",label:"Sert eleştiri",text:"Bu performans kabul edilemez!"},
  {id:"baskı",label:"Baskıyı azalt",text:"Kimse bizden bir şey beklemiyor, keyfini çıkarın."},
  {id:"taraftar",label:"Taraftarlar için oyna",text:"Tribünler sizin için burada, onlar için oynayın!"},
  {id:"koru",label:"Skoru koru",text:"Elimizdekini koruyalım, konsantrasyonu bozmayın."},
  {id:"mücadele",label:"Mücadeleye devam et",text:"Bitmedi, son düdüğe kadar savaşın!"}
] as const;
export type TeamTalk=typeof teamTalkOptions[number]["id"];
export type TalkMoment="maç öncesi"|"devre arası"|"maç sonu";

/**
 * Takım konuşması: her oyuncunun tepkisi kişiliğine göre değişir. Takım etkisi oyuncu tepkilerinin ortalamasıdır
 * ve ±6 ile sınırlıdır (konuşma tek başına sonucu belirlemez). İtibar yüksekse sert konuşmalar daha iyi karşılanır.
 */
export function teamTalk(option:TeamTalk,moment:TalkMoment,ctx:{scoreDiff:number;opponentRatio:number;reputation:number;home:boolean},players:Player[]){
  const d=ctx.scoreDiff, underdog=ctx.opponentRatio<.95, favourite=ctx.opponentRatio>1.08;
  const base=(t:ReturnType<typeof personalityOf>):number=>{
    switch(option){
      case "övgü":return moment==="maç öncesi"?(favourite?1:2):d>0?6:d===0?2:-4;
      case "motive":return moment==="maç sonu"?(d<0?2:1):underdog?5:moment==="devre arası"&&d<0?4:3;
      case "sakin":return d<0||underdog?3+(10-t.pressure)/4:1;
      case "fazlası":return d===0?5:d<0?3:moment==="maç sonu"&&d>0?-2:-1;
      case "uyar":return favourite&&d>=0?4:d>0?2:0;
      case "sert":return (d<0?5:d===0?-1:-6)+(t.professionalism-10)/4+(ctx.reputation-50)/25-(t.confidence<8?3:0);
      case "baskı":return underdog||d<0?3+(10-t.pressure)/5:-1;
      case "taraftar":return ctx.home?3+(t.loyalty-10)/5:1;
      case "koru":return d>0&&moment==="devre arası"?4:d>0?1:-3;
      case "mücadele":return d<0?5+(t.determination-10)/4:d===0?2:0;
    }
  };
  const reactions=players.map(p=>{const v=Math.max(-8,Math.min(8,base(personalityOf(p))));return {id:p.id,delta:Math.round(v)};});
  const avg=reactions.reduce((s,r)=>s+r.delta,0)/Math.max(1,reactions.length);
  const team=Math.max(-6,Math.min(6,Math.round(avg)));
  const text=team>=4?"Oyuncular motive oldu.":team>=1?"Takım konuşmayı olumlu karşıladı.":team===0?"Konuşma pek etki yaratmadı.":"Oyuncuların bir kısmı konuşmadan rahatsız oldu.";
  const happy=reactions.filter(r=>r.delta>=3).length, upset=reactions.filter(r=>r.delta<=-2).length;
  return {team,reactions,text:`${text} (${happy} oyuncu olumlu, ${upset} oyuncu olumsuz tepki verdi)`};
}

/** Takım uyumu: yeni transferler düşürür, birlikte oynama süresi ve takım uyumu antrenmanı artırır. */
export function cohesionWeek(current:number,newSignings:number,trainingGain:number){
  return Math.max(0,Math.min(100,current-newSignings*4+trainingGain));
}
