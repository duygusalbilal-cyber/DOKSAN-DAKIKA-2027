import {matchVenue} from "./stadium";
import {useEffect,useRef,useState} from 'react';
import {advance,management,configure,matchLineup,unavailable,formations} from './management';
import {startLive,tick,summary,performance} from './liveMatch';
import type {Live} from './liveMatch';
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
}

export function readPendingMatch(key:string):PendingMatch|null{
 try{
   const data=JSON.parse(localStorage.getItem(key)??"null") as PendingMatch|null;
   return data?.live.minute===90&&Array.isArray(data.lineup)?data:null;
 }catch{return null;}
}

export default function MatchCentre({c,commit,busy,onActive,recoveryKey,onOpenRecords}:{c:Career;commit:(c:Career)=>Promise<boolean>;busy:boolean;onActive:(active:boolean)=>void;recoveryKey:string;onOpenRecords:()=>void}){
 const [recovered]=useState(()=>readPendingMatch(recoveryKey));
 const [parallel,setParallel]=useState<Record<number,Live>>(recovered?.parallel??{});
 const [attitude,setAttitude]=useState(recovered?.attitude??management(c).attitude??"Dengeli");
 const [passing,setPassing]=useState(recovered?.passing??management(c).passing??"Karma");
 const [live,setLive]=useState<Live|null>(recovered?.live??null),[paused,setPaused]=useState(false),[error,setError]=useState(''),[half,setHalf]=useState(false),[speed,setSpeed]=useState(350),[tempo,setTempo]=useState(recovered?.tempo??management(c).tempo),[press,setPress]=useState(recovered?.press??management(c).press),[lineup,setLineup]=useState(recovered?.lineup??management(c).lineup),[used,setUsed]=useState<number[]>([]),[out,setOut]=useState(0),[incoming,setIncoming]=useState(0);
 const pending=useRef<Career|null>(null);
 const squad=c.players.filter(p=>p.clubId===c.clubId);
 const match=c.fixtures[c.week]?.find(m=>m.home===c.clubId||m.away===c.clubId);
 const venue=match?matchVenue(c,match,match.home===c.clubId?management(c).fans:undefined):undefined;
 const name=(id:number)=>c.clubs.find(x=>x.id===id)?.name??'';
 useEffect(()=>{if(!live||!match||paused||live.minute>=90||(live.minute===45&&!half))return;const t=setTimeout(()=>{
   const matchCareer=configure(c,{lineup,attitude,passing});
   setLive(s=>s?tick(s,matchCareer,match,tempo,press):s);
   setParallel(current=>Object.fromEntries(c.fixtures[c.week].filter(other=>other!==match).map(other=>
     [other.home,tick(current[other.home]??startLive(),matchCareer,other,50,50)])));
 },speed);return ()=>clearTimeout(t)},[live,match,c,paused,tempo,press,speed,lineup,half,attitude,passing]);
 useEffect(()=>{
   if(live?.minute!==90)return;
   try{localStorage.setItem(recoveryKey,JSON.stringify({live,parallel,lineup,tempo,press,attitude,passing}));}
   catch{setError("Sonuç bu ekranda tutuluyor. Tarayıcı kurtarma kopyasını yazamadı.");}
 },[live,parallel,lineup,tempo,press,attitude,passing,recoveryKey]);
 async function save(){
   try{
     pending.current??=advance(configure(c,{tempo,press,lineup,attitude,passing}),Math.random,live?.score,live?.minutes,live?summary(live):undefined,Object.fromEntries(Object.entries(parallel).map(([id,s])=>[id,{score:s.score,report:summary(s)}])));
     if(await commit(pending.current)){pending.current=null;try{localStorage.removeItem(recoveryKey);}catch{}setLive(null);onActive(false);}
     else setError("Sonuç saklanıyor. Kaydı yeniden deneyin.");
   }catch(e){setError(String(e))}
 }
 return <section className="panel match-broadcast"><h1>Canlı maç merkezi</h1>{venue&&<div className="stadium-strip">
   <b>{venue.name}</b><span>{venue.knownCapacity?venue.knownCapacity.toLocaleString("tr-TR")+" kapasite":"Kapasite bilinmiyor"}</span>
   <span>{venue.attendance.toLocaleString("tr-TR")} seyirci · Simülasyon</span>
 </div>}<p className="muted">Dakika bazlı taktik simülasyonu • fizik motoru değildir.</p>{!live?<button disabled={busy||c.week>=c.fixtures.length} onClick={()=>{try{if(management(c).unemployed)throw Error("Önce bir iş teklifini kabul edin.");if(match)matchLineup(c);}catch(e){setError(String(e));return;}setError('');if(match){setLive(startLive());setParallel({});setPaused(false);setHalf(false);setUsed([]);setOut(0);setIncoming(0);onActive(true)}else void save()}}>{match?'Maçı başlat':'Bay haftayı geç'}</button>:match&&<><div className="live-score" aria-label="Canlı skor">
    <div className="broadcast-clock"><span className="live-indicator"/><b>{live.minute}′</b></div>
    <div className="broadcast-board">
      <span className="broadcast-team"><small>EV SAHİBİ</small>{name(match.home)}</span>
      <strong aria-label={`${live.score[0]} - ${live.score[1]}`}>{live.score.join(" : ")}</strong>
      <span className="broadcast-team"><small>DEPLASMAN</small>{name(match.away)}</span>
    </div>
  </div><svg className="broadcast-pitch" viewBox="0 0 600 360" aria-label="Canlı maç sahası"><g fill="none" stroke="#e0f5e5" strokeWidth="2"><rect x="15" y="15" width="570" height="330"/><path d="M300 15V345 M15 100H100V260H15 M585 100H500V260H585 M15 145H42V215H15 M585 145H558V215H585 M15 155H5V205H15 M585 155H595V205H585"/><circle cx="300" cy="180" r="48"/></g>{[0,1].map(side=>{
     const own=(side===0?match.home:match.away)===c.clubId;
     const rows=own?(formations[management(c).formation]??formations["4-4-2"]):formations["4-4-2"];
     const positions=[{x:26,y:180},...rows.flatMap((count,row)=>Array.from({length:count},(_,index)=>({
       x:100+row*68,y:330*(index+1)/(count+1)+15
     })))];
     return positions.map((position,index)=>{
       const id=own?lineup[index]:undefined;
       if(id!==undefined&&(live.players[id]?.red||live.players[id]?.injured))return null;
       const x=Math.max(25,Math.min(575,(side===0?position.x:600-position.x)+(index===0?0:(live.ball[0]-50)*.65)));
       return <g key={`${side}-${index}`} transform={`translate(${x},${position.y})`}>
         <path d="M-7 -8 L-14 -3 -10 5 -7 3 -7 11 7 11 7 3 10 5 14 -3 7 -8 Z" fill={side===0?'#59b7ff':'#ffcf55'} stroke="#172a25"/>
         <text y="5" textAnchor="middle" fontSize="9" fill="#10231c">{index+1}</text>
       </g>;
     });
   })}<circle cx={live.ball[0]*6} cy={live.ball[1]*3.6} r="5" fill="white" stroke="#111"/></svg><div className="live-stats">{[['Şut',live.shots],['İsabet',live.target],['Topa sahip olma %',live.possession.map(v=>Math.round(v/Math.max(1,live.minute)*100))],['xG',live.xg.map(v=>v.toFixed(2))],['Pas',live.passes],['Faul',live.fouls]].map(([label,values])=><div key={String(label)}><b>{(values as (string|number)[])[0]}</b><span>{label as string}</span><b>{(values as (string|number)[])[1]}</b></div>)}</div><details><summary>Diğer maçlar ve canlı puan durumu</summary>
   {c.fixtures[c.week].filter(other=>other!==match).map(other=><div className="match" key={other.home}><span>{name(other.home)}</span><b>{(parallel[other.home]?.score??[0,0]).join(" - ")}</b><span>{name(other.away)}</span></div>)}
   <ol>{standings({...c,fixtures:c.fixtures.map((round,index)=>index!==c.week?round:round.map(other=>{
     const score=other===match?live.score:parallel[other.home]?.score??[0,0];
     return {...other,hg:score[0],ag:score[1]};
   }))}).map(row=><li key={row.id}>{row.name} · {row.pts} P</li>)}</ol>
   </details><div className="deal-grid"><label>Çıkan<select value={out} onChange={e=>setOut(+e.target.value)}><option value={0}>Seç</option>{squad.filter(p=>lineup.includes(p.id)).map(p=><option key={p.id} value={p.id+1}>{p.name}</option>)}</select></label><label>Giren<select value={incoming} onChange={e=>setIncoming(+e.target.value)}><option value={0}>Seç</option>{squad.filter(p=>!lineup.includes(p.id)&&!used.includes(p.id)&&!unavailable(management(c),p.id)&&!live.players[p.id]?.red&&!live.players[p.id]?.injured&&(!management(c).bench?.length||management(c).bench?.includes(p.id))).map(p=><option key={p.id} value={p.id+1}>{p.name}</option>)}</select></label><button disabled={!out||!incoming||used.length>=5||live.minute>=90} onClick={()=>{const next=lineup.map(id=>id===out-1?incoming-1:id);if(!squad.some(p=>next.includes(p.id)&&p.position==='KL')){setError('Kaleci gerekli');return;}if(live.players[out-1]?.red){setError('Kırmızı kart gören oyuncu değiştirilemez.');return;}setLineup(next);setUsed([...used,out-1]);setOut(0);setIncoming(0);setError('')}}>Değiştir ({used.length}/5)</button></div>{live.minute===45&&!half&&<button onClick={()=>{setHalf(true);setPaused(false);}}>İkinci yarıyı başlat</button>}
   <details open={live.minute===90}><summary>Maç olayları</summary>
     <ol>{live.events.slice(0,30).map((event,i)=><li key={i}>{event}</li>)}</ol>
   </details>
   {live.minute===90&&<details open><summary>Oyuncu performansları</summary>
     <ol>{Object.entries(live.minutes).sort(([a,am],[b,bm])=>performance(live.players[+b],bm)-performance(live.players[+a],am)).map(([id,minutes],index)=>
      <li key={id}>{c.players.find(p=>p.id===+id)?.name} · {minutes} dk · {performance(live.players[+id],minutes).toFixed(1)}{index===0?" · Maçın oyuncusu":""}</li>)}</ol>
   </details>}<label>Oyun anlayışı<select disabled={live.minute>=90} value={attitude} onChange={e=>setAttitude(e.target.value)}>
   {["Dengeli","Hücum","Savunma"].map(value=><option key={value}>{value}</option>)}</select></label>
   <label>Pas tercihi<select disabled={live.minute>=90} value={passing} onChange={e=>setPassing(e.target.value)}>
   {["Karma","Kısa","Direkt"].map(value=><option key={value}>{value}</option>)}</select></label><label>Tempo {tempo}<input type="range" min="0" max="100" disabled={live.minute>=90} value={tempo} onChange={e=>setTempo(+e.target.value)}/></label><label>Pres {press}<input type="range" min="0" max="100" disabled={live.minute>=90} value={press} onChange={e=>setPress(+e.target.value)}/></label><label>Maç hızı <select value={speed} onChange={e=>setSpeed(+e.target.value)}><option value={700}>Yavaş</option><option value={350}>Normal</option><option value={100}>Hızlı</option></select></label><p><button disabled={live.minute===90} onClick={()=>setPaused(p=>!p)}>{paused?'Devam':'Duraklat'}</button> {live.minute<90&&<button disabled={busy} onClick={()=>{if(confirm("Oynanan dakikalar bırakılıp maç başa alınsın mı?")){setLive(null);setParallel({});onActive(false);}}}>Maçı bırak</button>} <button disabled={busy||live.minute!==90} onClick={save}>Sonucu kaydet</button></p></>}<p role="alert">{error}</p>
   {error&&live?.minute===90&&readPendingMatch(recoveryKey)&&<button disabled={busy} onClick={onOpenRecords}>Sonucu sakla ve kariyer kayıtlarına dön</button>}
 </section>
}
