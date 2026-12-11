import {attributesFor,descriptions,evidenceLevel,ratingBand,stars,weeklyWage} from "./playerRatings";
import type {Attribute,PerformanceEvidence} from "./playerRatings";
import {useState} from "react";
import {recentForm,seasonLeaders,standings} from "./engine";
import type {Career,Club,Match,Player} from "./engine";
import {performance} from "./liveMatch";
import {management} from "./management";

const money=(v:number)=>v.toLocaleString("tr-TR")+" €";

export function RatingStars({value}:{value:number}){
 const count=stars(value);
 return <span className="rating-stars" aria-label={`${value}/99 · ${count}/5 yıldız`}>
   <span aria-hidden="true">{"★".repeat(count)}{"☆".repeat(5-count)}</span> <b>{value}</b>
 </span>;
}

export function AttributeTable({first,second}:{first:Player;second?:Player}){
 const a=attributesFor(first),b=second?attributesFor(second):undefined;
 return <div className="tablewrap"><table className="attribute-table">
   <thead><tr><th>Oyun içi değerlendirme</th><th>{first.name}</th>{second&&<th>{second.name}</th>}</tr></thead>
   <tbody>
    <tr><th scope="row">Genel güç</th><td><RatingStars value={first.ability}/></td>{second&&<td><RatingStars value={second.ability}/></td>}</tr>
    <tr><th scope="row">Gelişim potansiyeli</th><td><RatingStars value={first.potential}/></td>{second&&<td><RatingStars value={second.potential}/></td>}</tr>
    {(Object.entries(descriptions) as [Attribute,string][]).map(([key,label])=><tr key={key}>
      <th scope="row">{label}</th><td>{a[key]}</td>{b&&<td>{b[key]}</td>}
    </tr>)}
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

export function ComparePlayers({players,initialId}:{players:Player[];initialId?:number}){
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
   {left&&right&&left.id!==right.id?<AttributeTable first={left} second={right}/>:<p>İki farklı oyuncu seçin.</p>}
   <p className="muted">Gösterilen özellikler 1–99 ölçeğinde oyun içi değerlendirmelerdir.</p>
 </section>;
}

export function SquadView({players,onPlayer}:{players:Player[];onPlayer:(id:number)=>void}){
 const [query,setQuery]=useState(""),[position,setPosition]=useState("");
 const [order,setOrder]=useState<{key:"name"|"age"|"position"|"ability"|"potential"|"value";direction:number}>({key:"name",direction:1});
 const columns=[["name","Futbolcu"],["age","Yaş"],["position","Mevki"],["ability","Yetenek"],["potential","Potansiyel"],["value","Değer"]] as const;
 const rows=players.filter(p=>(!position||p.position===position)&&p.name.toLocaleLowerCase("tr").includes(query.toLocaleLowerCase("tr")))
   .sort((a,b)=>{
     const left=a[order.key],right=b[order.key];
     return order.direction*(typeof left==="number"?left-Number(right):left.localeCompare(String(right),"tr"));
   });
 return <section className="panel"><h1>Birinci takım</h1><div className="deal-grid">
   <label>Oyuncu ara<input value={query} onChange={e=>setQuery(e.target.value)}/></label>
   <label>Mevki<select value={position} onChange={e=>setPosition(e.target.value)}>
     <option value="">Tümü</option>{["KL","DF","OS","FV","?"].map(x=><option key={x}>{x}</option>)}
   </select></label></div>
   <div className="tablewrap"><table><thead><tr>{columns.map(([key,label])=><th key={key} aria-sort={order.key===key?(order.direction===1?"ascending":"descending"):"none"}>
     <button className="text-button" onClick={()=>setOrder({key,direction:order.key===key?-order.direction:1})}>{label} {order.key===key?(order.direction===1?"↑":"↓"):""}</button>
   </th>)}</tr></thead><tbody>{rows.map(p=><tr key={p.id}>
      <td><button className="text-button" onClick={()=>onPlayer(p.id)}>{p.name}</button></td><td>{p.age||"Bilinmiyor"}</td>
      <td>{p.position}</td><td><RatingStars value={p.ability}/></td><td><RatingStars value={p.potential}/></td><td>{money(p.value)}</td>
   </tr>)}</tbody></table></div></section>;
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
     {player.simulated&&<p>Oyun tarafından üretilen altyapı oyuncusu</p>}
     <dl><dt>Kulüp</dt><dd>{c.clubs.find(x=>x.id===player.clubId)?.name??(player.retired?"Emekli":"Serbest")}</dd>
       <dt>Yaş ve doğum tarihi</dt><dd>{player.age||"Bilinmiyor"} · {player.birthDate||"Bilinmiyor"}</dd>
       <dt>Forma numarası ve baskın ayak</dt><dd>{player.shirtNumber??"Bilinmiyor"} · {player.preferredFoot==="left"?"Sol":player.preferredFoot==="right"?"Sağ":player.preferredFoot==="both"?"İki ayak":"Bilinmiyor"}</dd>
       <dt>Milliyet ve mevki</dt><dd>{player.nationality||"Bilinmiyor"} · {player.position}</dd>
       {player.source&&<><dt>Futbol verisi kaynağı</dt><dd>{player.source}</dd></>}
       <dt>Değerlendirme düzeyi</dt><dd>{ratingBand(player.ability)}</dd>
       <dt>Son beş maç formu</dt><dd>{recentForm(c,player.id)?.toFixed(1)??"Henüz ölçülmedi"}</dd>
       <dt>Simülasyon değeri</dt><dd>{money(player.value)}</dd>
       {player.clubId===c.clubId&&<><dt>Kondisyon ve moral</dt><dd>{Math.round(m.fitness[player.id]??100)}% · {m.morale}/100</dd>
       <dt>Sözleşme</dt><dd>{money(m.contracts?.[player.id]?.wage??weeklyWage(player))}/hafta · {m.contracts?.[player.id]?.until??"Bitiş belirlenmedi"}</dd></>}
     </dl><p className="muted">Yetenek, özellikler, kondisyon, moral ve finans değerleri oyun içi simülasyondur.</p>
     <button onClick={()=>onCompare(player.id)}>Oyuncuyla karşılaştır</button>
     {!!player.formHistory?.length&&<figure><figcaption>Son maçlardaki performans</figcaption><svg viewBox="0 0 240 72" width="240" height="72" role="img"
       aria-label={`Performans sırası: ${player.formHistory.join(", ")}`}>
       <path d="M4 34H236 M4 66H236" stroke="currentColor" opacity=".25"/>
       <polyline fill="none" stroke="var(--club-accent,#7fdab8)" strokeWidth="3"
         points={player.formHistory.map((value,index)=>`${4+index*232/Math.max(1,player.formHistory!.length-1)},${66-(value-1)*6.4}`).join(" ")}/>
     </svg></figure>}
     <PlayerRadar player={player}/><AttributeTable first={player}/>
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
 const labels={goal:"Gol",penalty:"Penaltı golü",yellow:"Sarı kart",red:"Kırmızı kart",injury:"Sakatlık",offside:"Ofsayt",save:"Kurtarış",corner:"Korner",freeKick:"Frikik",header:"Kafa vuruşu"};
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
