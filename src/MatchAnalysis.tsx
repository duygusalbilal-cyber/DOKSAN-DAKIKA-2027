import {useState} from "react";
import type {Player} from "./engine";
import type {Live} from "./liveMatch";
import {matchReport} from "./matchReport";
import type {TacticLogEntry} from "./matchReport";

type Tab="rapor"|"istatistik"|"sut"|"isi"|"pas"|"konum"|"xg"|"kondisyon";
const tabs:[Tab,string][]=[["rapor","Rapor"],["istatistik","İstatistik"],["sut","Şut haritası"],["isi","Isı haritası"],["pas","Pas ağı"],["konum","Konum ve yönler"],["xg","xG grafiği"],["kondisyon","Kondisyon"]];
const X=(x:number)=>x*1.05, Y=(y:number)=>y*.68;
const surname=(n?:string)=>(n??"").split(" ").slice(-1)[0];

function Pitch({children,label}:{children:React.ReactNode;label:string}){
  return <svg className="analysis-pitch" viewBox="-2 -2 109 72" role="img" aria-label={label}>
    <rect x="0" y="0" width="105" height="68" fill="#1d6b35" stroke="#e8f5e9" strokeWidth=".4"/>
    <path d="M52.5 0V68M0 13.84H16.5V54.16H0M105 13.84H88.5V54.16H105M0 24.84H5.5V43.16H0M105 24.84H99.5V43.16H105" fill="none" stroke="#e8f5e9" strokeWidth=".35"/>
    <circle cx="52.5" cy="34" r="9.15" fill="none" stroke="#e8f5e9" strokeWidth=".35"/>
    {children}
  </svg>;
}

/** Maç analizi: bütün grafikler maç motorunun gerçek olaylarından (şut kaydı, aksiyonlar, oyuncu konumları) üretilir. */
export default function MatchAnalysis({live,own,players,squad,sideOf,names,kits,tacticLog}:{live:Live;own:0|1;players:Player[];squad:Player[];sideOf:(id:number)=>0|1|undefined;names:[string,string];kits:{primary:string}[];tacticLog:TacticLogEntry[]}){
  const [tab,setTab]=useState<Tab>("rapor");
  const [team,setTeam]=useState<0|1>(own);
  const color=(side:0|1)=>kits[side]?.primary??(side===0?"#ffd23f":"#7fb3ff");
  const byId=new Map(players.map(p=>[p.id,p]));
  const a=live.analysis, shots=live.shotLog??[];
  const teamPicker=<div className="ultra-tabs">{([0,1] as const).map(side=><button key={side} aria-pressed={team===side} onClick={()=>setTeam(side)}>{names[side]}</button>)}</div>;
  return <div className="match-analysis">
    <div className="ultra-tabs analysis-tabs">{tabs.map(([key,label])=><button key={key} aria-pressed={tab===key} onClick={()=>setTab(key)}>{label}</button>)}</div>
    {tab==="rapor"&&<div className="match-report">{matchReport(live,own,squad,tacticLog,players).map(sec=>
      <section key={sec.question}><h4>{sec.question}</h4><ul>{sec.answer.map((line,i)=><li key={i}>{line}</li>)}</ul></section>)}
      <p className="muted">Kesin olarak belirlenemeyen nedenler gözlem ve olasılık olarak yazılmıştır.</p></div>}
    {tab==="istatistik"&&<StatsTable live={live} names={names}/>}
    {tab==="sut"&&<><Pitch label="Şut haritası">{shots.map((s,i)=>{
        const r=1+Math.sqrt(s.xg)*3.2, c=color(s.side);
        return <g key={i} transform={`translate(${X(s.x)} ${Y(s.y)})`}><title>{`${s.minute}′ ${byId.get(s.player)?.name??""} · xG ${s.xg.toFixed(2)} · ${outcomeLabel[s.outcome]}`}</title>
          {s.outcome==="disallowed"?<path d={`M${-r} ${-r}L${r} ${r}M${r} ${-r}L${-r} ${r}`} stroke={c} strokeWidth=".6"/>:
          <circle r={r} fill={s.outcome==="goal"?c:"none"} stroke={s.outcome==="blocked"?"#bbb":c} strokeWidth={s.outcome==="saved"?.8:.45} strokeDasharray={s.outcome==="wide"||s.outcome==="post"?"1 .6":undefined}/>}</g>;})}
      </Pitch><p className="muted legend-line">Dolu: gol · kalın çizgi: isabetli · gri: bloklandı · kesikli: dışarı/direk · ✕: VAR iptali · büyüklük: xG. {names[0]} sağa, {names[1]} sola hücum eder (ilk yarı yönü).</p></>}
    {tab==="isi"&&a&&<>{teamPicker}<Pitch label="Isı haritası">{a.heat[team].map((v,i)=>{
        const max=Math.max(1,...a.heat[team]);
        return v?<rect key={i} x={(i%12)*8.75} y={Math.floor(i/12)*8.5} width="8.75" height="8.5" fill={color(team)} opacity={.08+.72*v/max}/>:null;})}
      </Pitch><p className="muted legend-line">{names[team]} topa sahipken topun bulunduğu bölgeler.</p></>}
    {tab==="pas"&&a&&<>{teamPicker}<Pitch label="Pas ağı">{(()=>{
        const avg=(id:number)=>{const p=a.pos[id];return p&&p[2]?[X(p[0]/p[2]),Y(p[1]/p[2])]:undefined;};
        const edges=Object.entries(a.pairs[team]).sort((x,y)=>y[1]-x[1]).slice(0,18);
        const max=Math.max(1,...edges.map(e=>e[1]));
        const nodes=[...new Set(edges.flatMap(([k])=>k.split("-").map(Number)))];
        return <>{edges.map(([k,v])=>{const [f,t]=k.split("-").map(Number), A=avg(f), B=avg(t);return A&&B?<line key={k} x1={A[0]} y1={A[1]} x2={B[0]} y2={B[1]} stroke="#fff" strokeOpacity={.25+.6*v/max} strokeWidth={.3+1.6*v/max}/>:null;})}
          {nodes.map(id=>{const P=avg(id);return P?<g key={id} transform={`translate(${P[0]} ${P[1]})`}><circle r="2" fill={color(team)} stroke="#111" strokeWidth=".3"/><text y="4.6" fontSize="2.6" textAnchor="middle" fill="#fff">{surname(byId.get(id)?.name)}</text></g>:null;})}</>;
      })()}</Pitch><p className="muted legend-line">Çizgi kalınlığı: iki oyuncu arasındaki pas sayısı; konum: maç boyu ortalama.</p></>}
    {tab==="konum"&&a&&<>{teamPicker}<Pitch label="Ortalama konumlar">{Object.entries(a.pos).filter(([id])=>sideOf(+id)===team).map(([id,p])=>p[2]?
        <g key={id} transform={`translate(${X(p[0]/p[2])} ${Y(p[1]/p[2])})`}><circle r="1.8" fill={color(team)} stroke="#111" strokeWidth=".3"/><text y="4.2" fontSize="2.4" textAnchor="middle" fill="#fff">{surname(byId.get(+id)?.name)}</text></g>:null)}
      </Pitch>
      <div className="lanes">{(()=>{const l=a.lanes[team], total=Math.max(1,l[0]+l[1]+l[2]);return (["Sol","Orta","Sağ"] as const).map((label,i)=>
        <div key={label}><span>{label}</span><b>%{Math.round(100*l[i]/total)}</b><i style={{width:`${100*l[i]/total}%`,background:color(team)}}/></div>);})()}</div>
      <p className="muted legend-line">Hücum yönleri: {names[team]} hücum üçte birinde topun hangi koridorda olduğu.</p></>}
    {tab==="xg"&&<LineChart label="Dakikaya göre xG" series={([0,1] as const).map(side=>({color:color(side),name:names[side],points:cumulative(shots.filter(s=>s.side===side),live.minute)}))}
      marks={live.timeline.filter(e=>e.kind==="goal"||e.kind==="penalty").map(e=>({minute:e.minute,color:color(e.side)}))} max={Math.max(1,live.xg[0],live.xg[1])}/>}
    {tab==="kondisyon"&&<LineChart label="Kondisyon değişimi (saha oyuncuları ortalaması)" series={([0,1] as const).map(side=>({color:color(side),name:names[side],
      points:[[0,100] as [number,number],...(live.snapshots??[]).filter(s=>s.cond).map(s=>[s.minute,s.cond![side]] as [number,number])]}))} min={50} max={100}/>}
  </div>;
}
const outcomeLabel:Record<string,string>={goal:"Gol",saved:"Kurtarış",blocked:"Blok",post:"Direk",wide:"Dışarı",disallowed:"VAR iptali"};
function cumulative(shots:{minute:number;xg:number}[],end:number):[number,number][]{
  const pts:[number,number][]=[[0,0]];let sum=0;
  for(const s of [...shots].sort((a,b)=>a.minute-b.minute)){pts.push([s.minute,sum]);sum+=s.xg;pts.push([s.minute,sum]);}
  pts.push([Math.max(end,90),sum]);return pts;
}
function LineChart({label,series,marks=[],min=0,max}:{label:string;series:{color:string;name:string;points:[number,number][]}[];marks?:{minute:number;color:string}[];min?:number;max:number}){
  const W=100,H=50,xs=(m:number)=>m/Math.max(90,...series.flatMap(s=>s.points.map(p=>p[0])))*W, ys=(v:number)=>H-(v-min)/Math.max(.001,max-min)*H;
  return <figure className="line-chart"><svg viewBox={`-6 -3 ${W+10} ${H+10}`} role="img" aria-label={label}>
    <line x1="0" y1={H} x2={W} y2={H} stroke="currentColor" opacity=".4" strokeWidth=".3"/>
    {[45,90].map(m=><g key={m}><line x1={xs(m)} y1="0" x2={xs(m)} y2={H} stroke="currentColor" opacity=".2" strokeWidth=".2"/><text x={xs(m)} y={H+5} fontSize="3" textAnchor="middle" fill="currentColor">{m}′</text></g>)}
    <text x="-1" y={ys(max)+1} fontSize="3" textAnchor="end" fill="currentColor">{max.toFixed(1)}</text><text x="-1" y={H} fontSize="3" textAnchor="end" fill="currentColor">{min}</text>
    {series.map(s=><polyline key={s.name} points={s.points.map(([m,v])=>`${xs(m)},${ys(v)}`).join(" ")} fill="none" stroke={s.color} strokeWidth=".8"/>)}
    {marks.map((m,i)=><circle key={i} cx={xs(m.minute)} cy="1.5" r="1.3" fill={m.color}/>)}
  </svg><figcaption>{label} · {series.map(s=><span key={s.name} style={{color:s.color}}> ■ {s.name}</span>)}</figcaption></figure>;
}
function StatsTable({live,names}:{live:Live;names:[string,string]}){
  const a=live.analysis?.teams, sh=live.shotLog??[];
  const pair=(f:(side:0|1)=>number|string)=>[f(0),f(1)] as [number|string,number|string];
  const pct=(n:number,d:number)=>d?`%${Math.round(100*n/d)}`:"–";
  const xa=(side:0|1)=>sh.filter(s=>s.side===side&&s.creator!==undefined).reduce((t,s)=>t+s.xg,0).toFixed(2);
  const big=(side:0|1)=>live.bigChances?.[side]??0;
  const missedBig=(side:0|1)=>sh.filter(s=>s.side===side&&s.xg>=.35&&s.outcome!=="goal").length;
  const cards=(side:0|1,k:"yellow"|"red")=>live.timeline.filter(e=>e.side===side&&e.kind===k).length;
  const total=live.possession[0]+live.possession[1];
  const rows:[string,[number|string,number|string]][]=[
    ["Topa sahip olma",pair(s=>pct(live.possession[s],total))],["Toplam şut",pair(s=>live.shots[s])],["İsabetli şut",pair(s=>live.target[s])],
    ["Bloklanan şut",pair(s=>live.blocked?.[s]??0)],["Beklenen gol (xG)",pair(s=>live.xg[s].toFixed(2))],["Beklenen asist (xA)",pair(xa)],
    ["Büyük gol fırsatı",pair(big)],["Kaçırılan büyük fırsat",pair(missedBig)],
    ["Pas",pair(s=>a?.[s].passAtt??live.passes[s])],["Pas isabet oranı",pair(s=>a?pct(a[s].passOk,a[s].passAtt):"–")],
    ["Kilit pas",pair(s=>sh.filter(x=>x.side===s&&x.creator!==undefined).length)],["Orta (başarılı / toplam)",pair(s=>a?`${a[s].crossOk}/${a[s].crossAtt}`:"–")],
    ["Top kazanma",pair(s=>a?.[s].won??0)],["Top kaybı",pair(s=>a?.[s].lost??0)],["İkili mücadele kazanma",pair(s=>a?pct(a[s].duelsWon,a[s].duels):"–")],
    ["Hava topu kazanma",pair(s=>a?pct(a[s].aerialsWon,a[s].aerials):"–")],["Top kapma",pair(s=>a?.[s].tackles??0)],["Pas arası",pair(s=>a?.[s].interceptions??0)],
    ["Uzaklaştırma",pair(s=>a?.[s].clearances??0)],["Kaleci kurtarışı",pair(s=>live.target[1-s]-live.score[1-s])],["Faul",pair(s=>live.fouls[s])],
    ["Ofsayt",pair(s=>live.offsides?.[s]??0)],["Korner",pair(s=>live.corners?.[s]??0)],["Sarı kart",pair(s=>cards(s,"yellow"))],["Kırmızı kart",pair(s=>cards(s,"red"))],
    ["VAR ile iptal edilen gol",pair(s=>live.disallowed?.[s]??0)]
  ];
  return <table className="stats-table"><thead><tr><th>{names[0]}</th><th/><th>{names[1]}</th></tr></thead>
    <tbody>{rows.map(([label,[h,aw]])=><tr key={label}><td>{h}</td><th>{label}</th><td>{aw}</td></tr>)}</tbody></table>;
}
