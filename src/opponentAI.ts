/**
 * Rakip teknik direktör yapay zekâsı.
 * Kullanıcının yardımcı antrenörüyle aynı karar çekirdeğini (assistant.ts) kullanır; farkı teknik direktör
 * karakteri ve kadro kalitesidir. Rakip yalnızca sahada gözlenebilen verileri (skor, topa sahip olma,
 * şutlar, fauller, kartlar) kullanır; kullanıcı takımının gizli taktik ayarlarını bilmez.
 */
import type {Career,Player} from "./engine";
import type {Live} from "./liveMatch";
import {applySub,applyTactic,decideTactic,defaultAssistant,planSubstitutions,recent,redCardReshuffle} from "./assistant";
import type {AssistantSettings,CoachCharacter,CoachState,LiveTactic,TacticDecision} from "./assistant";
import type {Plan} from "./matchTactics";

const characters:CoachCharacter[]=["Hücumcu","Savunmacı","Genç odaklı","Esnek","Dengeli"];
const hash=(n:number)=>{let h=Math.imul(n^0x5bd1e995,2654435761);h^=h>>>13;return h>>>0;};

/** Kulübün teknik direktör karakteri (teknik direktör değişince oyun planıyla birlikte değişir). */
export function coachCharacter(club:{id:number;coachPlan?:string;coachSince?:number}):CoachCharacter{
  if(club.coachPlan==="Gegenpress")return "Hücumcu";
  if(club.coachPlan==="Kontratak")return hash(club.id)%2?"Savunmacı":"Esnek";
  return characters[hash(club.id+(club.coachSince??0)*31)%characters.length];
}

export function aiFormation(character:CoachCharacter,strength:number){
  if(character==="Hücumcu")return strength>=1?"4-3-3":"4-2-3-1";
  if(character==="Savunmacı")return strength<.95?"4-5-1":"4-1-4-1";
  if(character==="Esnek")return strength>=1.05?"4-2-3-1":strength<.92?"5-3-2":"4-4-2";
  return "4-4-2";
}

/** Kadro kalitesine uygun başlangıç planı: güçlü takım oyunu kurar, zayıf takım derin savunup kontra arar. */
export function aiBaseTactic(club:{coachPlan?:string},character:CoachCharacter,strength:number):LiveTactic{
  const plan=(club.coachPlan??(strength>=1.1?"Tiki-taka":strength<=.9?"Kontratak":"Dengeli")) as Plan;
  const line=strength>=1.08?53:strength<=.9?46:50;
  return {tempo:character==="Hücumcu"?56:character==="Savunmacı"?46:50,press:character==="Hücumcu"?58:character==="Savunmacı"?44:50,
    attitude:"Dengeli",
    passing:plan==="Tiki-taka"?"Kısa":plan==="Uzun top"?"Direkt":"Karma",plan,line,width:plan==="Kanat oyunu"?65:50,timeWasting:0};
}

export function aiSettings(character:CoachCharacter):AssistantSettings{
  return {...defaultAssistant,mode:"otomatik",allowSubs:true,allowTactics:true,notifications:false,
    conditionLimit:character==="Hücumcu"?64:62,ratingLimit:5.8,startMinute:character==="Esnek"?55:58,
    youth:character==="Genç odaklı",restStars:character==="Genç odaklı"||character==="Dengeli"};
}

/** Kulübe: mevki dağılımına uygun 9 yedek. */
export function aiBench(players:Player[],lineup:number[]){
  const pool=players.filter(p=>!lineup.includes(p.id)&&!p.retired).sort((a,b)=>b.ability-a.ability||a.id-b.id);
  const bench:number[]=[];
  for(const [group,count] of [["KL",1],["DF",3],["OS",3],["FV",2]] as const)bench.push(...pool.filter(p=>p.position===group).slice(0,count).map(p=>p.id));
  for(const p of pool)if(bench.length<9&&!bench.includes(p.id)&&p.position!=="KL")bench.push(p.id);
  return bench;
}

/** Gözleme dayalı karşı önlem (yalnızca esnek ve dengeli teknik direktörler, 25–70. dakikalar arası). */
function counterMeasure(live:Live,side:0|1,state:CoachState,character:CoachCharacter):TacticDecision|undefined{
  if(character!=="Esnek"&&character!=="Dengeli")return;
  if(live.minute<25||live.minute>70)return;
  if(state.lastTactic!==undefined&&live.minute-state.lastTactic<12)return;
  const opp=1-side, rec=recent(live,20);
  const share=rec.possession[opp]/Math.max(1,rec.possession[0]+rec.possession[1]);
  if(share>=.6&&state.profile!=="karsiKontra")
    return {profile:"karsiKontra",patch:{plan:"Kontratak",line:Math.max(35,state.base.line-6),press:Math.max(30,state.base.press-6)},reason:"topa sahip olan rakibe karşı kontratak"};
  // Rakip yoğun pres yapıyorsa (çok faul, kısa sürede top kaybı) uzun topla presi aşmaya çalış.
  if(live.fouls[opp]>=live.minute/5.5&&state.profile!=="karsiPres")
    return {profile:"karsiPres",patch:{passing:"Direkt",plan:"Uzun top"},reason:"yoğun prese karşı uzun top"};
  return;
}

export interface AiStepInput {
  career:Career; live:Live; side:0|1; state:CoachState; players:Player[]; strength:number;
  character:CoachCharacter; club:{name:string};
}
export interface AiStepOutput {state:CoachState;messages:string[];tacticLabel?:string}

/** Rakip teknik direktörün bir dakikalık kararları. */
export function opponentStep(i:AiStepInput):AiStepOutput{
  const bench=(i.state.bench??[]).map(id=>i.players.find(p=>p.id===id)).filter((p):p is Player=>!!p);
  const ctx={career:i.career,live:i.live,side:i.side,state:i.state,squad:i.players,bench,settings:aiSettings(i.character),strength:i.strength,character:i.character};
  let state=i.state;
  const messages:string[]=[];
  const red=redCardReshuffle(ctx);
  const subs=[...(red?[red]:[]),...planSubstitutions(ctx,red?[red]:[])];
  const names=new Map(i.players.map(p=>[p.id,p.name]));
  for(const sub of subs){
    const next=applySub(state,sub,i.live);
    if(next===state)continue;
    state=next;
    messages.push(`Oyuncu değişikliği · ${names.get(sub.out)} → ${names.get(sub.in)}`);
  }
  const decision=decideTactic({...ctx,state})??counterMeasure(i.live,i.side,state,i.character);
  let tacticLabel:string|undefined;
  if(decision){
    state=applyTactic(state,decision,i.live.minute);
    tacticLabel=publicLabel(decision);
  }
  return {state,messages,tacticLabel};
}

/** Kullanıcıya görünen genel açıklama (rakibin iç gerekçesi değil, sahada görülen değişiklik). */
function publicLabel(d:TacticDecision){
  switch(d.profile){
    case "hucum":case "sonDakika":case "risk":case "rakipEksik":return "hücum ağırlıklı oyuna geçti";
    case "kontrol":case "puanKoru":case "baskiAltinda":return "geri çekilip skoru korumaya çalışıyor";
    case "dinlen":return "tempoyu düşürdü";
    case "onKisi":return "eksik kaldıktan sonra savunmasını sıkılaştırdı";
    case "kapaliRakip":return "oyunu kanatlara yaydı";
    case "karsiKontra":return "kontratağa yöneldi";
    case "karsiPres":return "uzun toplarla oynamaya başladı";
    default:return "başlangıç planına döndü";
  }
}
