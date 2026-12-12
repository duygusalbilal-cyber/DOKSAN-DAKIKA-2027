import {matchVenue} from "./stadium";
import {useEffect,useMemo,useRef,useState} from 'react';
import {advance,management,configure,matchLineup,unavailable} from './management';
import {startLive,tick,summary,performance,matchOver,displayMinute} from './liveMatch';
import type {Live} from './liveMatch';
import {MatchAudio} from "./matchAudio";
import {clubTheme} from "./stadiumTheme";
import {plans} from "./matchTactics";
import type {Plan,TacticalPlan} from "./matchTactics";
import {standings} from './engine';
import type {Career} from './engine';
interface PendingMatch {
 live:Live;
 parallel:Record<number,Live>;
 lineup:number[];
 tempo:number;
 press:number;
 attitude:string;
 passing:string;
 livePlan?:TacticalPlan;
}

export function readPendingMatch(key:string):PendingMatch|null{
 try{
   const data=JSON.parse(localStorage.getItem(key)??"null") as PendingMatch|null;
   return data&&matchOver(data.live)&&Array.isArray(data.lineup)?data:null;
 }catch{return null;}
}

export default function MatchCentre({c,commit,busy,onActive,recoveryKey,onOpenRecords}:{c:Career;commit:(c:Career)=>Promise<boolean>;busy:boolean;onActive:(active:boolean)=>void;recoveryKey:string;onOpenRecords:()=>void}){
 const [recovered]=useState(()=>readPendingMatch(recoveryKey));
 const [parallel,setParallel]=useState<Record<number,Live>>(recovered?.parallel??{});
 const [attitude,setAttitude]=useState(recovered?.attitude??management(c).attitude??"Dengeli");
 const [passing,setPassing]=useState(recovered?.passing??management(c).passing??"Karma");
 const [live,setLive]=useState<Live|null>(recovered?.live??null),[paused,setPaused]=useState(false),[error,setError]=useState(''),[half,setHalf]=useState(false),[speed,setSpeed]=useState(350),[tempo,setTempo]=useState(recovered?.tempo??management(c).tempo),[press,setPress]=useState(recovered?.press??management(c).press),[lineup,setLineup]=useState(recovered?.lineup??management(c).lineup),[used,setUsed]=useState<number[]>([]),[out,setOut]=useState(0),[incoming,setIncoming]=useState(0);
 const squad=c.players.filter(p=>p.clubId===c.clubId);
 const match=c.fixtures[c.week]?.find(m=>m.home===c.clubId||m.away===c.clubId);
 const parallelFixtures=useMemo(()=>match?
   c.fixtures[c.week].filter(other=>other!==match&&other.competition===match.competition):[],[c.fixtures,c.week,match]);
 const venue=match?matchVenue(c,match,match.home===c.clubId?management(c).fans:undefined,match.home===c.clubId?management(c).stadiumUpgrade:undefined):undefined;
 const name=(id:number)=>c.clubs.find(x=>x.id===id)?.name??'';
 const screen=useRef<HTMLElement>(null);
 const audio=useRef<MatchAudio|null>(null);
 const [livePlan,setLivePlan]=useState<TacticalPlan>(()=>recovered?.livePlan??(()=>{
   const {plan,width,line,timeWasting,marking,duties}=management(c);
   return {plan,width,line,timeWasting,marking,duties};
 })());
 const [volume,setVolume]=useState(()=>{try{return Number(localStorage.getItem("dd27-match-volume")??55);}catch{return 55;}});
 const [muted,setMuted]=useState(true);
 const [full,setFull]=useState(false);
 const [aside,setAside]=useState<"stats"|"scores"|"table">("stats");
 const [replay,setReplay]=useState<number>();
 const frame=replay===undefined?live?.pitch:live?.highlights?.[replay]?.frame;
 const final=!!live&&matchOver(live);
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
     audio.current?.frame(live,(matchVenue(c,match,management(c).fans).attendance)/(clubs[0]?.stadiumCapacity??15000),derby);
   }
 },[live,match,paused,muted,volume,c]);
 async function toggleSound(){
   if(!muted){setMuted(true);return;}
   try{audio.current??=new MatchAudio();await audio.current.start(volume);setMuted(false);if(live?.minute===0)audio.current.whistle();}
   catch{setError("Ses çıkışı başlatılamadı.");}
 }
 const pending=useRef<Career|null>(null);
 useEffect(()=>{if(!live||!match||paused||matchOver(live)||(live.minute===(live.halfEnd??45)&&!half))return;const t=setTimeout(()=>{
   const matchCareer=configure(c,{...livePlan,lineup,attitude,passing});
   setLive(s=>s?tick(s,matchCareer,match,tempo,press):s);
   setParallel(current=>Object.fromEntries(parallelFixtures.map(other=>
     [other.home,tick(current[other.home]??startLive(),matchCareer,other,50,50)])));
 },speed);return ()=>clearTimeout(t)},[live,match,c,paused,tempo,press,speed,lineup,half,attitude,passing,livePlan,parallelFixtures]);
 useEffect(()=>{
   if(!live||!matchOver(live))return;
   try{localStorage.setItem(recoveryKey,JSON.stringify({live,parallel,lineup,tempo,press,attitude,passing,livePlan}));}
   catch{setError("Sonuç bu ekranda tutuluyor. Tarayıcı kurtarma kopyasını yazamadı.");}
 },[live,parallel,lineup,tempo,press,attitude,passing,recoveryKey,livePlan]);
 async function save(){
   try{
     const prepared=configure(c,{...livePlan,tempo,press,lineup,attitude,passing});
     if(!pending.current){
       const completed=Object.fromEntries(parallelFixtures.map(other=>{
         let result=parallel[other.home]??startLive();
         while(!matchOver(result))result=tick(result,prepared,other,50,50);
         return [other.home,{score:result.score,report:summary(result)}];
       }));
       pending.current=advance(prepared,Math.random,live?.score,live?.minutes,live?summary(live):undefined,completed);
     }
     if(await commit(pending.current)){
       if(document.fullscreenElement===screen.current)await document.exitFullscreen().catch(()=>{});
       pending.current=null;try{localStorage.removeItem(recoveryKey);}catch{}setLive(null);onActive(false);}
     else setError("Sonuç saklanıyor. Kaydı yeniden deneyin.");
   }catch(e){setError(String(e))}
 }
 return <section ref={screen} className={`panel match-broadcast ${live?"ultra-live":""}`}><h1>Canlı maç merkezi</h1>{venue&&<div className="stadium-strip">
   <b>{venue.name}</b><span>{venue.knownCapacity?venue.knownCapacity.toLocaleString("tr-TR")+" kapasite":"Kapasite bilinmiyor"}</span>
   <span>{venue.attendance.toLocaleString("tr-TR")} seyirci · Simülasyon</span>
 </div>}{!live?<button disabled={busy||c.week>=c.fixtures.length} onClick={()=>{try{if(management(c).unemployed)throw Error("Önce bir iş teklifini kabul edin.");if(match)matchLineup(c);}catch(e){setError(String(e));return;}setError('');if(match){audio.current?.reset();setLive(startLive(Math.floor(Math.random()*4294967296)));setParallel({});setPaused(false);setHalf(false);setUsed([]);setOut(0);setIncoming(0);onActive(true)}else void save()}}>{match?'Maçı başlat':'Bay haftayı geç'}</button>:match&&<><div className="live-score" aria-label="Canlı skor">
    <div className="broadcast-clock"><span className="live-indicator"/><b>{displayMinute(live)}′</b></div>
    <div className="broadcast-board">
      <span className="broadcast-team"><span className="match-crest" title="Temsili arma" aria-label="Temsili arma" style={clubTheme(name(match.home),c.clubs.find(x=>x.id===match.home)?.color??"#65bcff")}/><small>EV SAHİBİ</small>{name(match.home)}</span>
      <strong aria-label={`${live.score[0]} - ${live.score[1]}`}>{live.score.join(" : ")}</strong>
      <span className="broadcast-team"><span className="match-crest" title="Temsili arma" aria-label="Temsili arma" style={clubTheme(name(match.away),c.clubs.find(x=>x.id===match.away)?.color??"#ffd765")}/><small>DEPLASMAN</small>{name(match.away)}</span>
    </div>
  </div><div className="ultra-columns">
   <aside className="ultra-feed"><h2>Canlı anlatım</h2>
     {live.pitch?.action&&<p className="phase-label">{live.pitch.action}</p>}
     <ol>{live.events.slice(0,32).map((event,i)=><li key={`${i}-${event}`}>{event}</li>)}</ol>
   </aside>
   <div className="ultra-field"><svg className="broadcast-pitch" viewBox="0 0 600 360" aria-label="Canlı maç sahası" style={{"--frame-ms":`${speed*.8}ms`} as import("react").CSSProperties}>
    <defs>{([match.home,match.away] as const).map((id,side)=>{
      const club=c.clubs.find(item=>item.id===id);
      const theme=clubTheme(club?.name??"",club?.color??"#70bbef");
      const home=c.clubs.find(item=>item.id===match.home);
      const homeTheme=clubTheme(home?.name??"",home?.color??"#70bbef");
      const primary=side===1&&theme["--club-accent"]===homeTheme["--club-accent"]?"#f0f4ff":theme["--club-accent"];
      return <linearGradient key={id} id={`broadcast-kit-${side}`} x1="0%" x2="100%">
        <stop offset="0%" stopColor={primary}/><stop offset="51%" stopColor={primary}/>
        <stop offset="51%" stopColor={theme["--club-shade"]}/><stop offset="100%" stopColor={theme["--club-shade"]}/>
      </linearGradient>;
    })}</defs>
    <g fill="none" stroke="#e0f5e5" strokeWidth="2"><rect x="15" y="15" width="570" height="330"/><path d="M300 15V345 M15 100H100V260H15 M585 100H500V260H585 M15 145H42V215H15 M585 145H558V215H585 M15 155H5V205H15 M585 155H595V205H585"/><circle cx="300" cy="180" r="48"/></g>
    {frame?.from&&frame.to&&<path d={`M${frame.from[0]*6} ${frame.from[1]*3.6} L${frame.to[0]*6} ${frame.to[1]*3.6}`} stroke="#fff9" strokeWidth="2" strokeDasharray="3 5"/>}
    {frame?.players.map(p=>{
      const player=c.players.find(x=>x.id===p.id);
      const leader=live.pitch?.actor===p.id&&live.pitch?.action==="Gol";
      return <g key={p.id} data-pitch-player={p.id} className={`pitch-player ${leader?"celebrating":""}`} style={{transform:`translate(${p.point[0]*6}px,${p.point[1]*3.6}px)`}}>
        <path d="M-6 -8 L-14 -3 -10 4 -6 2 -6 11 6 11 6 2 10 4 14 -3 6 -8 Z" fill={`url(#broadcast-kit-${p.side})`} stroke="#091416"/>
        <title>{player?.name}</title>
        {player?.shirtNumber!==undefined&&<text className="pitch-number" y="6" textAnchor="middle">{player.shirtNumber}</text>}
        <text className="pitch-name" y="21" textAnchor={p.point[0]<12?"start":p.point[0]>88?"end":"middle"}>{player?.name.split(" ").slice(-1)[0]}</text>
      </g>;
    })}
    <circle className="pitch-ball" cx={0} cy={0} style={{transform:`translate(${(frame?.ball??live.ball)[0]*6}px,${(frame?.ball??live.ball)[1]*3.6}px)`}} r="4" fill="white" stroke="#111"/>
   </svg></div>
   <aside className="ultra-data">
    <div className="ultra-tabs" aria-label="Maç verileri">
      <button aria-pressed={aside==="stats"} onClick={()=>setAside("stats")}>İstatistik</button>
      <button aria-pressed={aside==="scores"} onClick={()=>setAside("scores")}>Skorlar</button>
      <button aria-pressed={aside==="table"} onClick={()=>setAside("table")}>Puan</button>
    </div>
    {aside==="stats"&&<div className="live-stats">{[['Şut',live.shots],['İsabet',live.target],['Topa sahip olma %',live.possession.map(v=>Math.round(v/Math.max(1,live.minute)*100))],['xG',live.xg.map(v=>v.toFixed(2))],['Pas',live.passes],['Faul',live.fouls]].map(([label,values])=><div key={String(label)}><b>{(values as (string|number)[])[0]}</b><span>{label as string}</span><b>{(values as (string|number)[])[1]}</b></div>)}</div>}
   {aside==="scores"&&<div>
   {parallelFixtures.map(other=><div className="match" key={other.home}><span>{name(other.home)}</span><b>{(parallel[other.home]?.score??[0,0]).join(" - ")}</b><span>{name(other.away)}</span></div>)}
   </div>}
   {aside==="table"&&<ol>{standings({...c,fixtures:c.fixtures.map((round,index)=>index!==c.week?round:round.map(other=>{
     const score=other===match?live.score:parallel[other.home]?.score??[0,0];
     return {...other,hg:score[0],ag:score[1]};
   }))}).map(row=><li key={row.id}>{row.name} · {row.pts} P</li>)}</ol>}
   </aside>
 </div><div className="ultra-controls"><div className="deal-grid ultra-subs"><label>Çıkan<select value={out} onChange={e=>setOut(+e.target.value)}><option value={0}>Seç</option>{squad.filter(p=>lineup.includes(p.id)).map(p=><option key={p.id} value={p.id+1}>{p.name}</option>)}</select></label><label>Giren<select value={incoming} onChange={e=>setIncoming(+e.target.value)}><option value={0}>Seç</option>{squad.filter(p=>!lineup.includes(p.id)&&!used.includes(p.id)&&!unavailable(management(c),p.id)&&!live.players[p.id]?.red&&!live.players[p.id]?.injured&&(!management(c).bench?.length||management(c).bench?.includes(p.id))).map(p=><option key={p.id} value={p.id+1}>{p.name}</option>)}</select></label><button disabled={!out||!incoming||used.length>=5||matchOver(live)} onClick={()=>{const incomingPlayer=squad.find(p=>p.id===incoming-1);
 if(!incomingPlayer||(lineup[0]===out-1)!==(incomingPlayer.position==="KL")){setError("Kaleci yuvasına yalnızca kaleci girebilir.");return;}
 const next=lineup.map(id=>id===out-1?incoming-1:id);if(live.players[out-1]?.red){setError('Kırmızı kart gören oyuncu değiştirilemez.');return;}setLineup(next);setUsed([...used,out-1]);setOut(0);setIncoming(0);setError('')}}>Değiştir ({used.length}/5)</button></div>{live.minute===(live.halfEnd??45)&&!half&&<button onClick={()=>{setHalf(true);setPaused(false);}}>İkinci yarıyı başlat</button>}
   {!!live.highlights?.length&&(paused||final)&&<label>Önemli an tekrarı<select value={replay??""} onChange={e=>setReplay(e.target.value===""?undefined:+e.target.value)}>
     <option value="">Canlı görünüm</option>{live.highlights.map((item,index)=><option key={index} value={index}>{item.minute}′ {item.frame.action}</option>)}
   </select></label>}
   {live.shootout&&<p>Seri penaltılar {live.shootout.join(" - ")}</p>}
   {final&&<details open><summary>Oyuncu performansları</summary>
     <ol>{Object.entries(live.minutes).sort(([a,am],[b,bm])=>performance(live.players[+b],bm)-performance(live.players[+a],am)).map(([id,minutes],index)=>
      <li key={id}>{c.players.find(p=>p.id===+id)?.name} · {minutes} dk · {performance(live.players[+id],minutes).toFixed(1)}{index===0?" · Maçın oyuncusu":""}</li>)}</ol>
   </details>}<label>Oyun anlayışı<select disabled={matchOver(live)} value={attitude} onChange={e=>setAttitude(e.target.value)}>
   {["Dengeli","Hücum","Savunma"].map(value=><option key={value}>{value}</option>)}</select></label>
   <label>Pas tercihi<select disabled={matchOver(live)} value={passing} onChange={e=>setPassing(e.target.value)}>
   {["Karma","Kısa","Direkt"].map(value=><option key={value}>{value}</option>)}</select></label><label>Gelişmiş plan<select value={livePlan.plan??"Dengeli"} disabled={final}
    onChange={e=>setLivePlan({...livePlan,plan:e.target.value as Plan})}>{plans.map(p=><option key={p}>{p}</option>)}</select></label><label>Tempo {tempo}<input type="range" min="0" max="100" disabled={matchOver(live)} value={tempo} onChange={e=>setTempo(+e.target.value)}/></label><label>Pres {press}<input type="range" min="0" max="100" disabled={matchOver(live)} value={press} onChange={e=>setPress(+e.target.value)}/></label><label>Maç hızı <select value={speed} onChange={e=>setSpeed(+e.target.value)}><option value={60000}>Gerçek zamanlı</option><option value={30000}>2×</option><option value={15000}>4×</option>
    <option value={7500}>8×</option><option value={3750}>16×</option><option value={350}>Yayın özeti</option><option value={100}>Hızlı özet</option></select></label><p className="ultra-actions">
     <button onClick={()=>{if(full)void document.exitFullscreen();else void screen.current?.requestFullscreen().catch(()=>setError("Tam ekran açılamadı."));}}>{full?"Tam ekrandan çık":"Tam ekran"}</button>
     <button aria-pressed={!muted} onClick={()=>void toggleSound()}>{muted?"Sesi aç":"Sesi kapat"}</button>
     <label>Ses seviyesi <input type="range" min="0" max="100" value={volume} onChange={e=>{const next=+e.target.value;setVolume(next);try{localStorage.setItem("dd27-match-volume",String(next));}catch{}}}/></label>
     <button disabled={final} onClick={()=>{setReplay(undefined);setPaused(p=>!p);}}>{paused?'Devam':'Duraklat'}</button> {!final&&<button disabled={busy} onClick={()=>{if(confirm("Oynanan dakikalar bırakılıp maç başa alınsın mı?")){if(document.fullscreenElement===screen.current)void document.exitFullscreen().catch(()=>{});setLive(null);setParallel({});onActive(false);}}}>Maçı bırak</button>} <button disabled={busy||!final} onClick={save}>Sonucu kaydet</button></p></div></>}<p role="alert">{error}</p>
   {error&&final&&readPendingMatch(recoveryKey)&&<button disabled={busy} onClick={onOpenRecords}>Sonucu sakla ve kariyer kayıtlarına dön</button>}
 </section>
}
