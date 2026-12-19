import {useMemo,useState} from "react";
import {acceptOffer,declineOffer,holdPress,leaveNationalTeam,pressAvailable,pressQuestionsFor,requestFromBoard,sellSeasonTickets,skipPress,updateInbox,boardOverview} from "./careerActions";
import type {PressKind} from "./careerActions";
import {inboxCategories,pendingItems,sortInbox} from "./inbox";
import type {InboxCategory,InboxItem} from "./inbox";
import {boardRequestKinds,categoryLabels,expenseCategories,incomeCategories,monthlyReports,reportSeasons,seasonReport,wageBill} from "./finance";
import type {BoardRequestKind,FinanceSummary} from "./finance";
import {satisfactionLabel} from "./fans";
import {confidenceLabel} from "./board";
import {emptyRecord,profileStats} from "./managerCareer";
import {acceptJob,management,resign} from "./management";
import type {ManagedCareer} from "./management";
import type {NewsCategory} from "./world";

const money=(v:number)=>v.toLocaleString("tr-TR")+" €";
type Apply=(action:()=>ManagedCareer)=>void;
interface Props {c:ManagedCareer;busy:boolean;apply:Apply}

function Meter({label,value,hint}:{label:string;value:number;hint?:string}){
 return <span title={hint}>{label}<b>{value}/100</b><progress max={100} value={value}/>{hint&&<small className="muted">{hint}</small>}</span>;
}

function OfferActions({c,busy,apply,id}:Props&{id:string}){
 return <span className="offer-actions">
  <button disabled={busy} onClick={()=>{if(confirm("Teklif kabul edilsin mi?"))apply(()=>acceptOffer(c,id));}}>Kabul et</button>
  <button disabled={busy} onClick={()=>apply(()=>declineOffer(c,id))}>Reddet</button>
 </span>;
}

/* ---------------- Gelen kutusu ---------------- */
export function InboxView({c,busy,apply}:Props){
 const m=management(c);
 const [cat,setCat]=useState<InboxCategory|"">("");
 const [show,setShow]=useState<"tümü"|"okunmamış"|"arşiv">("tümü");
 const pending=useMemo(()=>pendingItems(m.inbox,m.news,c.season,c.week),[m.inbox,m.news,c.season,c.week]);
 const all=useMemo(()=>sortInbox([...pending,...(m.inbox??[])]),[pending,m.inbox]);
 const list=all.filter(i=>(!cat||i.cat===cat)&&(show==="arşiv"?i.archived:!i.archived)&&(show!=="okunmamış"||!i.read)).slice(0,150);
 const unread=all.filter(i=>!i.read&&!i.archived).length;
 const critical=all.filter(i=>i.priority===2&&!i.read&&!i.archived);
 const offers=m.careerOffers??[];
 const name=(id:number)=>c.clubs.find(x=>x.id===id)?.name??"";
 const patch=(ids:string[],p:Partial<InboxItem>)=>apply(()=>updateInbox(c,ids,p));
 return <div className="inbox">
  <div className="training-meters">
   <span>Okunmamış<b>{unread}</b></span><span>Karar bekleyen<b>{critical.length+offers.length+(m.unemployed?1:0)}</b></span>
   <span>Toplam<b>{all.length}</b></span>
  </div>
  {(m.unemployed||offers.length>0)&&<section className="critical-box">
   <h2>Karar bekleyenler</h2>
   {m.unemployed&&<>{(m.jobOffers??[]).map(id=><div className="request" key={id}><span><b>İş teklifi</b> · {name(id)}</span>
    <button disabled={busy} onClick={()=>apply(()=>acceptJob(c,id))}>İşi kabul et</button></div>)}
    {!(m.jobOffers??[]).length&&<p className="muted">Şu an iş teklifi yok.</p>}</>}
   {offers.map(o=><div className="request" key={o.id}><span><b>{o.kind==="kulüp"?"Kulüp teklifi":o.kind==="milli"?"Milli takım teklifi":"Sözleşme teklifi"}</b> · {o.text} · Haftalık {money(o.wage)} · Son {Math.max(0,o.expires-(m.financeWeek??0))} hafta</span>
    <OfferActions c={c} busy={busy} apply={apply} id={o.id}/></div>)}
  </section>}
  <div className="deal-grid inbox-filters">
   <label>Kategori<select value={cat} onChange={e=>setCat(e.target.value as InboxCategory|"")}><option value="">Tümü</option>{inboxCategories.map(x=><option key={x}>{x}</option>)}</select></label>
   <label>Göster<select value={show} onChange={e=>setShow(e.target.value as typeof show)}><option value="tümü">Gelen kutusu</option><option value="okunmamış">Yalnızca okunmamış</option><option value="arşiv">Arşiv</option></select></label>
   <button disabled={busy||!unread} onClick={()=>patch(all.filter(i=>!i.read&&!i.archived&&(!cat||i.cat===cat)).map(i=>i.id),{read:true})}>Tümünü okundu say</button>
  </div>
  {list.length?list.map(i=><div key={i.id} className={`inbox-item${i.read?"":" unread"}${i.priority===2?" critical":i.priority===1?" important":""}`}>
   <span className="inbox-meta"><b className="tag">{i.cat}</b>{i.priority===2&&<b className="tag bad">Karar</b>}{i.priority===1&&<b className="tag warn">Önemli</b>}<small className="muted">{i.season}/{i.season+1} · {i.week+1}. hafta</small></span>
   <span className="inbox-text">{i.text}</span>
   <span className="offer-actions">
    <button className="text-button" disabled={busy} onClick={()=>patch([i.id],{read:!i.read})}>{i.read?"Okunmadı yap":"Okundu"}</button>
    <button className="text-button" disabled={busy} onClick={()=>patch([i.id],{archived:!i.archived,read:true})}>{i.archived?"Arşivden çıkar":"Arşivle"}</button>
   </span>
  </div>):<p className="muted">Bu filtrede mesaj yok.</p>}
 </div>;
}

/* ---------------- Basın, taraftar, haberler ---------------- */
function PressPanel({c,busy,apply,kind}:Props&{kind:PressKind}){
 const available=pressAvailable(c,kind);
 const questions=useMemo(()=>available?pressQuestionsFor(c,kind):[],[c,kind,available]);
 const [answers,setAnswers]=useState<Record<string,string>>({});
 if(!available)return null;
 const complete=questions.every(q=>answers[q.id]);
 return <section className="press">
  <h2>{kind==="once"?"Maç öncesi basın toplantısı":"Maç sonrası basın toplantısı"}</h2>
  {questions.map(q=><fieldset key={q.id} className="press-q"><legend>{q.text}</legend>
   {q.answers.map(a=><label key={a.id} className="check press-a"><input type="radio" name={`${kind}-${q.id}`} checked={answers[q.id]===a.id}
    onChange={()=>setAnswers({...answers,[q.id]:a.id})}/> <span><b>{a.tone}:</b> {a.text}</span></label>)}
  </fieldset>)}
  <div className="deal-grid">
   <button disabled={busy||!complete} onClick={()=>{apply(()=>holdPress(c,kind,answers));setAnswers({});}}>Cevapları ver</button>
   <button disabled={busy} onClick={()=>apply(()=>skipPress(c,kind))}>Yardımcı antrenörü gönder</button>
  </div>
  <p className="muted">Cevaplar takım morali, taraftar, yönetim güveni, itibar ve basın baskısını küçük ölçüde etkiler. İlgili oyuncunun morali de değişebilir.</p>
 </section>;
}

const newsCats:NewsCategory[]=["Maç","Transfer","Sakatlık","Teknik direktör","Rekor","Basın","Taraftar"];
export function MediaView({c,busy,apply}:Props){
 const m=management(c);
 const f=m.fanState??{};
 const [cat,setCat]=useState<NewsCategory|"">("");
 const club=c.clubs.find(x=>x.id===c.clubId);
 const capacity=(club?.stadiumCapacity??15000)+(m.stadiumUpgrade??0)*2200;
 const news=(m.worldNews??[]).filter(n=>!cat||n.cat===cat).slice(0,120);
 const ticketsDone=f.seasonTicketSeason===c.season||m.seasonTickets===c.season;
 return <div className="media">
  {m.unemployed?<p className="muted">Bir kulüpte görevli değilsiniz; basın toplantısı yapılamaz.</p>:<>
   <PressPanel c={c} busy={busy} apply={apply} kind="sonra"/>
   <PressPanel c={c} busy={busy} apply={apply} kind="once"/>
   {!pressAvailable(c,"once")&&!pressAvailable(c,"sonra")&&<p className="muted">Bu hafta için basın toplantısı yapıldı veya planlanmış maç yok.</p>}
  </>}
  <h2>Taraftarlar</h2>
  <div className="training-meters">
   <Meter label="Memnuniyet" value={m.fans??65} hint={satisfactionLabel(m.fans??65)}/>
   <span>Tribün doluluğu<b>{f.occupancy!==undefined?`%${Math.round(f.occupancy*100)}`:"—"}</b><small className="muted">{f.attendance?`${f.attendance.toLocaleString("tr-TR")} / ${capacity.toLocaleString("tr-TR")} seyirci`:"Henüz iç saha maçı yok"}</small></span>
   <span>Kombine<b>{f.seasonTicketSeason===c.season?(f.seasonTickets??0).toLocaleString("tr-TR"):m.seasonTickets===c.season?"Satıldı":"Satılmadı"}</b></span>
   <span>Forma satışı (hafta)<b>{f.shirtWeek!==undefined?money(f.shirtWeek):"—"}</b><small className="muted">Sezon: {money(f.shirtSeasonId===c.season?f.shirtSeason??0:0)}</small></span>
   <span>Transfer heyecanı<b>{f.hype??0}/100</b></span>
   <span>Derbi beklentisi<b>{f.derby?`${f.derby}/100`:"Derbi yok"}</b></span>
  </div>
  {f.reaction&&<p className="request">{f.reaction}</p>}
  <button disabled={busy||m.unemployed||ticketsDone||c.week>c.fixtures.length/2} onClick={()=>apply(()=>sellSeasonTickets(c))}>Kombine satışını başlat</button>
  {!ticketsDone&&c.week<=c.fixtures.length/2&&<span className="muted"> Satış adedi taraftar memnuniyetine ve itibara bağlıdır; geç başlatılan satışta gelir kalan maçlara göre düşer.</span>}
  <h2>Haberler</h2>
  <label>Kategori <select value={cat} onChange={e=>setCat(e.target.value as NewsCategory|"")}><option value="">Tümü</option>{newsCats.map(x=><option key={x}>{x}</option>)}</select></label>
  {news.length?<div className="news-feed">{news.map((n,i)=><div className="match" key={i}><span><b className="tag">{n.cat}</b> {n.text}</span><small className="muted">{n.season}/{n.season+1} · {n.week+1}. hafta</small></div>)}</div>
   :<p className="muted">Henüz haber yok. Haberler hafta ilerledikçe oluşur.</p>}
  {(m.pressLog??[]).length>0&&<details><summary>Önceki basın toplantıları</summary>{m.pressLog!.map((p,i)=><div key={i} className="training-report">
   <b>{p.season}/{p.season+1} · {p.week+1}. hafta · {p.kind==="once"?"Maç öncesi":"Maç sonrası"}</b><ul>{p.lines.map((l,j)=><li key={j}>{l}</li>)}</ul></div>)}</details>}
 </div>;
}

/* ---------------- Yönetim kurulu ---------------- */
export function BoardView({c,busy,apply}:Props){
 const m=management(c);
 const o=boardOverview(c);
 const goals=m.boardState?.goals?.season===c.season?m.boardState.goals:undefined;
 const report=seasonReport(m.financeBook,c.season);
 const bill=wageBill(c,m);
 const budgetsActive=m.budgetSeason===c.season;
 if(m.unemployed)return <p className="muted">Bir kulüpte görevli değilsiniz.</p>;
 return <div className="board">
  <div className="training-meters">
   <Meter label="Yönetim güveni" value={o.board} hint={confidenceLabel(o.board)}/>
   <Meter label="Taraftar" value={o.fans} hint={satisfactionLabel(o.fans)}/>
   <Meter label="İtibar" value={o.reputation}/>
  </div>
  {m.boardState?.ultimatum!==undefined&&<p className="request bad-text">Yönetim uyarısı yürürlükte: {Math.max(0,m.boardState.ultimatum-(m.financeWeek??0))} hafta içinde güven 30'un üzerine çıkmazsa göreviniz sona erecek.</p>}
  <h2>Sezon hedefleri</h2>
  <div className="report-grid">
   <div><dt>Lig hedefi</dt><dd>{o.objective.label} · şu an {o.position}. sıra {o.position<=o.objective.target?"✓":"✗"}</dd></div>
   {goals?.finance&&<div><dt>Finans</dt><dd>Sezonu kârla kapatmak · şu an {money(report.net)} {report.net>=0?"✓":"✗"}</dd></div>}
   {goals?.youth&&<div><dt>Genç oyuncular</dt><dd>21 yaş altına 1000 dakika · {m.boardState?.youthMinutes??0} dk {(m.boardState?.youthMinutes??0)>=1000?"✓":""}</dd></div>}
   {!goals&&<div><dt>Ek hedefler</dt><dd className="muted">Bütçe ve ek hedefler ilk hafta ilerlediğinde belirlenir.</dd></div>}
  </div>
  <h2>Bütçeler</h2>
  {budgetsActive?<div className="report-grid">
   <div><dt>Kalan transfer bütçesi</dt><dd>{money(m.transferBudget??0)}</dd></div>
   <div><dt>Haftalık maaş bütçesi</dt><dd>{money(m.wageBudget??0)}</dd></div>
   <div><dt>Mevcut maaş yükü</dt><dd className={bill>(m.wageBudget??0)?"bad-text":""}>{money(bill)} ({Math.round(bill/Math.max(1,m.wageBudget??1)*100)}%)</dd></div>
   <div><dt>Kulüp kasası</dt><dd>{money(c.clubs.find(x=>x.id===c.clubId)!.budget)}</dd></div>
  </div>:<p className="muted">Yönetim bu sezonun bütçelerini ilk hafta ilerlediğinde açıklar. O zamana kadar yalnızca kulüp kasası sınır oluşturur.</p>}
  <p className="muted">Oyuncu satışlarından gelen bonservisin yarısı transfer bütçesine eklenir.</p>
  <h2>Yönetimden talep</h2>
  {(Object.keys(boardRequestKinds) as BoardRequestKind[]).map(k=>{
   const used=m.boardRequests?.[k]===c.season, project=(m.boardProjects??[]).find(p=>p.kind===k);
   return <div className="match" key={k}><span>{boardRequestKinds[k]}{project?` · süren proje: ${Math.max(0,project.done-(m.financeWeek??0))} hafta kaldı`:""}{used?" · bu sezon talep edildi":""}</span>
    <button disabled={busy||used||!!project} onClick={()=>apply(()=>requestFromBoard(c,k))}>Talep et</button></div>;
  })}
  <p className="muted">Her talep sezonda bir kez yapılabilir. Reddedilen talep yönetim güvenini 2 puan düşürür. Tesis: {m.trainingUpgrade??0}/4 · Stadyum: {m.stadiumUpgrade??0}/4.</p>
  {(m.reviews??[]).length>0&&<><h2>Geçmiş değerlendirmeler</h2>{m.reviews!.slice().reverse().map(r=><div className="match" key={r.season}>
   <span>{r.season}/{r.season+1} · {r.position}. sıra (hedef {r.label}) · {r.verdict}</span><b>{r.board}/100</b></div>)}</>}
 </div>;
}

/* ---------------- Teknik direktör kariyeri ---------------- */
export function ManagerProfile({c,busy,apply}:Props){
 const m=management(c);
 const r=m.career??emptyRecord(c);
 const s=profileStats(r);
 const name=(id:number)=>c.clubs.find(x=>x.id===id)?.name??"";
 return <div className="manager-profile">
  <div className="training-meters">
   <span>Teknik direktör<b>{c.manager}</b><small className="muted">{m.unemployed?"Boşta":name(c.clubId)}{m.nationalTeam?` · ${m.nationalTeam.country} milli takımı`:""}</small></span>
   <Meter label="İtibar" value={m.reputation??30}/>
   <span>Maç<b>{r.p}</b><small className="muted">{r.w}G {r.d}B {r.l}M</small></span>
   <span>Galibiyet yüzdesi<b>%{s.pct}</b></span>
   <span>Gol<b>{r.gf}–{r.ga}</b></span>
  </div>
  <div className="report-grid">
   <div><dt>Favori taktik</dt><dd>{s.favorite??"—"}</dd></div>
   <div><dt>En farklı galibiyet</dt><dd>{r.biggestWin?`${r.biggestWin.gf}-${r.biggestWin.ga} · ${r.biggestWin.opponent} (${r.biggestWin.season})`:"—"}</dd></div>
   <div><dt>En farklı mağlubiyet</dt><dd>{r.biggestLoss?`${r.biggestLoss.gf}-${r.biggestLoss.ga} · ${r.biggestLoss.opponent} (${r.biggestLoss.season})`:"—"}</dd></div>
   <div><dt>Derbi performansı</dt><dd>{r.derby.p?`${r.derby.p} maç · ${r.derby.w}G ${r.derby.d}B ${r.derby.l}M (%${s.derbyPct})`:"Henüz derbi yok"}</dd></div>
   <div><dt>Sözleşme</dt><dd>{m.managerContract?`${money(m.managerContract.wage)}/hafta · ${m.managerContract.until} sezonu sonuna kadar`:"İlk hafta belirlenir"}</dd></div>
   <div><dt>Kariyer kazancı</dt><dd>{money(m.managerEarnings??0)}</dd></div>
  </div>
  {r.backfilled&&<p className="muted">Bu kayıttaki istatistikler Aşama 5 öncesinde başlayan kariyer için mevcut sezonun oynanmış maçlarından hesaplandı; önceki sezonların maç ayrıntısı bulunmuyor.</p>}
  <h2>Kupalar</h2>
  {r.trophies.length?r.trophies.map((t,i)=><div className="match" key={i}><span>🏆 {t.competition}</span><b>{t.season}/{t.season+1} · {t.club}</b></div>):<p className="muted">Henüz kupa yok.</p>}
  <h2>Kariyer geçmişi</h2>
  <div className="tablewrap"><table><thead><tr><th>Kulüp</th><th>Dönem</th><th>Maç</th><th>G</th><th>B</th><th>M</th><th>Ayrılış</th></tr></thead>
   <tbody>{r.history.slice().reverse().map((h,i)=><tr key={i}><td>{h.club}</td><td>{h.from}–{h.to??"…"}</td><td>{h.p}</td><td>{h.w}</td><td>{h.d}</td><td>{h.l}</td><td>{h.left??"Görevde"}</td></tr>)}</tbody></table></div>
  {(m.reviews??[]).length>0&&<><h2>Sezon sonuçları</h2>{m.reviews!.slice().reverse().map(x=><div className="match" key={x.season}><span>{x.season}/{x.season+1} · {x.position}. sıra · {x.verdict}</span></div>)}</>}
  <h2>Görev</h2>
  <div className="deal-grid">
   <button disabled={busy||m.unemployed} onClick={()=>{if(confirm("Mevcut teknik direktörlük görevinden istifa edilsin mi? Bu işlem geri alınamaz."))apply(()=>resign(c));}}>Kulüpten istifa et</button>
   {m.nationalTeam&&<button disabled={busy} onClick={()=>{if(confirm("Milli takım görevinden ayrılınsın mı?"))apply(()=>leaveNationalTeam(c));}}>Milli takım görevinden ayrıl</button>}
  </div>
  {m.nationalTeam&&<p className="muted">Milli takım görevi itibar ve ek gelir sağlar; milli maçlar bu sürümde ayrıca oynanmaz.</p>}
 </div>;
}

/* ---------------- Finans raporları ---------------- */
function SummaryTable({s}:{s:FinanceSummary}){
 return <div className="finance-summary">
  <table><thead><tr><th>Gelir</th><th>Tutar</th></tr></thead><tbody>
   {(Object.keys(incomeCategories) as (keyof typeof incomeCategories)[]).filter(k=>s.income[k]).map(k=><tr key={k}><td>{categoryLabels[k]}</td><td>{money(s.income[k]!)}</td></tr>)}
   <tr><th>Toplam</th><th className="good-text">{money(s.totalIncome)}</th></tr></tbody></table>
  <table><thead><tr><th>Gider</th><th>Tutar</th></tr></thead><tbody>
   {(Object.keys(expenseCategories) as (keyof typeof expenseCategories)[]).filter(k=>s.expense[k]).map(k=><tr key={k}><td>{categoryLabels[k]}</td><td>{money(s.expense[k]!)}</td></tr>)}
   <tr><th>Toplam</th><th className="bad-text">{money(s.totalExpense)}</th></tr></tbody></table>
  <p><b>Net: <span className={s.net>=0?"good-text":"bad-text"}>{money(s.net)}</span></b></p>
 </div>;
}
export function FinanceReports({c}:{c:ManagedCareer}){
 const m=management(c);
 const seasons=reportSeasons(m.financeBook);
 const months=monthlyReports(m.financeBook);
 const [season,setSeason]=useState<number|undefined>(seasons[0]);
 const [month,setMonth]=useState<string|undefined>(months[0]?.key);
 const sel=season??seasons[0], selMonth=months.find(x=>x.key===(month??months[0]?.key));
 if(!seasons.length)return <p className="muted">Finans raporları ilk haftadan itibaren oluşur. Aşama 5 öncesi hareketler raporlara dahil değildir.</p>;
 return <div className="finance-reports">
  <h2>Yıllık rapor</h2>
  <label>Sezon <select value={sel} onChange={e=>setSeason(+e.target.value)}>{seasons.map(s=><option key={s} value={s}>{s}/{s+1}</option>)}</select></label>
  <SummaryTable s={seasonReport(m.financeBook,sel)}/>
  <h2>Aylık rapor</h2>
  <div className="tablewrap"><table><thead><tr><th>Ay</th><th>Gelir</th><th>Gider</th><th>Net</th></tr></thead>
   <tbody>{months.slice(0,24).map(x=><tr key={x.key} className={x.key===selMonth?.key?"selected":""} onClick={()=>setMonth(x.key)} style={{cursor:"pointer"}}>
    <td>{x.label}</td><td>{money(x.totalIncome)}</td><td>{money(x.totalExpense)}</td><td className={x.net>=0?"good-text":"bad-text"}>{money(x.net)}</td></tr>)}</tbody></table></div>
  {selMonth&&<><h3>{selMonth.label} ayrıntısı</h3><SummaryTable s={selMonth}/></>}
 </div>;
}
