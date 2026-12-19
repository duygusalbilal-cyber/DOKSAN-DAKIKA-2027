import {estimate,knowledgeOf} from "./scouting";
import {personalityLabel,personalityOf} from "./personality";
import {naturalPosition} from "./positions";
import {attributesFor,descriptions,evidenceLevel,ratingBand,stars,weeklyWage} from "./playerRatings";
import type {Attribute,PerformanceEvidence} from "./playerRatings";
import {useState} from "react";
import {recentForm,seasonLeaders,standings} from "./engine";
import type {Career,Club,Match,Player} from "./engine";
import {performance} from "./liveMatch";
import {management,moraleLabel} from "./management";
import {contractEnd} from "./calendar";

const money=(v:number)=>v.toLocaleString("tr-TR")+" €";

export function RatingStars({value}:{value:number}){
 const count=stars(value);
 return <span className="rating-stars" aria-label={`${value}/99 · ${count}/5 yıldız`}>
   <span aria-hidden="true">{"★".repeat(count)}{"☆".repeat(5-count)}</span> <b>{value}</b>
 </span>;
}

/** Football Manager tarzı 1–20 özellik ölçeği. */
export const fm20=(value:number)=>Math.max(1,Math.min(20,Math.round((value-30)/3.45)));
const tone=(value:number)=>value>=16?"attr-elite":value>=13?"attr-good":value>=9?"attr-ok":"attr-low";
const groups:{title:string;keys:Attribute[];keeper?:boolean}[]=[
 {title:"Kalecilik",keeper:true,keys:["reflexes","goalkeeping","positioning","longPassing","composure"]},
 {title:"Teknik",keys:["corners","control","dribbling","finishing","freeKicks","heading","longShots","marking","passing","penalties","tackling","technique","longPassing"]},
 {title:"Zihinsel",keys:["composure","decisions","leadership","positioning","teamwork","vision","creativity"]},
 {title:"Fiziksel",keys:["acceleration","agility","pace","stamina","strength","shotPower","weakFoot"]}
];

/** Gözlem yapılmamış oyuncunun özelliği kesin değil, aralık olarak gösterilir. */
function shown20(value:number,knowledge:number,salt:number){
 if(knowledge>=90)return String(fm20(value));
 const r=estimate(value,knowledge,salt);
 const lo=fm20(r.low),hi=fm20(r.high);
 return lo===hi?String(lo):`${lo}–${hi}`;
}
export function AttributeTable({first,second,knowledge=[100,100]}:{first:Player;second?:Player;knowledge?:[number,number]}){
 const a=attributesFor(first),b=second?attributesFor(second):undefined;
 const keeper=first.position==="KL"&&(!second||second.position==="KL");
 const shown=groups.filter(group=>!group.keeper||keeper||first.position==="KL"||second?.position==="KL");
 if(!second)return <div className="fm-attributes">
   {shown.map(group=><div key={group.title} className="fm-attr-group"><h3>{group.title}</h3>
     {group.keys.filter((key,i,list)=>list.indexOf(key)===i).map(key=><div className="fm-attr" key={key}>
       <span>{descriptions[key]}</span><b className={knowledge[0]>=90?tone(fm20(a[key])):"muted"}>{shown20(a[key],knowledge[0],first.id*41+key.length)}</b></div>)}
   </div>)}
 </div>;
 return <div className="tablewrap"><table className="attribute-table">
   <thead><tr><th>Özellik (1–20)</th><th>{first.name}</th><th>{second.name}</th></tr></thead>
   <tbody>
    <tr><th scope="row">Mevcut yetenek</th><td>{knowledge[0]>=90?<RatingStars value={first.ability}/>:"Gözlem gerekli"}</td><td>{knowledge[1]>=90?<RatingStars value={second.ability}/>:"Gözlem gerekli"}</td></tr>
    <tr><th scope="row">Potansiyel</th><td>{knowledge[0]>=90?<RatingStars value={first.potential}/>:"Gözlem gerekli"}</td><td>{knowledge[1]>=90?<RatingStars value={second.potential}/>:"Gözlem gerekli"}</td></tr>
    {(Object.entries(descriptions) as [Attribute,string][]).map(([key,label])=>{
      const x=fm20(a[key]),y=fm20(b![key]), exact=knowledge[0]>=90&&knowledge[1]>=90;
      return <tr key={key}>
        <th scope="row">{label}</th><td className={exact?tone(x):"muted"}>{shown20(a[key],knowledge[0],first.id*41+key.length)}{exact&&x>y?" ▲":""}</td><td className={exact?tone(y):"muted"}>{shown20(b![key],knowledge[1],second.id*41+key.length)}{exact&&y>x?" ▲":""}</td>
      </tr>;})}
   </tbody>
 </table></div>;
}

const evidenceRows=[
 ["currentApps","2026/27 lig maçı"],["currentGoals","2026/27 lig golü"],["currentAssists","2026/27 lig asisti"],
 ["coveredAppearances","Kapsanan kadrolarda forma giydiği maç"],["coveredStarts","Kapsanan ilk 11"],
 ["coveredMinutes","Süresi kaynakta görülen dakika"],["coveredCaptaincies","Kapsanan kaptanlık"],
 ["priorLineupApps","2024–26 kapsanan maç kadrosu"],["priorLineupMinutes","2024–26 kaynağı bulunan dakika"],
 ["careerApps","Kaynakta bulunan kariyer lig maçı"],["seniorCaps","A millî maç"]
] as const satisfies ReadonlyArray<readonly [keyof PerformanceEvidence,string]>;

export function PlayerRadar({player}:{player:Player}){
 const attributes=attributesFor(player),isKeeper=player.position==="KL";
 const axes=isKeeper?([["Refleks","reflexes"],["Kalecilik","goalkeeping"],["Pozisyon","positioning"],["Uzun pas","longPassing"],["Karar","decisions"],["Soğukkanlılık","composure"]] as const):
   ([["Hız","pace"],["Bitiricilik","finishing"],["Pas","passing"],["Fizik","strength"],["Defans","defending"],["Teknik","technique"]] as const);
 const point=(index:number,value:number)=>{
   const angle=index*Math.PI/3-Math.PI/2;
   return [125+Math.cos(angle)*value,108+Math.sin(angle)*value];
 };
 const ring=(level:number)=>axes.map((_,i)=>point(i,level).join(",")).join(" ");
 return <svg className="player-radar" viewBox="0 0 250 215" role="img" aria-label={`${player.name} simülasyon özellikleri radar grafiği`}>
   {[20,40,60,75].map(level=><polygon key={level} points={ring(level)} fill="none" stroke="currentColor" opacity=".23"/>)}
   <polygon points={axes.map(([,key],i)=>point(i,attributes[key]*.75).join(",")).join(" ")} fill="var(--club-accent,#7fdab8)" fillOpacity=".35" stroke="var(--club-accent,#7fdab8)" strokeWidth="2"/>
   {axes.map(([label],i)=>{const [x,y]=point(i,94);return <text key={label} x={x} y={y+4} textAnchor="middle" fontSize="9" fill="currentColor">{label}</text>;})}
 </svg>;
}

export function PlayerEvidence({player}:{player:Player}){
 const e=player.performance;
 return <section>
   <h2>Kaynak istatistikleri</h2>
   {e?<><p>{evidenceLevel(e)}. Kaynakta boş kalan alanlar “Bilinmiyor” olarak gösterilir.</p><dl>
     {evidenceRows.map(([key,label])=><div className="profile-dl-row" key={key}><dt>{label}</dt><dd>{e[key]??"Bilinmiyor"}</dd></div>)}
     {e.marketEstimate&&<><dt>OpenFootballBase değer tahmini ({e.marketSeason})</dt><dd>{money(e.marketEstimate)}</dd></>}
   </dl><p className="muted">Maç kapsamı kısmi olabilir ve yayımlanan sayılar bağımsız olarak doğrulanmış sayılmaz. Bu sayılar oyun içinde biriken istatistiklerden ayrıdır.</p>
   {!!e.sources?.length&&<p>Wikipedia kaynak revizyonları {e.sources.filter(url=>/^https:\/\/[a-z]+\.wikipedia\.org\/w\/index\.php\?oldid=\d+$/.test(url)).map((url,i)=>
     <a key={url} href={url} target="_blank" rel="noreferrer">{i+1} </a>)}</p>}</>:<p>Bu oyuncu için kaynak performans tablosu yok.</p>}
 </section>;
}

export function ComparePlayers({players,initialId,c}:{players:Player[];initialId?:number;c?:Career}){
 const [first,setFirst]=useState(initialId??players[0]?.id);
 const [second,setSecond]=useState(players.find(p=>p.id!==first)?.id);
 const [query,setQuery]=useState("");
 const left=players.find(p=>p.id===first),right=players.find(p=>p.id===second);
 const term=query.toLocaleLowerCase("tr").trim();
 const candidates=players.filter(p=>p.id===first||p.id===second||p.name.toLocaleLowerCase("tr").includes(term)).slice(0,80);
 if(left&&!candidates.includes(left))candidates.unshift(left);
 if(right&&!candidates.includes(right))candidates.unshift(right);
 return <section className="panel"><h1>Oyuncu karşılaştırma</h1>
   <div className="deal-grid">
    <label>Oyuncu ara<input value={query} onChange={e=>setQuery(e.target.value)}/></label>
    <label>İlk oyuncu<select value={first??""} onChange={e=>setFirst(+e.target.value)}>{candidates.map(p=><option value={p.id} key={p.id}>{p.name} · {p.position}</option>)}</select></label>
    <label>İkinci oyuncu<select value={second??""} onChange={e=>setSecond(+e.target.value)}>{candidates.map(p=><option value={p.id} key={p.id}>{p.name} · {p.position}</option>)}</select></label>
   </div>
   {left&&right&&left.id!==right.id?<AttributeTable first={left} second={right} knowledge={c?[knowledgeOf(c,management(c),left),knowledgeOf(c,management(c),right)]:[100,100]}/>:<p>İki farklı oyuncu seçin.</p>}
   <p className="muted">Özellikler 1–20 ölçeğindedir. Kendi kadronuz dışındaki oyuncular gözlem yapılana kadar aralık olarak gösterilir (Transfer → Scout ekibi).</p>
 </section>;
}

const positionNames:Record<string,string>={KL:"Kaleci",DF:"Defans",OS:"Orta saha",FV:"Forvet","?":"Belirsiz"};
type SquadKey="name"|"age"|"position"|"ability"|"potential"|"value"|"fitness"|"morale"|"form"|"contract"|"wage";

export function SquadView({c,players,onPlayer}:{c:Career;players:Player[];onPlayer:(id:number)=>void}){
 const m=management(c);
 const [query,setQuery]=useState(""),[position,setPosition]=useState("");
 const [order,setOrder]=useState<{key:SquadKey;direction:number}>({key:"position",direction:1});
 const positionOrder=["KL","DF","OS","FV","?"];
 const info=(p:Player)=>({
   fitness:Math.round(m.fitness[p.id]??100), morale:m.playerMorale?.[p.id]??m.morale,
   form:recentForm(c,p.id)??0, contract:m.contracts?.[p.id]?.until??0, wage:m.contracts?.[p.id]?.wage??weeklyWage(p)
 });
 const value=(p:Player,key:SquadKey):number|string=>key==="position"?positionOrder.indexOf(p.position)*1000-p.ability:
   key in p?(p as unknown as Record<string,number|string>)[key]:info(p)[key as keyof ReturnType<typeof info>];
 const columns:[SquadKey,string][]=[["position","Mvk"],["name","Futbolcu"],["age","Yaş"],["ability","Yetenek"],["potential","Potansiyel"],
   ["fitness","Kondisyon"],["morale","Moral"],["form","Form"],["contract","Sözleşme"],["wage","Maaş/hf"],["value","Değer"]];
 const rows=players.filter(p=>(!position||p.position===position)&&p.name.toLocaleLowerCase("tr").includes(query.toLocaleLowerCase("tr")))
   .sort((a,b)=>{
     const left=value(a,order.key),right=value(b,order.key);
     return order.direction*(typeof left==="number"?left-Number(right):left.localeCompare(String(right),"tr"));
   });
 const lineup=new Set(m.lineup);
 return <section className="panel"><h1>Birinci takım <small>{players.length} oyuncu</small></h1><div className="deal-grid">
   <label>Oyuncu ara<input value={query} onChange={e=>setQuery(e.target.value)}/></label>
   <label>Mevki<select value={position} onChange={e=>setPosition(e.target.value)}>
     <option value="">Tümü</option>{positionOrder.map(x=><option key={x} value={x}>{positionNames[x]}</option>)}
   </select></label></div>
   <div className="tablewrap"><table className="fm-squad"><thead><tr><th aria-label="Durum"/>{columns.map(([key,label])=><th key={key} aria-sort={order.key===key?(order.direction===1?"ascending":"descending"):"none"}>
     <button className="text-button" onClick={()=>setOrder({key,direction:order.key===key?-order.direction:key==="name"||key==="position"?1:-1})}>{label} {order.key===key?(order.direction===1?"↑":"↓"):""}</button>
   </th>)}</tr></thead><tbody>{rows.map(p=>{const x=info(p);const injured=(m.injuries?.[p.id]??0)>0,banned=(m.suspensions?.[p.id]??0)>0;
     return <tr key={p.id} className={lineup.has(p.id)?"starter":""}>
      <td className="status-cell">{injured?<span className="badge bad" title={`${m.injuries![p.id]} hafta sakat`}>✚</span>:banned?<span className="badge warn" title="Cezalı">■</span>:lineup.has(p.id)?<span className="badge good" title="İlk 11">●</span>:""}</td>
      <td><span className={`pos pos-${p.position==="?"?"X":p.position}`}>{p.position}</span></td>
      <td><button className="text-button" onClick={()=>onPlayer(p.id)}>{p.name}</button>{p.nationality?<small> {p.nationality}</small>:null}</td>
      <td>{p.age||"—"}</td><td><RatingStars value={p.ability}/></td><td><RatingStars value={p.potential}/></td>
      <td><span className={`fit ${x.fitness>=90?"good":x.fitness>=75?"mid":"bad"}`}>{x.fitness}%</span></td>
      <td>{moraleLabel(x.morale)}</td><td>{x.form?x.form.toFixed(1):"—"}</td>
      <td className={x.contract&&x.contract<=c.season+1?"bad-text":""}>{x.contract?contractEnd(x.contract):"—"}</td>
      <td>{money(x.wage)}</td><td>{money(p.value)}</td>
   </tr>;})}</tbody></table></div></section>;
}

export function Profile({c,player,club,close,onCompare}:{c:Career;player?:Player;club?:Club;close:()=>void;onCompare:(id:number)=>void}){
 const m=management(c);
 const seasons=[{season:c.season,leaders:seasonLeaders(c.fixtures)},...(c.seasonArchive??[]).slice().reverse()];
 const stats=player?seasons.map(season=>({season:season.season,line:season.leaders.find(x=>x.playerId===player.id)})):[];
 const marks=player?c.fixtures.flat().flatMap(match=>match.report?.timeline.filter(event=>event.player===player.id&&event.kind==="injury")??[]):[];
 return <div className="profile-overlay" onClick={close}>
   <section role="dialog" aria-modal="true" aria-label={player?.name??club?.name} className="panel profile" onClick={e=>e.stopPropagation()} onKeyDown={e=>{if(e.key==="Escape")close();}}>
   <button autoFocus onClick={close}>Kapat</button>
   <h1>{player?.name??club?.name}</h1>
   {player&&<>
     {player.simulated&&<p className="muted">Yeni nesil oyuncu (oyun tarafından üretildi)</p>}
     {(()=>{const k=knowledgeOf(c,m,player);return k>=90?<p className="fm-profile-head"><RatingStars value={player.ability}/> <span className="muted">Potansiyel</span> <RatingStars value={player.potential}/></p>:
       <p className="fm-profile-head muted">Bilgi düzeyi %{k} · Yetenek ve potansiyel için gözlem gerekli (Transfer → Scout ekibi). Özellikler tahmini aralık olarak gösteriliyor.</p>;})()}
     <p className="muted">Kişilik: {knowledgeOf(c,m,player)>=55?personalityLabel(personalityOf(player)):"Gözlem gerekli"}{player.clubId===c.clubId?` · Mevkiler: ${naturalPosition(player)}${(player.altPositions??[]).length?", "+player.altPositions!.join(", "):""}`:""}</p>
     <dl><dt>Kulüp</dt><dd>{c.clubs.find(x=>x.id===player.clubId)?.name??(player.retired?"Emekli":"Serbest")}</dd>
       <dt>Yaş ve doğum tarihi</dt><dd>{player.age||"Bilinmiyor"} · {player.birthDate||"Bilinmiyor"}</dd>
       <dt>Forma numarası ve baskın ayak</dt><dd>{player.shirtNumber??"Bilinmiyor"} · {player.preferredFoot==="left"?"Sol":player.preferredFoot==="right"?"Sağ":player.preferredFoot==="both"?"İki ayak":"Bilinmiyor"}</dd>
       <dt>Milliyet ve mevki</dt><dd>{player.nationality||"Bilinmiyor"} · {player.position}</dd>
       {player.source&&<><dt>Futbol verisi kaynağı</dt><dd>{player.source}</dd></>}
       <dt>Değerlendirme düzeyi</dt><dd>{knowledgeOf(c,m,player)>=90?ratingBand(player.ability):"Gözlem gerekli"}</dd>
       <dt>Son beş maç formu</dt><dd>{recentForm(c,player.id)?.toFixed(1)??"Henüz ölçülmedi"}</dd>
       <dt>Simülasyon değeri</dt><dd>{money(player.value)}</dd>
       {player.clubId===c.clubId&&<><dt>Kondisyon ve moral</dt><dd>{Math.round(m.fitness[player.id]??100)}% · {moraleLabel(m.playerMorale?.[player.id]??m.morale)}</dd>
       <dt>Sözleşme</dt><dd>{money(m.contracts?.[player.id]?.wage??weeklyWage(player))}/hafta · {m.contracts?.[player.id]?contractEnd(m.contracts[player.id].until):"Bitiş belirlenmedi"}</dd></>}
     </dl><p className="muted">Yetenek, özellikler, kondisyon, moral ve finans değerleri oyun içi simülasyondur.</p>
     <button onClick={()=>onCompare(player.id)}>Oyuncuyla karşılaştır</button>
     {!!player.formHistory?.length&&<figure><figcaption>Son maçlardaki performans</figcaption><svg viewBox="0 0 240 72" width="240" height="72" role="img"
       aria-label={`Performans sırası: ${player.formHistory.join(", ")}`}>
       <path d="M4 34H236 M4 66H236" stroke="currentColor" opacity=".25"/>
       <polyline fill="none" stroke="var(--club-accent,#7fdab8)" strokeWidth="3"
         points={player.formHistory.map((value,index)=>`${4+index*232/Math.max(1,player.formHistory!.length-1)},${66-(value-1)*6.4}`).join(" ")}/>
     </svg></figure>}
     <h2>Özellikler</h2><AttributeTable first={player} knowledge={[knowledgeOf(c,m,player),100]}/>{knowledgeOf(c,m,player)>=90&&<PlayerRadar player={player}/>}
     <PlayerEvidence player={player}/>
     <h2>Kariyer simülasyonu istatistikleri</h2>{stats.map(stat=><p key={stat.season}>{stat.season}/{stat.season+1} · {stat.line?.appearances??0} maç · {stat.line?.minutes??0} dk · {stat.line?.goals??0} gol · {stat.line?.assists??0} asist · {stat.line?.yellow??0} sarı · {stat.line?.red??0} kırmızı</p>)}
     <p>Sezon içi maç sakatlık kaydı {marks.length}</p>
     <h2>Transfer geçmişi</h2>
     {(m.transferHistory??[]).filter(item=>item.playerId===player.id).map((item,index)=><p key={index}>
       {item.season} · {c.clubs.find(x=>x.id===item.from)?.name??"Serbest"} → {c.clubs.find(x=>x.id===item.to)?.name??"Serbest"} · {item.kind}
     </p>)}
   </>}
   {club&&<dl><dt>Şehir</dt><dd>{club.city||"Bilinmiyor"}</dd><dt>Stadyum</dt><dd>{club.stadium||"Bilinmiyor"}</dd>
     <dt>Kapasite</dt><dd>{club.stadiumCapacity??"Bilinmiyor"}</dd><dt>Başkan</dt><dd>{club.president||"Bilinmiyor"}</dd>
     <dt>Kadro</dt><dd>{c.players.filter(p=>p.clubId===club.id).length}</dd><dt>Simülasyon bütçesi</dt><dd>{money(club.budget)}</dd>
     {club.source&&<><dt>Kaynak</dt><dd>{club.source}</dd></>}</dl>}
   </section>
 </div>;
}

export function SeasonView({c,onClub,onPlayer}:{c:Career;onClub:(id:number)=>void;onPlayer:(id:number)=>void}){
 const [league,setLeague]=useState(c.clubs.find(x=>x.id===c.clubId)?.leagueId??"");
 const [ranking,setRanking]=useState("goals");
 const leaders=seasonLeaders(c.fixtures).filter(row=>row.goals>0||row.assists>0).sort((a,b)=>ranking==="assists"?b.assists-a.assists||b.goals-a.goals:b.goals-a.goals||b.assists-a.assists);
 return <section className="panel"><h1>Sezon merkezi</h1>
   {!!c.leagues?.length&&<label>Lig<select value={league} onChange={e=>setLeague(e.target.value)}>{c.leagues.map(x=><option key={x.id} value={x.id}>{x.name}</option>)}</select></label>}
   <h2>Puan durumu</h2><ol>{standings(c,league||undefined).map(x=><li key={x.id}><button className="text-button" onClick={()=>onClub(x.id)}>{x.name}</button> · {x.pts} puan</li>)}</ol>
   <h2>Gol ve asist sıralaması</h2><select aria-label="Sıralama ölçütü" value={ranking} onChange={e=>setRanking(e.target.value)}><option value="goals">Gol</option><option value="assists">Asist</option></select>
   <ol>{leaders.slice(0,25).map(x=><li key={x.playerId}><button className="text-button" onClick={()=>onPlayer(x.playerId)}>{c.players.find(p=>p.id===x.playerId)?.name??"Futbolcu"}</button> · {x.goals} gol · {x.assists} asist</li>)}</ol>
   {!!c.tournaments?.length&&<><h2>Kupalar ve play-off</h2>
     <p className="muted">Kupa ve yükselme formatları oyun içi organizasyon kurallarıdır.</p>
     {c.tournaments.map(t=><p key={t.id}>{t.name} · {t.winner===undefined?"Sürüyor":c.clubs.find(x=>x.id===t.winner)?.name}</p>)}</>}
   <h2>Şampiyonluk arşivi</h2>{!(c.seasonArchive??[]).length&&<p>Henüz tamamlanmış sezon yok.</p>}
   {(c.seasonArchive??[]).slice().reverse().map(archive=><details key={archive.season}>
     <summary>{archive.season}/{archive.season+1}</summary>
     {archive.awards?.map(award=><p key={award.title}>{award.title} · <button className="text-button" onClick={()=>onPlayer(award.playerId)}>{c.players.find(x=>x.id===award.playerId)?.name??"Futbolcu"}</button></p>)}
     {!!archive.coachingChanges?.length&&<p>Teknik direktör değişikliği: {archive.coachingChanges.map(id=>c.clubs.find(club=>club.id===id)?.name).filter(Boolean).join(", ")}</p>}
     {archive.champions.map(winner=><p key={winner.competition}>{winner.competition} · <button className="text-button" onClick={()=>onClub(winner.clubId)}>{c.clubs.find(x=>x.id===winner.clubId)?.name}</button></p>)}
   </details>)}
 </section>;
}


export function MatchReport({c,match,onPlayer}:{c:Career;match:Match;onPlayer:(id:number)=>void}){
 const [open,setOpen]=useState(false);
 const report=match.report;
 if(!report)return null;
 if(!open)return <details className="match-report" onToggle={e=>setOpen(e.currentTarget.open)}><summary>Maç raporunu aç</summary></details>;
 const names=new Map(c.players.map(p=>[p.id,p.name]));
 const ratings=Object.entries(report.minutes??{}).map(([id,minutes])=>({
   id:+id,minutes,value:performance(report.players[+id],minutes)
 })).sort((a,b)=>b.value-a.value);
 const labels={goal:"Gol",penalty:"Penaltı golü",yellow:"Sarı kart",red:"Kırmızı kart",injury:"Sakatlık",offside:"Ofsayt",save:"Kurtarış",corner:"Korner",freeKick:"Frikik",header:"Kafa vuruşu",var:"VAR"};
 return <details className="match-report" open={open} onToggle={e=>setOpen(e.currentTarget.open)}><summary>Maç raporunu aç</summary>
   <div className="live-stats">{([["Şut",report.shots],["İsabet",report.target],["Pas",report.passes],["Faul",report.fouls],
     ["xG",report.xg.map(value=>value.toFixed(2))]] as const).map(([label,values])=>
     <div key={label}><b>{values[0]}</b><span>{label}</span><b>{values[1]}</b></div>)}</div>
   {ratings[0]&&<p>Maçın oyuncusu <button className="text-button" onClick={()=>onPlayer(ratings[0].id)}>{names.get(ratings[0].id)}</button> · {ratings[0].value.toFixed(1)}</p>}
   <ol>{report.timeline.map((event,index)=><li key={index}>{event.minute}′ · {labels[event.kind]} · {names.get(event.player)}
     {event.assist===undefined?"":` · Asist ${names.get(event.assist)??""}`}</li>)}</ol>
   <div className="tablewrap"><table><thead><tr><th>Oyuncu</th><th>Dakika</th><th>Puan</th></tr></thead>
     <tbody>{ratings.map(row=><tr key={row.id}><td><button className="text-button" onClick={()=>onPlayer(row.id)}>{names.get(row.id)}</button></td>
     <td>{row.minutes}</td><td>{row.value.toFixed(1)}</td></tr>)}</tbody></table></div>
 </details>;
}
