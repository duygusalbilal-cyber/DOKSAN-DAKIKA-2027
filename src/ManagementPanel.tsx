import {focuses,normalWeek} from "./development";
import type {Focus} from "./development";
import {clubAction,transferTerms,transferInterest,reserves,assignScout,scoutReport,requestQuote} from "./clubOperations";
import type {ContractTerms} from "./clubOperations";
import {weeklyWage} from "./playerRatings";
import {contractEnd} from "./calendar";
import {useState} from "react";
import {academyIntake,acceptJob,buy,configure,exerciseOption,hireStaff,invest,listForTransfer,management,promoteAcademy,renew,resign,sell,staffRoles,transferWindow} from "./management";
import type {ManagedCareer,StaffRole} from "./management";

const money=(value:number)=>value.toLocaleString("tr-TR")+" €";

export default function ManagementPanel({c,page,commit,busy,onPlayer}:{
 c:ManagedCareer;page:string;commit:(c:ManagedCareer)=>Promise<void>;busy:boolean;onPlayer:(id:number)=>void;
}){
 const m=management(c),squad=c.players.filter(p=>p.clubId===c.clubId);
 const [error,setError]=useState(""),[query,setQuery]=useState(""),[offer,setOffer]=useState("");
 const [wage,setWage]=useState(""),[years,setYears]=useState(2),[position,setPosition]=useState("");
 const [club,setClub]=useState(""),[offset,setOffset]=useState(0),[sort,setSort]=useState("name");
 const [terms,setTerms]=useState<ContractTerms>(()=>transferTerms());
 const [approach,setApproach]=useState(0),[talkPlayer,setTalkPlayer]=useState("");
 const shortlist=m.scoutShortlist??[];
 const [scout,setScout]=useState<number>();
 const [scoutWeeks,setScoutWeeks]=useState(2);
 function apply(action:()=>ManagedCareer){
   try{setError("");void commit(action());}
   catch(e){setError(e instanceof Error?e.message:String(e));}
 }
 function name(id:number){return c.clubs.find(x=>x.id===id)?.name??"Serbest";}
 const market=page==="Transfer"?c.players.filter(p=>!p.retired&&p.clubId!==c.clubId&&
   (!position||p.position===position)&&(!club||p.clubId===Number(club))&&
   p.name.toLocaleLowerCase("tr").includes(query.toLocaleLowerCase("tr")))
   .sort((a,b)=>sort==="value"?b.value-a.value:sort==="ability"?b.ability-a.ability:a.name.localeCompare(b.name,"tr")):[];
 const observed=c.players.find(p=>p.id===scout);
 const report=observed?scoutReport(m,observed):undefined;
 return <section className="panel"><h1>{page}</h1>
  {page==="Antrenman"&&<>
    <label>Program <select disabled={busy} value={m.training} onChange={e=>apply(()=>configure(c,{training:e.target.value}))}>
      {["Dengeli","Dinlenme","Gelişim"].map(x=><option key={x}>{x}</option>)}
    </select></label><p>Moral {m.morale}/100</p>
    <details><summary>Haftalık antrenman takvimi</summary><div className="deal-grid">
     {(m.trainingDays??normalWeek).map((focus,index)=><label key={index}>{["Pazartesi","Salı","Çarşamba","Perşembe","Cuma","Cumartesi","Pazar"][index]}
       <select disabled={busy} value={focus} onChange={e=>{
         const days=[...(m.trainingDays??normalWeek)];days[index]=e.target.value as Focus;
         apply(()=>configure(c,{trainingDays:days}));
       }}>{focuses.map(option=><option key={option}>{option}</option>)}</select>
     </label>)}
    </div></details>
    <div className="tablewrap"><table><thead><tr><th>Oyuncu</th><th>Kondisyon</th><th>Sağlık</th><th>Ceza</th><th>Bireysel çalışma</th></tr></thead>
      <tbody>{squad.map(p=><tr key={p.id}><td><button className="text-button" onClick={()=>onPlayer(p.id)}>{p.name}</button></td>
      <td>{Math.round(m.fitness[p.id]??100)}%</td><td>{m.injuries?.[p.id]?`${m.injuries[p.id]} hafta sakat`:"Sağlıklı"}</td>
      <td>{m.suspensions?.[p.id]??0}</td><td><select aria-label={p.name+" bireysel çalışma"} value={m.personalTraining?.[p.id]??""} disabled={busy} onChange={e=>{
         const individual={...m.personalTraining};if(e.target.value)individual[p.id]=e.target.value as Focus;else delete individual[p.id];
         apply(()=>configure(c,{personalTraining:individual}));
       }}><option value="">Takımla birlikte</option>{focuses.map(option=><option key={option}>{option}</option>)}</select></td></tr>)}</tbody></table></div>
  </>}
  {page==="Transfer"&&<>
    <p>Transfer dönemi {transferWindow(c)?"açık":"kapalı"}. Fiyatlar, teklifler ve gözlemci değerlendirmeleri oyun içi simülasyondur.</p>
    <div className="deal-grid">
      <label>Oyuncu ara<input value={query} onChange={e=>{setQuery(e.target.value);setOffset(0);}}/></label>
      <label>Mevki<select value={position} onChange={e=>{setPosition(e.target.value);setOffset(0);}}>
        <option value="">Tümü</option>{["KL","DF","OS","FV","?"].map(x=><option key={x}>{x}</option>)}
      </select></label>
      <label>Kulüp<select value={club} onChange={e=>{setClub(e.target.value);setOffset(0);}}>
        <option value="">Tümü</option><option value="-1">Serbest</option>{c.clubs.map(x=><option key={x.id} value={x.id}>{x.name}</option>)}
      </select></label>
      <label>Sırala<select value={sort} onChange={e=>{setSort(e.target.value);setOffset(0);}}>
        <option value="name">Ad</option><option value="ability">Yetenek</option><option value="value">Değer</option>
      </select></label>
      <label>Bonservis veya kira bedeli<input type="number" min="0" value={offer} onChange={e=>setOffer(e.target.value)} placeholder="Önerilen bedel"/></label>
      <label>Haftalık maaş<input type="number" min="0" value={wage} onChange={e=>setWage(e.target.value)}/></label>
      <label>Sözleşme yılı<input type="number" min="1" max="5" value={years} onChange={e=>setYears(+e.target.value)}/></label>
    </div>
    <details><summary>Sözleşme ve ödeme maddeleri</summary><div className="deal-grid">
      {([["agentFee","Menajer komisyonu"],["signing","İmza parası"],["goalBonus","Gol primi"],["release","Serbest kalma bedeli"],["installments","Bonservis taksiti (1–6)"],["buyObligation","Kiralama zorunlu alım bedeli"]] as const).map(([field,label])=>
        <label key={field}>{label}<input type="number" min={field==="installments"?1:0} max={field==="installments"?6:250000000} value={terms[field]}
          onChange={e=>setTerms({...terms,[field]:Number(e.target.value)})}/></label>)}
      <p>Ayrılmış taahhüt {money(reserves(m,c.clubId))}</p>
    </div></details>
    {!!m.rumors?.length&&<details><summary>Transfer söylentileri</summary>{m.rumors.map((rumor,index)=><p key={index}>{rumor}</p>)}</details>}
    {!!shortlist.length&&<details><summary>İzleme listesi ({shortlist.length})</summary>{shortlist.map(id=>{
      const p=c.players.find(x=>x.id===id);return p?<div className="match" key={id}><span>{p.name}</span><button onClick={()=>setScout(id)}>Raporu aç</button><button disabled={busy} onClick={()=>apply(()=>configure(c,{scoutShortlist:shortlist.filter(x=>x!==id)}))}>Kaldır</button></div>:null;
    })}</details>}
    {observed&&<section className="scout-report"><h2>{observed.name} · Gözlemci raporu</h2>
      <p>Mevki {observed.position} · Piyasa tahmini {money(observed.value)}</p>
      {report?.ready?<p>Potansiyel {report.low}–{report.high} · Rapor güveni %{report.confidence}</p>:
        <p>{report?"Rapor "+report.remaining+" hafta sonra hazır.":"Potansiyel için gözlem görevi başlatın."}</p>}
      <label>Bölge bilgisi<select value={m.scoutRegion??""} disabled={busy} onChange={e=>apply(()=>configure(c,{scoutRegion:e.target.value}))}>
        <option value="">Genel gözlem</option>{[...new Set(c.leagues?.map(league=>league.countryId))].map(code=><option key={code}>{code}</option>)}
      </select></label>
      <label>İzleme süresi<select value={scoutWeeks} onChange={e=>setScoutWeeks(+e.target.value)}>{[1,2,3,4].map(week=><option key={week} value={week}>{week} hafta</option>)}</select></label>
      <button disabled={busy||!(m.staff?.scout)||!!report&&!report.ready} onClick={()=>apply(()=>assignScout(c,m,observed.id,scoutWeeks))}>Gözlem görevi başlat</button>
      {observed.clubId>=0&&<button disabled={busy||!transferWindow(c)} onClick={()=>apply(()=>requestQuote(c,m,observed.id))}>Satıcıdan fiyat iste</button>}
      {m.transferQuotes?.[observed.id]&&<p>{(m.financeWeek??0)<m.transferQuotes[observed.id].expires?
        `Satıcı teklifi ${money(m.transferQuotes[observed.id].fee)} · ${m.transferQuotes[observed.id].expires-(m.financeWeek??0)} hafta geçerli`:
        "Satıcı teklifinin süresi doldu."}</p>}
      <p>Oyuncu ve menajerinin istek puanı {Math.round(transferInterest(c,m,observed,wage?+wage:weeklyWage(observed)))}/100.</p>
    </section>}
    <div className="tablewrap"><table><thead><tr><th>Oyuncu</th><th>Kulüp</th><th>Mevki</th><th>Değer</th><th>İşlem</th></tr></thead>
      <tbody>{market.slice(offset,offset+40).map(p=><tr key={p.id}>
      <td><button className="text-button" onClick={()=>onPlayer(p.id)}>{p.name}</button></td><td>{name(p.clubId)}</td><td>{p.position}</td><td>{money(p.value)}</td>
      <td><button disabled={busy} onClick={()=>{setScout(p.id);if(!shortlist.includes(p.id))apply(()=>configure(c,{scoutShortlist:[...shortlist,p.id]}));}}>Gözlemle</button>{" "}
        <button disabled={busy||!transferWindow(c)} onClick={()=>apply(()=>buy(c,p.id,offer?+offer:undefined,wage?+wage:undefined,years,false,terms))}>{p.clubId===-1?"Sözleşme teklif et":"Teklif ver"}</button>{" "}
        {p.clubId>=0&&<button disabled={busy||!transferWindow(c)} onClick={()=>apply(()=>buy(c,p.id,offer?+offer:undefined,wage?+wage:undefined,1,true,terms))}>Kirala</button>}</td></tr>)}</tbody>
    </table></div>
    <div className="pager"><button disabled={!offset} onClick={()=>setOffset(offset-40)}>Önceki</button> {market.length} futbolcu
      <button disabled={offset+40>=market.length} onClick={()=>setOffset(offset+40)}>Sonraki</button></div>
    <details><summary>Kadro ve transfer listesi</summary>{squad.map(p=><div className="match" key={p.id}>
      <span>{p.name}</span>{m.loans?.[p.id]?.obligation?<small>Zorunlu alım · {money(m.loans[p.id].obligation!)}</small>:m.loans?.[p.id]?<button disabled={busy||!transferWindow(c)} onClick={()=>apply(()=>exerciseOption(c,p.id))}>Opsiyonu kullan · {money(m.loans![p.id].option)}</button>:
      <><button disabled={busy} onClick={()=>apply(()=>listForTransfer(c,p.id))}>{m.listed?.includes(p.id)?"Listeden çıkar":"Transfer listesine al"}</button>
        {m.listed?.includes(p.id)&&<button disabled={busy||!transferWindow(c)} onClick={()=>apply(()=>sell(c,p.id))}>Alıcıya sat</button>}</>}
    </div>)}</details>
    <details><summary>Transfer geçmişi</summary>{m.transferHistory?.map((row,i)=><div className="match" key={i}>
      <span>{row.season} · {row.player} · {name(row.from)} → {name(row.to)} · {row.kind}</span><b>{money(row.fee)}</b>
    </div>)}</details>
  </>}
  {page==="Finans"&&<>
    <p>Bakiye {money(c.clubs.find(x=>x.id===c.clubId)!.budget)} · Haftalık sponsor {money(m.sponsor??0)} · Oyun içi simülasyon</p>
    <button disabled={busy||!!m.sponsor} onClick={()=>apply(()=>configure(c,{sponsor:35000}))}>Simülasyon sponsoru ile anlaş</button>
    <div className="deal-grid">
     <button disabled={busy||m.seasonTickets===c.season} onClick={()=>apply(()=>clubAction(c,m,"kombine"))}>Kombine satışını aç</button>
     <button disabled={busy||(m.stadiumUpgrade??0)>=4} onClick={()=>apply(()=>clubAction(c,m,"stadyum"))}>Stadyumu geliştir · {m.stadiumUpgrade??0}/4</button>
     <button disabled={busy||(m.trainingUpgrade??0)>=4} onClick={()=>apply(()=>clubAction(c,m,"tesis"))}>Antrenman tesisini geliştir · {m.trainingUpgrade??0}/4</button>
    </div>
    <h2>Teknik ekip</h2>
    {(Object.keys(staffRoles) as StaffRole[]).map(role=><div className="match" key={role}>
      <span>{staffRoles[role]} · Seviye {m.staff?.[role]??0}/3 · {money((m.staff?.[role]??0)*1500)}/hafta</span>
      <button disabled={busy||(m.staff?.[role]??0)>=3} onClick={()=>apply(()=>hireStaff(c,role))}>Seviyeyi artır · {money(((m.staff?.[role]??0)+1)*60000)}</button>
    </div>)}
    <h2>Sözleşmeler</h2>{squad.map(p=><div className="match" key={p.id}>
      <span className={(m.contracts?.[p.id]?.until??99999)<=c.season+1?"bad-text":""}>{p.name} · {money(m.contracts?.[p.id]?.wage??weeklyWage(p))}/hafta · {m.contracts?.[p.id]?contractEnd(m.contracts[p.id].until):"Belirlenmedi"}
      {m.releaseClauses?.[p.id]? ` · Serbest kalma ${money(m.releaseClauses[p.id])}`:""}
      {m.goalBonuses?.[p.id]? ` · Gol primi ${money(m.goalBonuses[p.id])}`:""}</span>
      <button disabled={busy||!!m.loans?.[p.id]} onClick={()=>apply(()=>renew(c,p.id,Math.round((m.contracts?.[p.id]?.wage??weeklyWage(p))*1.1),3))}>3 yıl uzat</button>
    </div>)}<h2>Finans hareketleri</h2>{m.ledger.map((line,i)=><div key={i} className="match"><span>{line.label}</span><b>{money(line.amount)}</b></div>)}
  </>}
  {page==="Altyapı"&&<>
    <p>Tesis seviyesi {m.facilities??1}/5. Bu ekrandaki gençler oyun tarafından üretilir.</p>
    <button disabled={busy||(m.facilities??1)>=5} onClick={()=>apply(()=>invest(c))}>Tesisi geliştir · {money((m.facilities??1)*350000)}</button>{" "}
    <button disabled={busy||m.intakeSeason===c.season} onClick={()=>apply(()=>academyIntake(c))}>Sezon seçmelerini yap</button>
    {(m.academy??[]).map(p=><div className="match" key={p.id}><span>{p.name} · {p.age} yaş · {p.position} · Yetenek {p.ability} · Potansiyel {p.potential}</span>
      <button disabled={busy} onClick={()=>apply(()=>promoteAcademy(c,p.id))}>A takıma al ve sözleşme imzala</button></div>)}
  </>}
  {page==="Haberler"&&<>
    <h2>Kulüp görüşmeleri ve oyun içi basın</h2>
    <button disabled={busy||m.unemployed} onClick={()=>{if(confirm("Mevcut teknik direktörlük görevinden istifa edilsin mi?"))apply(()=>resign(c));}}>İstifa et</button>
    <p>Yönetim güveni {m.board??65}/100 · Taraftar {m.fans??65}/100 · Takım içi baskı {m.pressure??25}/100</p>
    <div className="deal-grid">
      <label>Yaklaşım<select value={approach} onChange={e=>setApproach(+e.target.value)}><option value={0}>Sakin ve destekleyici</option><option value={1}>Yüksek beklenti</option></select></label>
      <button disabled={busy||m.meetingWeek===(m.financeWeek??0)} onClick={()=>apply(()=>clubAction(c,m,"basın",approach))}>Basın toplantısı</button>
      <button disabled={busy||m.meetingWeek===(m.financeWeek??0)} onClick={()=>apply(()=>clubAction(c,m,"konuşma",approach))}>Soyunma odası konuşması</button>
      <label>Oyuncu<select value={talkPlayer} onChange={e=>setTalkPlayer(e.target.value)}><option value="">Seç</option>{squad.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select></label>
      <button disabled={busy||talkPlayer===""||m.meetingWeek===(m.financeWeek??0)} onClick={()=>apply(()=>clubAction(c,m,"görüşme",approach,+talkPlayer))}>Oyuncuyla görüş</button>
    </div>
    {m.unemployed&&<><h2>İş teklifleri</h2>{m.jobOffers?.map(id=>
      <div className="match" key={id}><span>{name(id)}</span><button disabled={busy} onClick={()=>apply(()=>acceptJob(c,id))}>İşi kabul et</button></div>)}</>}
    {m.news.length?m.news.map((item,i)=><p key={i}>{item}</p>):<p>Henüz haber yok.</p>}</>}
  <p role="alert">{error}</p>
 </section>;
}
