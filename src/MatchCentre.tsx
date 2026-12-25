import {matchVenue} from "./stadium";
import {lazy,Suspense,useEffect,useMemo,useRef,useState} from 'react';
import type {CSSProperties} from "react";
import {advance,management,configure,matchLineup,unavailable,moraleLabel,rotateLineup,rotationNote} from './management';
import {startLive,tick,summary,matchOver,displayMinute,liveRating} from './liveMatch';
import type {Live} from './liveMatch';
import {MatchAudio} from "./matchAudio";
import {clubTheme} from "./stadiumTheme";
import {plans} from "./matchTactics";
import type {Plan,TacticalPlan} from "./matchTactics";
import {standings,squadStrength} from './engine';
import {teamTalk as runTeamTalk,teamTalkOptions} from './relations';
import type {TalkMoment,TeamTalk} from './relations';
import SubstitutionBoard from "./SubstitutionBoard";
import type {Change} from "./SubstitutionBoard";
import type {Career,Player} from './engine';
import {applySub,applyTactic,assistantSettings,profileLabels,assistantStep,autoBench,baseTactic,dismissAlert,markManual,resetToBase,snoozeAlert} from "./assistant";
import type {Alert,AssistantSettings,CoachState} from "./assistant";
import {careerFor,teamContext} from "./managedMatch";
import {AssistantAlerts,AssistantSettingsPanel} from "./AssistantPanel";
import MatchAnalysis from "./MatchAnalysis";
import type {TacticLogEntry} from "./matchReport";

// three.js yalnızca 3B özet açılınca yüklenir.
const Highlight3D=lazy(()=>import('./Highlight3D'));

interface PendingMatch {
 live:Live;
 parallel:Record<number,Live>;
 lineup:number[];
 tempo:number;
 press:number;
 attitude:string;
 passing:string;
 livePlan?:TacticalPlan;
 talk?:number;
 used?:number[];
 windowsUsed?:number;
 formation?:string;
 meta?:CoachMeta;
 settings?:AssistantSettings;
 half?:boolean;
 tacticLog?:TacticLogEntry[];
}
/** Yardımcı antrenörün maç içi hafızası (taktik/değişiklik zamanları, uyarı geçmişi, kulübe). */
type CoachMeta=Pick<CoachState,"profile"|"lastTactic"|"lastSub"|"manualUntil"|"bench"|"handledReds"|"seen"|"snoozed"|"dismissed">;

export function readPendingMatch(key:string):PendingMatch|null{
 try{
   const data=JSON.parse(localStorage.getItem(key)??"null") as PendingMatch|null;
   // Biten maçın sonucu ve yarıda kalan maç (dakika, skor, değişiklikler, taktik) kurtarılır.
   return data&&data.live&&Array.isArray(data.lineup)?data:null;
 }catch{return null;}
}

/* ---------- yardımcılar ---------- */
const hex=(color:string)=>{const m=/^#?([0-9a-f]{6})$/i.exec(color.trim());if(!m)return [128,128,128];const n=parseInt(m[1],16);return [n>>16&255,n>>8&255,n&255];};
const colorGap=(a:string,b:string)=>{const x=hex(a),y=hex(b);return Math.hypot(x[0]-y[0],x[1]-y[1],x[2]-y[2]);};
const surname=(name?:string)=>{const last=(name??"").split(" ").slice(-1)[0]??"";return last.length>11?last.slice(0,10)+"…":last;};

export const ratingTone=(value?:number)=>value===undefined?"":value>=7.5?"rate-great":value>=6.8?"rate-good":value>=6?"rate-ok":"rate-bad";

function feedClass(text:string){
 if(/Gol|golü/.test(text))return ["⚽","feed-goal"];
 if(/Kırmızı kart/.test(text))return ["🟥","feed-red"];
 if(/Sarı kart/.test(text))return ["🟨","feed-card"];
 if(/Oyuncu değişikliği/.test(text))return ["⇄","feed-sub"];
 if(/Sakatlık/.test(text))return ["✚","feed-injury"];
 if(/kurtardı/.test(text))return ["🧤","feed-key"];
 if(/taktiğini|Talimat|Devre arası|Uzatma|Seri penaltı/.test(text))return ["📋","feed-key"];
 if(/Şut|Kafa|Korner|Frikik/.test(text))return ["•","feed-chance"];
 return ["","feed-play"];
}

const shouts=[
 {id:"attack",label:"Hücuma kalk",hint:"Tempo ve risk artar",apply:{attitude:"Hücum",tempo:+15,press:+5}},
 {id:"press",label:"Önde bas",hint:"Rakibe alan verme",apply:{press:+22,tempo:+5}},
 {id:"keep",label:"Topu tut",hint:"Kısa pas, sakin oyun",apply:{passing:"Kısa",tempo:-15}},
 {id:"direct",label:"Direkt oyna",hint:"Uzun toplarla ilerle",apply:{passing:"Direkt",tempo:+8}},
 {id:"defend",label:"Geri çekil",hint:"Skoru koru",apply:{attitude:"Savunma",press:-15,tempo:-8}},
 {id:"waste",label:"Zaman geçir",hint:"Oyunu yavaşlat",apply:{waste:70,tempo:-12}}
] as const;


function reaction(value:number){
 return value>=6?"Oyuncular motive oldu, sahaya ateşli çıkıyorlar.":value>=2?"Takım konuşmayı olumlu karşıladı.":value>=0?"Konuşma pek etki yaratmadı.":"Oyuncular konuşmadan rahatsız oldu.";
}

export default function MatchCentre({c,commit,busy,onActive,recoveryKey,onOpenRecords}:{c:Career;commit:(c:Career)=>Promise<boolean>;busy:boolean;onActive:(active:boolean)=>void;recoveryKey:string;onOpenRecords:()=>void}){
 const [recovered]=useState(()=>readPendingMatch(recoveryKey));
 const [parallel,setParallel]=useState<Record<number,Live>>(recovered?.parallel??{});
 const [attitude,setAttitude]=useState(recovered?.attitude??management(c).attitude??"Dengeli");
 const [passing,setPassing]=useState(recovered?.passing??management(c).passing??"Karma");
 const [live,setLive]=useState<Live|null>(recovered?.live??null),[paused,setPaused]=useState(!!recovered&&!matchOver(recovered.live)),[error,setError]=useState(''),[half,setHalf]=useState(recovered?.half??(!!recovered&&recovered.live.minute>(recovered.live.halfEnd??45))),[speed,setSpeed]=useState(350),[tempo,setTempo]=useState(recovered?.tempo??management(c).tempo),[press,setPress]=useState(recovered?.press??management(c).press),[lineup,setLineup]=useState(recovered?.lineup??management(c).lineup),[used,setUsed]=useState<number[]>(recovered?.used??[]),[out,setOut]=useState(0),[incoming,setIncoming]=useState(0);
 const [talk,setTalk]=useState<number>(recovered?.talk??0);
 const [talkDone,setTalkDone]=useState<string>();
 const [preTalk,setPreTalk]=useState<string>();
 const [postTalk,setPostTalk]=useState<{text:string;team:number;reactions:{id:number;delta:number}[]}>();
 const [shout,setShout]=useState<string>();
 const [feedFilter,setFeedFilter]=useState<"all"|"key">("all");
 const [board,setBoard]=useState(false);
 const [resumeAfterBoard,setResumeAfterBoard]=useState(false);
 const [formation,setFormation]=useState(recovered?.formation??management(c).formation);
 const [windowsUsed,setWindowsUsed]=useState(recovered?.windowsUsed??0);
 const [settings,setSettings]=useState<AssistantSettings>(()=>recovered?.settings??assistantSettings(management(c)));
 const [meta,setMeta]=useState<CoachMeta>(recovered?.meta??{});
 const [alerts,setAlerts]=useState<Alert[]>([]);
 const lastAssistMinute=useRef(-1);
 /** Maç içi taktik değişiklikleri (maç sonu raporunda etkileri ölçülür). */
 const [tacticLog,setTacticLog]=useState<TacticLogEntry[]>(recovered?.tacticLog??[]);
 const logTactic=(label:string,minute=live?.minute??0)=>setTacticLog(list=>list.length&&list[list.length-1].minute===minute&&list[list.length-1].label===label?list:[...list,{minute,label}]);
 /** İzleme seçeneği: yalnızca oynatma hızını belirler; maç motoru her modda aynı dakika dakika simülasyondur. */
 const [view,setView]=useState<"tam"|"genis"|"onemli"|"goller"|"hizli">(()=>{try{return (localStorage.getItem("dd27-view") as "tam")??"tam";}catch{return "tam";}});
 const prevStats=useRef<{shots:number;events:number}>({shots:0,events:0});
 const [autoPause,setAutoPause]=useState(()=>{try{return localStorage.getItem("dd27-auto-pause")!=="off";}catch{return true;}});
 const seenEvents=useRef(0);
 const squad=c.players.filter(p=>p.clubId===c.clubId);
 const mg=management(c);
 const [rotationMsg,setRotationMsg]=useState('');
 const match=c.fixtures[c.week]?.find(m=>m.home===c.clubId||m.away===c.clubId);
 const own:0|1=match?.away===c.clubId?1:0;
 const parallelFixtures=useMemo(()=>match?
   c.fixtures[c.week].filter(other=>other!==match&&other.competition===match.competition):[],[c.fixtures,c.week,match]);
 const venue=match?matchVenue(c,match,match.home===c.clubId?mg.fans:undefined,match.home===c.clubId?mg.stadiumUpgrade:undefined):undefined;
 const name=(id:number)=>c.clubs.find(x=>x.id===id)?.name??'';
 const byId=useMemo(()=>new Map(c.players.map(p=>[p.id,p])),[c.players]);
 const screen=useRef<HTMLElement>(null);
 const audio=useRef<MatchAudio|null>(null);
 const [livePlan,setLivePlan]=useState<TacticalPlan>(()=>recovered?.livePlan??(()=>{
   const {plan,width,line,timeWasting,marking,duties}=mg;
   return {plan,width,line,timeWasting,marking,duties};
 })());
 const [volume,setVolume]=useState(()=>{try{return Number(localStorage.getItem("dd27-match-volume")??55);}catch{return 55;}});
 const [muted,setMuted]=useState(true);
 const [full,setFull]=useState(false);
 const [aside,setAside]=useState<"stats"|"players"|"momentum"|"tactics"|"assistant"|"analysis"|"scores"|"table">("stats");
 const [replay,setReplay]=useState<number>();
 const [show3d,setShow3d]=useState<number>();
 const frame=replay===undefined?live?.pitch:live?.highlights?.[replay]?.frame;
 // İkinci yarıda takımlar saha değiştirir (motor koordinatları aynı kalır, görünüm aynalanır).
 const shownMinute=replay===undefined?live?.minute??0:live?.highlights?.[replay]?.minute??0;
 const flip=!!live&&shownMinute>(live.halfEnd??45)&&!(live.extraTime&&shownMinute>(live.endMinute??120)-15);
 const fx=(x:number)=>flip?100-x:x;
 const final=!!live&&matchOver(live);
 const atHalf=!!live&&live.minute===(live.halfEnd??45)&&!half;

 useEffect(()=>{
   const changed=()=>setFull(document.fullscreenElement===screen.current);
   document.addEventListener("fullscreenchange",changed);
   return ()=>{document.removeEventListener("fullscreenchange",changed);audio.current?.dispose();};
 },[]);
 useEffect(()=>{
   audio.current?.pause(paused||muted||!live,volume);
   if(live&&match&&!muted&&!paused){
     const clubs=[match.home,match.away].map(id=>c.clubs.find(x=>x.id===id));
     const derby=clubs.every(club=>!!club?.city)&&clubs[0]?.city===clubs[1]?.city;
     audio.current?.frame(live,(matchVenue(c,match,mg.fans).attendance)/(clubs[0]?.stadiumCapacity??15000),derby);
   }
 },[live,match,paused,muted,volume,c,mg.fans]);
 async function toggleSound(){
   if(!muted){setMuted(true);return;}
   try{audio.current??=new MatchAudio();await audio.current.start(volume);setMuted(false);if(live?.minute===0)audio.current.whistle();}
   catch{setError("Ses çıkışı başlatılamadı.");}
 }
 const pending=useRef<Career|null>(null);
 useEffect(()=>{if(!live||!match||paused||matchOver(live)||(live.minute===(live.halfEnd??45)&&!half))return;const t=setTimeout(()=>{
   const matchCareer=configure(c,{...livePlan,lineup,formation,attitude,passing,morale:Math.max(0,Math.min(100,mg.morale+talk))});
   setLive(s=>{
     if(!s)return s;
     const n=tick(s,matchCareer,match,tempo,press);
     const swing=((n.xg[0]-s.xg[0])-(n.xg[1]-s.xg[1]))*5+((n.shots[0]-s.shots[0])-(n.shots[1]-s.shots[1]))*.35+(n.side===0?.18:-.18);
     return {...n,momentum:[...(s.momentum??[]),Math.max(-1,Math.min(1,swing))]};
   });
   setParallel(current=>Object.fromEntries(parallelFixtures.map(other=>
     [other.home,tick(current[other.home]??startLive(),matchCareer,other,50,50)])));
 },viewDelay(live));return ()=>clearTimeout(t)},[live,match,c,paused,tempo,press,speed,lineup,half,attitude,passing,livePlan,parallelFixtures,talk,mg.morale,formation]);
 /** Önceki dakikada önemli bir an olduysa yavaş, sessiz dakikalarda hızlı oynatır. */
 function viewDelay(current:Live){
   const shots=current.shots[0]+current.shots[1], events=current.timeline.length;
   const fresh=current.timeline.filter(e=>e.minute===current.minute);
   const shot=shots>prevStats.current.shots, big=(current.shotLog??[]).some(x=>x.minute===current.minute&&(x.xg>=.3||x.outcome==="goal"));
   prevStats.current={shots,events};
   const goal=fresh.some(e=>e.kind==="goal"||e.kind==="penalty");
   const key=goal||big||fresh.some(e=>e.kind==="red"||e.kind==="var"||e.kind==="injury");
   if(view==="hizli")return 15;
   if(view==="goller")return goal?Math.max(speed,1200):15;
   if(view==="onemli")return key?Math.max(speed,900):25;
   if(view==="genis")return key||shot||fresh.length?speed:Math.max(40,speed/4);
   return speed;
 }
 /** Anında sonuç: aynı motor ve aynı yardımcı antrenör kararlarıyla maç bir seferde sonuna kadar oynatılır. */
 function instantResult(){
   if(!live||!match||matchOver(live))return;
   let s=live, st=coachState(), par={...parallel};
   const morale=Math.max(0,Math.min(100,mg.morale+talk));
   let guard=0;
   while(!matchOver(s)&&guard++<200){
     const cc=configure(careerFor(c,st),{morale});
     s=tick(s,cc,match,st.tactic.tempo,st.tactic.press);
     par=Object.fromEntries(parallelFixtures.map(other=>[other.home,tick(par[other.home]??startLive(),cc,other,50,50)]));
     if(!matchOver(s)){
       const step=assistantStep(teamContext(c,s,match,st,settings));
       st=step.state;
       if(step.tacticMade){const label=`Yardımcı antrenör: ${profileLabels[step.tacticMade.profile]??step.tacticMade.profile}`,minute=s.minute;setTacticLog(list=>[...list,{minute,label}]);}
       if(step.applied.length)s={...s,events:[...step.applied.slice().reverse().map(line=>`${s.minute}′ ${line}`),...s.events]};
     }
   }
   lastAssistMinute.current=s.minute;
   setParallel(par);setHalf(true);setPaused(false);setBoard(false);setAlerts([]);
   adopt(st);setLive(s);
 }
 // Kendi oyuncumuz sakatlanır veya kırmızı kart görürse maç duraklar ve değişiklik tahtası açılır.
 useEffect(()=>{
   if(!live){seenEvents.current=0;return;}
   const fresh=live.timeline.slice(seenEvents.current);
   seenEvents.current=live.timeline.length;
   if(!autoPause||matchOver(live))return;
   const hit=fresh.find(e=>e.side===own&&e.kind==="injury");
   if(hit){
     setPaused(true);setResumeAfterBoard(true);setBoard(true);
     setError(`${c.players.find(p=>p.id===hit.player)?.name??"Oyuncun"} sakatlandı. Değişiklik yapmak için maç durduruldu.`);
   }
 },[live,autoPause,own,c.players]);
 // Kurtarma kopyası: maç sırasında 5 dakikada bir, devre arasında, değişikliklerden sonra ve maç sonunda yazılır.
 useEffect(()=>{
   if(!live)return;
   const over=matchOver(live);
   if(!over&&live.minute%5!==0&&live.minute!==(live.halfEnd??45)&&!paused)return;
   try{localStorage.setItem(recoveryKey,JSON.stringify({live,parallel,lineup,tempo,press,attitude,passing,livePlan,talk,used,windowsUsed,formation,meta,settings,half,tacticLog}));}
   catch{if(over)setError("Sonuç bu ekranda tutuluyor. Tarayıcı kurtarma kopyasını yazamadı.");}
 },[live,parallel,lineup,tempo,press,attitude,passing,recoveryKey,livePlan,talk,used,windowsUsed,formation,meta,settings,half,paused,tacticLog]);

 /* ---------- yardımcı antrenör ---------- */
 const coachState=():CoachState=>({lineup,formation,used,windowsUsed,base:baseTactic(mg),...meta,
   tactic:{tempo,press,attitude,passing,plan:livePlan.plan??"Dengeli",line:livePlan.line??50,width:livePlan.width??50,timeWasting:livePlan.timeWasting??0}});
 function adopt(next:CoachState,lines:string[]=[]){
   const {lineup:l,formation:f,used:u,windowsUsed:w,tactic:t,base:_base,...rest}=next;
   if(l.some((id,i)=>lineup[i]!==id))setLineup(l);
   if(f!==formation)setFormation(f);
   if(u.length!==used.length)setUsed(u);
   if(w!==windowsUsed)setWindowsUsed(w);
   if(t.tempo!==tempo)setTempo(t.tempo);
   if(t.press!==press)setPress(t.press);
   if(t.attitude!==attitude)setAttitude(t.attitude);
   if(t.passing!==passing)setPassing(t.passing);
   if(t.plan!==(livePlan.plan??"Dengeli")||t.line!==(livePlan.line??50)||t.width!==(livePlan.width??50)||t.timeWasting!==(livePlan.timeWasting??0))
     setLivePlan(plan=>({...plan,plan:t.plan,line:t.line,width:t.width,timeWasting:t.timeWasting}));
   setMeta(rest);
   if(lines.length)setLive(s=>s?{...s,events:[...lines.slice().reverse().map(line=>`${s.minute}′ ${line}`),...s.events]}:s);
 }
 useEffect(()=>{
   if(!live||!match||matchOver(live)||live.minute===lastAssistMinute.current||live.minute===0)return;
   lastAssistMinute.current=live.minute;
   const step=assistantStep(teamContext(c,live,match,coachState(),settings));
   adopt(step.state,step.applied);
   if(step.tacticMade)logTactic(`Yardımcı antrenör: ${profileLabels[step.tacticMade.profile]??step.tacticMade.profile}`,live.minute);
   setAlerts(step.alerts);
 // eslint-disable-next-line react-hooks/exhaustive-deps
 },[live?.minute]);
 function applyAlert(a:Alert){
   if(!live)return;
   let next=coachState();
   const lines:string[]=[];
   if(a.sub){
     const after=applySub(next,a.sub,live);
     if(after===next){setError("Bu değişiklik artık yapılamıyor (hak veya pencere kalmadı).");}
     else{next=after;lines.push(`Oyuncu değişikliği · ${a.sub.reason}`);}
   }
   if(a.tactic){next=applyTactic(next,a.tactic,live.minute);logTactic(`Öneri uygulandı: ${profileLabels[a.tactic.profile]??a.tactic.profile}`);lines.push(`Talimat · ${a.tactic.reason}.${a.tactic.formationNote?` Diziliş ${a.tactic.formationNote} düzenine geçti.`:""}`);}
   adopt(dismissAlert(next,a.key),lines);
   setAlerts(list=>list.filter(x=>x.key!==a.key&&!(a.sub&&x.sub&&(x.sub.out===a.sub.out||x.sub.in===a.sub.in))));
 }
 function rejectAlert(a:Alert){setMeta(m=>({...m,dismissed:[...(m.dismissed??[]),a.key]}));setAlerts(list=>list.filter(x=>x.key!==a.key));}
 function laterAlert(a:Alert){
   if(!live)return;
   const next=snoozeAlert(coachState(),a.key,live.minute);
   setMeta(m=>({...m,snoozed:next.snoozed}));setAlerts(list=>list.filter(x=>x.key!==a.key));
 }
 /** Kullanıcının elle yaptığı taktik değişikliği otomatik taktikten önceliklidir. */
 function manual(label="Elle taktik değişikliği"){if(live){setMeta(m=>({...m,manualUntil:markManual(coachState(),live.minute).manualUntil}));logTactic(label);}}
 function changeSettings(next:AssistantSettings){
   setSettings(next);
   if(!live)void commit(configure(c,{assistant:next}));
 }
 async function save(){
   try{
     // Kullanıcının seçtiği ilk 11 ve başlangıç taktiği korunur; maç içi değişiklikler ve otomatik kararlar kalıcı ayara yazılmaz.
     // Maç sonu konuşmasının oyuncu morallerine etkisi (kişiliğe göre, sınırlı).
     const pm={...mg.playerMorale};
     for(const r of postTalk?.reactions??[])pm[r.id]=Math.max(5,Math.min(100,(pm[r.id]??mg.morale)+r.delta));
     const prepared=configure(c,{assistant:settings,...(postTalk?{playerMorale:pm,morale:Math.max(0,Math.min(100,mg.morale+postTalk.team))}:{})});
     if(!pending.current){
       const completed=Object.fromEntries(parallelFixtures.map(other=>{
         let result=parallel[other.home]??startLive();
         while(!matchOver(result))result=tick(result,prepared,other,50,50);
         return [other.home,{score:result.score,report:summary(result)}];
       }));
       pending.current=advance(prepared,Math.random,live?.score,live?.minutes,live?summary(live,true):undefined,completed);
     }
     if(await commit(pending.current)){
       if(document.fullscreenElement===screen.current)await document.exitFullscreen().catch(()=>{});
       pending.current=null;try{localStorage.removeItem(recoveryKey);}catch{}setLive(null);onActive(false);}
     else setError("Sonuç saklanıyor. Kaydı yeniden deneyin.");
   }catch(e){setError(String(e))}
 }
 function note(text:string){setLive(s=>s?{...s,events:[`${s.minute}′ ${text}`,...s.events]}:s);}
 function giveShout(id:string){
   const chosen=shouts.find(s=>s.id===id);
   if(!chosen||!live||final)return;
   const base=mg;
   const a=chosen.apply as {attitude?:string;passing?:string;tempo?:number;press?:number;waste?:number};
   setTempo(Math.max(0,Math.min(100,base.tempo+(a.tempo??0))));
   setPress(Math.max(0,Math.min(100,base.press+(a.press??0))));
   setAttitude(a.attitude??base.attitude??"Dengeli");
   setPassing(a.passing??base.passing??"Karma");
   setLivePlan(plan=>({...plan,timeWasting:a.waste??base.timeWasting??0}));
   setShout(id);manual(`Talimat: ${chosen.label}`);
   note(`Talimat · Teknik direktör kenardan bağırdı: “${chosen.label}”.`);
 }
 /** "Başlangıç taktiğine dön": başlangıç planı geri gelir; otomatik taktik ve elle müdahale kilidi sıfırlanır. */
 function resetShout(){
   if(!live)return;
   const base=resetToBase(coachState(),live.minute);
   adopt(base);setShout(undefined);logTactic("Başlangıç taktiğine dönüş");
   note("Talimat · Takım başlangıç taktiğine döndü.");
 }
 function openBoard(){
   if(!live||matchOver(live))return;
   setResumeAfterBoard(!paused);setPaused(true);setBoard(true);setError("");
 }
 function closeBoard(){
   setBoard(false);
   if(resumeAfterBoard&&!(live&&live.minute===(live.halfEnd??45)&&!half))setPaused(false);
 }
 function confirmBoard(next:number[],changes:Change[],shape:string){
   if(!live)return;
   const freeWindow=live.minute===0||(live.minute===(live.halfEnd??45)&&!half);
   const names=new Map(squad.map(p=>[p.id,p.name]));
   const lines=changes.map(change=>`Oyuncu değişikliği · ${names.get(change.out)} → ${names.get(change.in)}`);
   if(shape!==formation){lines.push(`Talimat · Diziliş ${formation} yerine ${shape} oldu.`);logTactic(`Diziliş: ${shape}`);}
   if(!changes.length&&next.some((id,i)=>lineup[i]!==id))lines.push("Talimat · Oyuncuların görev yerleri değişti.");
   setLineup(next);setFormation(shape);
   if(changes.length){setUsed([...used,...changes.map(change=>change.out)]);if(!freeWindow)setWindowsUsed(w=>w+1);setMeta(m=>({...m,lastSub:live.minute}));}
   setLive(s=>s?{...s,events:[...lines.slice().reverse().map(line=>`${s.minute}′ ${line}`),...s.events]}:s);
   setError("");
   closeBoard();
 }
 /** Takım konuşması: oyuncuların tepkisi kişiliklerine göre değişir; takım etkisi ±6 ile sınırlıdır. */
 function talkTo(option:TeamTalk,moment:TalkMoment){
   if(!match)return;
   const diff=live?live.score[own]-live.score[own===0?1:0]:0;
   const opponent=own===0?match.away:match.home;
   const onPitch=squad.filter(p=>lineup.includes(p.id)&&!live?.players[p.id]?.red);
   const r=runTeamTalk(option,moment,{scoreDiff:diff,opponentRatio:squadStrength(c,c.clubId)/Math.max(1,squadStrength(c,opponent)),reputation:mg.reputation??30,home:own===0},onPitch);
   const label=teamTalkOptions.find(t=>t.id===option)!;
   const text=`${label.label}: “${label.text}” ${r.text}`;
   if(moment==="maç sonu"){setPostTalk({text,team:r.team,reactions:r.reactions});return;}
   setTalk(t=>moment==="maç öncesi"?r.team*1.5:t+r.team*1.5);
   if(moment==="maç öncesi")setPreTalk(text);else{setTalkDone(text);note(`Devre arası konuşması · ${text}`);}
 }


 /* ---------- türetilmiş görünüm verileri ---------- */
 const kits=useMemo(()=>{
   if(!match)return [];
   const home=c.clubs.find(x=>x.id===match.home),away=c.clubs.find(x=>x.id===match.away);
   const h=clubTheme(home?.name??"",home?.color??"#70bbef",home?.color2),a=clubTheme(away?.name??"",away?.color??"#ffd765",away?.color2);
   const clash=colorGap(h["--club-accent"],a["--club-accent"])<150||colorGap(h["--club-shade"],a["--club-accent"])<90;
   return [{primary:h["--club-accent"],secondary:h["--club-shade"]},
     clash?{primary:"#f4f6fb",secondary:a["--club-accent"]}:{primary:a["--club-accent"],secondary:a["--club-shade"]}];
 },[c.clubs,match]);
 const labelAbove=useMemo(()=>{
   const above=new Set<number>();
   const list=frame?.players??[];
   for(const p of list)for(const q of list){
     if(p.id===q.id||above.has(q.id))continue;
     if(Math.abs(p.point[0]-q.point[0])<9&&Math.abs(p.point[1]-q.point[1])<7&&(p.point[0]>q.point[0]||(p.point[0]===q.point[0]&&p.id>q.id)))above.add(p.id);
   }
   return above;
 },[frame]);
 const scorers=(side:0|1)=>live?.timeline.filter(e=>(e.kind==="goal"||e.kind==="penalty")&&e.side===side)
   .map(e=>`${surname(byId.get(e.player)?.name)} ${e.minute}′${e.kind==="penalty"?" (P)":""}`)??[];
 const reds=(side:0|1)=>live?.timeline.filter(e=>e.kind==="red"&&e.side===side).length??0;
 const sideOf=(p:Player)=>p.clubId===match?.home?0:1;
 const matchPlayers=useMemo(()=>match?c.players.filter(p=>p.clubId===match.home||p.clubId===match.away):[],[c.players,match]);
 const teamRows=(side:0|1)=>{
   if(!live||!match)return [];
   const club=side===0?match.home:match.away;
   const onPitch=new Set(live.pitch?.players.filter(x=>x.side===side).map(x=>x.id)??[]);
   return Object.keys(live.minutes).map(Number).map(id=>byId.get(id)).filter((p):p is Player=>!!p&&p.clubId===club)
     .map(p=>({p,rating:liveRating(live,p,side),on:onPitch.has(p.id),stats:live.players[p.id]}))
     .sort((a,b)=>Number(b.on)-Number(a.on)||(b.rating??0)-(a.rating??0));
 };
 const best=useMemo(()=>{
   if(!live||!match)return undefined;
   let top:{p:Player;r:number}|undefined;
   for(const id of Object.keys(live.minutes).map(Number)){
     const p=byId.get(id);if(!p)continue;
     const r=liveRating(live,p,sideOf(p));
     if(r!==undefined&&(!top||r>top.r))top={p,r};
   }
   return top;
 },[live,byId,match]);
 const feed=(live?.events??[]).map(text=>({text,meta:feedClass(text)}))
   .filter(item=>feedFilter==="all"||item.meta[1]!=="feed-play"&&item.meta[1]!=="feed-chance").slice(0,40);

 const statRows:[string,[number,number],(v:number)=>string][]=live?[
   ["Topa sahip olma",[live.possession[0],live.possession[1]],v=>`${Math.round(v/Math.max(1,live.possession[0]+live.possession[1])*100)}%`],
   ["Şut",live.shots,String],["İsabetli şut",live.target,String],["Beklenen gol (xG)",live.xg,v=>v.toFixed(2)],
   ["Pas",live.passes,String],["Faul",live.fouls,String],
   ["Sarı kart",[0,1].map(s=>live.timeline.filter(e=>e.kind==="yellow"&&e.side===s).length) as [number,number],String],
   ["Korner",[0,1].map(s=>live.timeline.filter(e=>e.kind==="corner"&&e.side===s).length) as [number,number],String]
 ]:[];

 const teamBadge=(side:0|1)=>{
   if(!match)return null;
   const id=side===0?match.home:match.away;
   return <span className="broadcast-team">
     <span className="match-crest" title="Temsili arma" aria-label="Temsili arma" style={clubTheme(name(id),c.clubs.find(x=>x.id===id)?.color??"#65bcff",c.clubs.find(x=>x.id===id)?.color2)}/>
     <small>{side===0?"EV SAHİBİ":"DEPLASMAN"}</small>{name(id)}{reds(side)>0&&<i className="red-count" title="Kırmızı kart">{"▮".repeat(reds(side))}</i>}
     <span className="scorers">{scorers(side).join(" · ")}</span>
   </span>;
 };
 const momentum=live?.momentum??[];
 const buckets=Array.from({length:Math.ceil(Math.max(momentum.length,1)/3)},(_,i)=>{
   const part=momentum.slice(i*3,i*3+3);return part.reduce((s,v)=>s+v,0)/Math.max(1,part.length);
 });

 return <section ref={screen} className={`panel match-broadcast ${live?"ultra-live":""}`}><h1>Canlı maç merkezi</h1>{venue&&<div className="stadium-strip">
   <b>{venue.name}</b><span>{venue.knownCapacity?venue.knownCapacity.toLocaleString("tr-TR")+" kapasite":"Kapasite bilinmiyor"}</span>
   <span>{venue.attendance.toLocaleString("tr-TR")} seyirci · Simülasyon</span>
   {match&&<span className="strip-form">Moral {moraleLabel(mg.morale)}{talk?` · Devre arası etkisi ${talk>0?"+":""}${talk}`:""}</span>}
 </div>}{!live&&match&&<details className="assistant-prematch"><summary>Yardımcı antrenör · {settings.mode==="manuel"?"Manuel":settings.mode==="oneri"?"Öneri modu":"Tam otomatik"}</summary>
   <AssistantSettingsPanel value={settings} onChange={changeSettings} disabled={busy}/></details>}
 {!live&&match&&<details className="team-talk-pre"><summary>Maç öncesi takım konuşması{preTalk?" · yapıldı":""}</summary>
   {preTalk?<p>{preTalk}</p>:<div className="talk-options">{teamTalkOptions.filter(t=>!["koru","mücadele"].includes(t.id)).map(t=><button key={t.id} disabled={busy} onClick={()=>talkTo(t.id,"maç öncesi")}><b>{t.label}</b><small>{t.text}</small></button>)}</div>}
 </details>}
 {!live?<button disabled={busy||c.week>=c.fixtures.length} onClick={()=>{try{if(mg.unemployed)throw Error("Önce bir iş teklifini kabul edin.");if(match)matchLineup(c,rotateLineup(c).lineup);}catch(e){setError(String(e));return;}setError('');if(match){audio.current?.reset();setLive(startLive(Math.floor(Math.random()*4294967296)));setParallel({});setPaused(false);setHalf(false);setUsed([]);setOut(0);setIncoming(0);setTalk(t=>preTalk?t:0);setTalkDone(undefined);setPostTalk(undefined);setShout(undefined);setWindowsUsed(0);setBoard(false);setFormation(mg.formation);const rot=rotateLineup(c);setLineup(rot.lineup);setRotationMsg(rotationNote(rot.changes));
   setMeta({bench:autoBench(squad,mg,rot.lineup),profile:"baslangic"});setAlerts([]);setTacticLog([]);lastAssistMinute.current=0;
   setTempo(mg.tempo);setPress(mg.press);setAttitude(mg.attitude??"Dengeli");setPassing(mg.passing??"Karma");onActive(true)}else void save()}}>{match?'Maçı başlat':'Bay haftayı geç'}</button>:match&&<><div className="live-score" aria-label="Canlı skor">
    <div className="broadcast-clock"><span className="live-indicator"/><b>{displayMinute(live)}′</b>{atHalf&&<em className="half-badge">DEVRE ARASI</em>}{final&&<em className="half-badge">MAÇ SONU</em>}</div>
    <div className="broadcast-board">
      {teamBadge(0)}
      <strong aria-label={`${live.score[0]} - ${live.score[1]}`}>{live.score.join(" : ")}</strong>
      {teamBadge(1)}
    </div>
  </div><div className="ultra-columns">
   {board&&<SubstitutionBoard squad={squad} lineup={lineup} formation={formation} used={used} maxSubs={5} benchIds={meta.bench}
     windowsLeft={3-windowsUsed} freeWindow={live.minute===0||atHalf} live={live} mg={mg} own={own}
     kit={kits[own]??{primary:"#ffd765",secondary:"#13284b"}} onConfirm={confirmBoard} onClose={closeBoard}/>}
   <aside className="ultra-feed"><div className="feed-head"><h2>Canlı anlatım</h2>
     <div className="ultra-tabs"><button aria-pressed={feedFilter==="all"} onClick={()=>setFeedFilter("all")}>Tümü</button><button aria-pressed={feedFilter==="key"} onClick={()=>setFeedFilter("key")}>Önemli</button></div></div>
     {!final&&<AssistantAlerts alerts={alerts} onApply={applyAlert} onDismiss={rejectAlert} onSnooze={laterAlert}/>}
     {live.pitch?.action&&<p className="phase-label">{live.pitch.action}</p>}
     <ol className="feed-list">{feed.map((item,i)=><li key={`${i}-${item.text}`} className={item.meta[1]}><span className="feed-icon" aria-hidden="true">{item.meta[0]}</span>{item.text}</li>)}</ol>
   </aside>
   <div className="ultra-field"><svg className="broadcast-pitch" viewBox="0 0 600 360" aria-label="Canlı maç sahası" style={{"--frame-ms":`${Math.min(speed,1500)*.8}ms`} as CSSProperties}>
    <defs>{kits.map((kit,side)=><linearGradient key={side} id={`broadcast-kit-${side}`} x1="0%" x2="100%">
        <stop offset="0%" stopColor={kit.primary}/><stop offset="62%" stopColor={kit.primary}/>
        <stop offset="62%" stopColor={kit.secondary}/><stop offset="100%" stopColor={kit.secondary}/>
      </linearGradient>)}
      <radialGradient id="ball-glow"><stop offset="0%" stopColor="#fff" stopOpacity=".55"/><stop offset="100%" stopColor="#fff" stopOpacity="0"/></radialGradient>
    </defs>
    <g fill="none" stroke="#e0f5e5" strokeWidth="2" opacity=".92"><rect x="15" y="15" width="570" height="330"/><path d="M300 15V345 M15 100H100V260H15 M585 100H500V260H585 M15 145H42V215H15 M585 145H558V215H585 M15 155H5V205H15 M585 155H595V205H585 M100 140A48 48 0 0 1 100 220 M500 140A48 48 0 0 0 500 220 M15 25A10 10 0 0 0 25 15 M575 15A10 10 0 0 0 585 25 M15 335A10 10 0 0 1 25 345 M585 335A10 10 0 0 0 575 345"/><circle cx="300" cy="180" r="48"/></g>
    <g fill="#e0f5e5"><circle cx="300" cy="180" r="2.5"/><circle cx="72" cy="180" r="2.5"/><circle cx="528" cy="180" r="2.5"/></g>
    {frame?.from&&frame.to&&<path d={`M${fx(frame.from[0])*6} ${frame.from[1]*3.6} L${fx(frame.to[0])*6} ${frame.to[1]*3.6}`} stroke="#fffb" strokeWidth="2" strokeDasharray="3 5" className="pass-line"/>}
    {frame?.players.map(p=>{
      const player=byId.get(p.id);
      const leader=live.pitch?.actor===p.id&&live.pitch?.action==="Gol";
      const carrier=frame.carrier===p.id;
      const up=labelAbove.has(p.id);
      return <g key={p.id} data-pitch-player={p.id} className={`pitch-player ${leader?"celebrating":""} ${carrier?"carrier":""} ${p.side===own?"own":""}`} onClick={p.side===own&&!final?openBoard:undefined} style={{transform:`translate(${fx(p.point[0])*6}px,${p.point[1]*3.6}px)`}}>
        {carrier&&<circle r="15" className="carrier-ring"/>}
        <path d="M-6 -8 L-14 -3 -10 4 -6 2 -6 11 6 11 6 2 10 4 14 -3 6 -8 Z" fill={`url(#broadcast-kit-${p.side})`} stroke="#091416"/>
        <title>{player?.name}</title>
        {player?.shirtNumber!==undefined&&<text className="pitch-number" y="6" textAnchor="middle">{player.shirtNumber}</text>}
        <text className="pitch-name" y={up?-13:21} textAnchor={fx(p.point[0])<12?"start":fx(p.point[0])>88?"end":"middle"}>{surname(player?.name)}</text>
      </g>;
    })}
    <circle className="pitch-ball-glow" r="10" fill="url(#ball-glow)" style={{transform:`translate(${fx((frame?.ball??live.ball)[0])*6}px,${(frame?.ball??live.ball)[1]*3.6}px)`}}/>
    <circle className="pitch-ball" cx={0} cy={0} style={{transform:`translate(${fx((frame?.ball??live.ball)[0])*6}px,${(frame?.ball??live.ball)[1]*3.6}px)`}} r="4" fill="white" stroke="#111"/>
   </svg>
   <p className="attack-direction" aria-label="Hücum yönü">{flip?<>◀ {name(match.home)} · {name(match.away)} ▶</>:<>{name(match.away)} ◀ · ▶ {name(match.home)}</>}<small>{flip?"İkinci yarı: takımlar saha değiştirdi":"İlk yarı"}</small></p>
   {atHalf&&!final&&<div className="talk-overlay" role="dialog" aria-label="Devre arası konuşması">
     <h2>Devre arası · {live.score.join(" - ")}</h2>
     {talkDone?<p>{talkDone}</p>:<>
       <p>Soyunma odasında oyunculara ne söyleyeceksin?</p>
       <div className="talk-options">{teamTalkOptions.map(t=><button key={t.id} onClick={()=>talkTo(t.id,"devre arası")}><b>{t.label}</b><small>{t.text}</small></button>)}</div>
     </>}
     <p className="muted">Hazır olduğunda aşağıdan “İkinci yarıyı başlat”a bas.</p>
   </div>}
   </div>
   <aside className="ultra-data">
    <div className="ultra-tabs" aria-label="Maç verileri">
      {([["stats","İstatistik"],["players","Oyuncular"],["momentum","Momentum"],["tactics","Talimat"],["assistant","Yardımcı"],["analysis","Analiz"],["scores","Skorlar"],["table","Puan"]] as const).map(([key,label])=>
        <button key={key} aria-pressed={aside===key} onClick={()=>setAside(key)}>{label}</button>)}
    </div>
    {aside==="stats"&&<>
      <div className="stat-bars">{statRows.map(([label,values,format])=>{const total=values[0]+values[1];const share=total?values[0]/total*100:50;
        return <div key={label} className="stat-bar"><div className="stat-bar-head"><b>{format(values[0])}</b><span>{label}</span><b>{format(values[1])}</b></div>
          <div className="stat-bar-track"><span className="home" style={{width:`${share}%`,background:kits[0]?.primary}}/><span className="away" style={{width:`${100-share}%`,background:kits[1]?.primary}}/></div></div>;})}</div>
      {best&&<p className="motm">Maçın yıldızı adayı · <b>{best.p.name}</b> <span className={ratingTone(best.r)}>{best.r.toFixed(1)}</span></p>}
    </>}
    {aside==="players"&&<div className="live-players">{([0,1] as const).map(side=><div key={side}>
      <h3>{name(side===0?match.home:match.away)}</h3>
      <table><tbody>{teamRows(side).map(({p,rating,on,stats})=><tr key={p.id} className={on?"":"subbed"}>
        <td><span className={`pos pos-${p.position==="?"?"X":p.position}`}>{p.position}</span></td>
        <td>{surname(p.name)}{stats?.goals?" "+"⚽".repeat(stats.goals):""}{stats?.assists?" 🅰":""}{stats?.yellow?" 🟨":""}{stats?.red?" 🟥":""}{stats?.injured?" ✚":""}{!on&&!stats?.red?" ↓":""}</td>
        <td className={ratingTone(rating)}>{rating?.toFixed(1)??"—"}</td></tr>)}</tbody></table>
    </div>)}</div>}
    {aside==="momentum"&&<div className="momentum">
      <svg viewBox={`0 0 ${Math.max(30,buckets.length)*6} 80`} preserveAspectRatio="none" role="img" aria-label="Maç momentumu">
        <line x1="0" x2={Math.max(30,buckets.length)*6} y1="40" y2="40" stroke="currentColor" opacity=".35"/>
        {buckets.map((v,i)=><rect key={i} x={i*6+.5} width="5" y={v>=0?40-v*38:40} height={Math.max(1,Math.abs(v)*38)} fill={v>=0?kits[0]?.primary:kits[1]?.primary} opacity=".9"/>)}
        {live.timeline.filter(e=>e.kind==="goal"||e.kind==="penalty").map((e,i)=><text key={i} x={Math.min(e.minute,momentum.length)/3*6} y={e.side===0?9:78} fontSize="8" textAnchor="middle">⚽</text>)}
      </svg>
      <p className="muted">Üstte {name(match.home)}, altta {name(match.away)} baskısı (3 dakikalık dilimler).</p>
    </div>}
    {aside==="tactics"&&<div className="shouts">
      <p className="muted">Kenardan talimat ver. Etkisi hemen başlar.</p>
      <div className="shout-grid">{shouts.map(s=><button key={s.id} disabled={final} aria-pressed={shout===s.id} onClick={()=>giveShout(s.id)}><b>{s.label}</b><small>{s.hint}</small></button>)}</div>
      <button className="ghost" disabled={final} onClick={resetShout}>Başlangıç taktiğine dön</button>
      <label>Oyun anlayışı<select disabled={final} value={attitude} onChange={e=>{setAttitude(e.target.value);manual();}}>
        {["Dengeli","Hücum","Savunma"].map(value=><option key={value}>{value}</option>)}</select></label>
      <label>Pas tercihi<select disabled={final} value={passing} onChange={e=>{setPassing(e.target.value);manual();}}>
        {["Karma","Kısa","Direkt"].map(value=><option key={value}>{value}</option>)}</select></label>
      <label>Gelişmiş plan<select value={livePlan.plan??"Dengeli"} disabled={final}
        onChange={e=>{setLivePlan({...livePlan,plan:e.target.value as Plan});manual();}}>{plans.map(p=><option key={p}>{p}</option>)}</select></label>
      <label>Tempo {tempo}<input type="range" min="0" max="100" disabled={final} value={tempo} onChange={e=>{setTempo(+e.target.value);manual();}}/></label>
      <label>Pres {press}<input type="range" min="0" max="100" disabled={final} value={press} onChange={e=>{setPress(+e.target.value);manual();}}/></label>
    </div>}
    {aside==="assistant"&&<div className="assistant-aside">
      <p className="muted">Durum: {profileLabels[meta.profile??"baslangic"]??"Başlangıç taktiği"}
        {meta.manualUntil!==undefined&&meta.manualUntil>live.minute?` · elle müdahale nedeniyle otomatik taktik ${meta.manualUntil}′ dakikaya kadar beklemede`:""}
        {` · Değişiklik ${used.length}/5, pencere ${windowsUsed}/3`}</p>
      <AssistantSettingsPanel value={settings} onChange={changeSettings} disabled={final}/>
    </div>}
    {aside==="analysis"&&<MatchAnalysis live={live} own={own} players={matchPlayers} squad={squad} sideOf={id=>{const p=byId.get(id);return p?sideOf(p):undefined;}}
      names={[name(match.home),name(match.away)]} kits={kits} tacticLog={tacticLog}/>}
    {aside==="scores"&&<div>
      {parallelFixtures.length?parallelFixtures.map(other=><div className="match" key={other.home}><span>{name(other.home)}</span><b>{(parallel[other.home]?.score??[0,0]).join(" - ")}</b><span>{name(other.away)}</span></div>):<p className="muted">Bu hafta başka maç yok.</p>}
    </div>}
    {aside==="table"&&<ol>{standings({...c,fixtures:c.fixtures.map((round,index)=>index!==c.week?round:round.map(other=>{
      const score=other===match?live.score:parallel[other.home]?.score??[0,0];
      return {...other,hg:score[0],ag:score[1]};
    }))}).map(row=><li key={row.id} className={row.id===c.clubId?"own-row":""}>{row.name} · {row.pts} P</li>)}</ol>}
   </aside>
 </div><div className="ultra-controls"><div className="ultra-subs"><button className="sub-open" disabled={final} onClick={openBoard}>⇄ Oyuncu değişikliği ({used.length}/5)</button>
   <label className="auto-pause"><input type="checkbox" checked={autoPause} onChange={e=>{setAutoPause(e.target.checked);try{localStorage.setItem("dd27-auto-pause",e.target.checked?"on":"off");}catch{}}}/> Sakatlıkta duraklat</label></div>{atHalf&&<button className="primary-action" onClick={()=>{setHalf(true);setPaused(false);}}>İkinci yarıyı başlat</button>}
   {!!live.highlights?.length&&<button type="button" className="hl3d-open" onClick={()=>{if(!final)setPaused(true);setShow3d(0);}}>▶ 3B özeti izle ({live.highlights.length})</button>}
   {show3d!==undefined&&!!live.highlights?.length&&<Suspense fallback={<div className="hl3d"><p className="hl3d-err">3B özet yükleniyor…</p></div>}><Highlight3D clips={live.highlights} start={show3d}
     kits={kits.map(k=>({primary:k?.primary??"#ddd",secondary:k?.secondary??"#222"}))} nameOf={id=>surname(byId.get(id)?.name)} numberOf={id=>byId.get(id)?.shirtNumber}
     teams={[name(match.home),name(match.away)]} display={minute=>displayMinute({...live,minute})} onClose={()=>setShow3d(undefined)}/></Suspense>}
   {!!live.highlights?.length&&(paused||final)&&<label>Önemli an tekrarı<select value={replay??""} onChange={e=>setReplay(e.target.value===""?undefined:+e.target.value)}>
     <option value="">Canlı görünüm</option>{live.highlights.map((item,index)=><option key={index} value={index}>{item.minute}′ {item.frame.action}</option>)}
   </select></label>}
   {live.shootout&&<p>Seri penaltılar {live.shootout.join(" - ")}</p>}
   <label>İzleme <select value={view} onChange={e=>{const v=e.target.value as typeof view;setView(v);try{localStorage.setItem("dd27-view",v);}catch{}}}>
     <option value="tam">Tam maç</option><option value="genis">Geniş özet</option><option value="onemli">Önemli anlar</option>
     <option value="goller">Sadece goller</option><option value="hizli">Hızlı simülasyon</option></select></label>
   {!final&&<button type="button" disabled={busy} onClick={instantResult} title="Kalan dakikalar aynı motorla bir seferde oynanır">Anında sonuç</button>}
   <label>Maç hızı <select value={speed} onChange={e=>setSpeed(+e.target.value)}><option value={60000}>Gerçek zamanlı</option><option value={30000}>2×</option><option value={15000}>4×</option>
    <option value={7500}>8×</option><option value={3750}>16×</option><option value={1200}>Ayrıntılı</option><option value={350}>Yayın özeti</option><option value={100}>Hızlı özet</option></select></label><p className="ultra-actions">
     <button onClick={()=>{if(full)void document.exitFullscreen();else void screen.current?.requestFullscreen().catch(()=>setError("Tam ekran açılamadı."));}}>{full?"Tam ekrandan çık":"Tam ekran"}</button>
     <button aria-pressed={!muted} onClick={()=>void toggleSound()}>{muted?"Sesi aç":"Sesi kapat"}</button>
     <label>Ses seviyesi <input type="range" min="0" max="100" value={volume} onChange={e=>{const next=+e.target.value;setVolume(next);try{localStorage.setItem("dd27-match-volume",String(next));}catch{}}}/></label>
     <button disabled={final} onClick={()=>{setReplay(undefined);setPaused(p=>!p);}}>{paused?'Devam':'Duraklat'}</button> {!final&&<button disabled={busy} onClick={()=>{if(confirm("Oynanan dakikalar bırakılıp maç başa alınsın mı?")){if(document.fullscreenElement===screen.current)void document.exitFullscreen().catch(()=>{});setLive(null);setParallel({});try{localStorage.removeItem(recoveryKey);}catch{}onActive(false);}}}>Maçı bırak</button>} <button className={final?"primary-action":""} disabled={busy||!final} onClick={save}>Sonucu kaydet</button></p></div>
   {final&&<details className="team-talk-post" open={!postTalk}><summary>Maç sonu takım konuşması{postTalk?" · yapıldı":""}</summary>
     {postTalk?<p>{postTalk.text}</p>:<div className="talk-options">{teamTalkOptions.map(t=><button key={t.id} disabled={busy} onClick={()=>talkTo(t.id,"maç sonu")}><b>{t.label}</b><small>{t.text}</small></button>)}</div>}
     <p className="muted">Maç sonu konuşması oyuncuların moralini sonuç kaydedilirken etkiler.</p></details>}
   {final&&<details className="final-report" open><summary>Yardımcı antrenörün maç raporu</summary>
     <MatchAnalysis live={live} own={own} players={matchPlayers} squad={squad} sideOf={id=>{const p=byId.get(id);return p?sideOf(p):undefined;}}
       names={[name(match.home),name(match.away)]} kits={kits} tacticLog={tacticLog}/></details>}
   {final&&<p className="final-summary">Maç sonu: {name(match.home)} {live.score[0]} - {live.score[1]} {name(match.away)}{best?` · Maçın oyuncusu ${best.p.name} (${best.r.toFixed(1)})`:""}</p>}</>}{rotationMsg&&<p className="rotation-note">{rotationMsg}</p>}<p role="alert">{error}</p>
   {error&&final&&readPendingMatch(recoveryKey)&&<button disabled={busy} onClick={onOpenRecords}>Sonucu sakla ve kariyer kayıtlarına dön</button>}
 </section>
}
