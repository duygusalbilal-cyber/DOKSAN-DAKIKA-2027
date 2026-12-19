import {useState} from "react";
import {configure,management} from "./management";
import type {ManagedCareer} from "./management";
import {fullReport,knowledgeOf,taskKinds} from "./scouting";
import type {ScoutTask,TaskKind} from "./scouting";
import {transferInterest} from "./clubOperations";
import {askingPrice,wageDemand} from "./TransferCentre";
import {detailedList} from "./positions";

const money=(v:number)=>v.toLocaleString("tr-TR")+" €";

/** Scout ekibi: görev ver, bulunan oyuncuları ve ayrıntılı raporları gör. */
export default function ScoutView({c,busy,apply,onPlayer}:{c:ManagedCareer;busy:boolean;apply:(action:()=>ManagedCareer)=>void;onPlayer:(id:number)=>void}){
  const m=management(c);
  const week=m.financeWeek??0, level=m.staff?.scout??0;
  const [kind,setKind]=useState<TaskKind>("Genç yetenek");
  const [position,setPosition]=useState(""),[country,setCountry]=useState(""),[weeks,setWeeks]=useState(4),[open,setOpen]=useState<number>();
  const tasks=m.scoutTasks??[];
  const countries=[...new Set((c.leagues??[]).map(l=>l.countryId))].filter(Boolean);
  const add=()=>{
    const task:ScoutTask={id:Date.now()%1e9,kind,position:position||undefined,country:country||undefined,started:week,weeks,found:[]};
    apply(()=>configure(c,{scoutTasks:[...tasks,task]}));
  };
  const target=c.players.find(p=>p.id===open);
  const report=target?fullReport(c,m,target,askingPrice(c,target),transferInterest(c,m,target,wageDemand(c,target))):undefined;
  return <section className="scout-centre"><h2>Scout ekibi</h2>
    {!level&&<p className="bad-text">Scout görevleri için Finans → Teknik ekip bölümünden gözlemci işe alın.</p>}
    <p className="muted">Görevler her hafta kriterlere uyan oyuncuları bulur ve bilgi düzeyini artırır (görev başına haftalık 4.000 €). Bilgi düzeyi düşük oyuncuların yetenek ve potansiyeli aralık olarak gösterilir; kişilik ve güçlü/zayıf yönler yeterli gözlemden sonra görünür.</p>
    <div className="deal-grid">
      <label>Görev<select value={kind} onChange={e=>setKind(e.target.value as TaskKind)}>{taskKinds.map(k=><option key={k}>{k}</option>)}</select></label>
      <label>Mevki<select value={position} onChange={e=>setPosition(e.target.value)}><option value="">Tümü</option>{["KL","DF","OS","FV",...detailedList.filter(x=>x!=="KL")].map(x=><option key={x}>{x}</option>)}</select></label>
      <label>Ülke<select value={country} onChange={e=>setCountry(e.target.value)}><option value="">Tümü</option>{countries.map(x=><option key={x}>{x}</option>)}</select></label>
      <label>Süre<select value={weeks} onChange={e=>setWeeks(+e.target.value)}>{[2,4,6,8].map(w=><option key={w} value={w}>{w} hafta</option>)}</select></label>
      <button disabled={busy||!level||(kind==="Mevkiye göre"&&!position)||(kind==="Ülke veya lig"&&!country)} onClick={add}>Görevi başlat</button>
    </div>
    {tasks.map(t=>{const active=week<t.started+t.weeks;return <details key={t.id} open={active}><summary>{t.kind}{t.position?` · ${t.position}`:""}{t.country?` · ${t.country}`:""} — {active?`${t.started+t.weeks-week} hafta kaldı`:"tamamlandı"} · {t.found.length} oyuncu</summary>
      <div className="tablewrap"><table><thead><tr><th>Oyuncu</th><th>Kulüp</th><th>Yaş</th><th>Mevki</th><th>Bilgi</th><th/></tr></thead><tbody>
        {t.found.map(id=>{const p=c.players.find(x=>x.id===id);if(!p)return null;return <tr key={id}><td><button className="text-button" onClick={()=>onPlayer(id)}>{p.name}</button></td>
          <td>{c.clubs.find(x=>x.id===p.clubId)?.name??"Serbest"}</td><td>{p.age||"—"}</td><td>{p.position}</td><td>%{knowledgeOf(c,m,p)}</td>
          <td><button onClick={()=>setOpen(id)}>Rapor</button> <button disabled={busy||(m.scoutShortlist??[]).includes(id)} onClick={()=>apply(()=>configure(c,{scoutShortlist:[...(m.scoutShortlist??[]),id]}))}>İzleme listesine ekle</button></td></tr>;})}
      </tbody></table></div>
      <button disabled={busy} onClick={()=>{if(confirm("Görev ve bulunan oyuncu listesi silinsin mi?"))apply(()=>configure(c,{scoutTasks:tasks.filter(x=>x.id!==t.id)}));}}>Görevi sil</button>
    </details>;})}
    {target&&report&&<section className="scout-report"><h3>{target.name} · Scout raporu <button className="ghost" onClick={()=>setOpen(undefined)}>Kapat</button></h3>
      <dl className="report-grid">
        <dt>Mevcut yetenek</dt><dd>{report.current.exact?report.current.low:`${report.current.low}–${report.current.high}`}</dd>
        <dt>Tahmini potansiyel</dt><dd>{report.potential.exact?report.potential.low:`${report.potential.low}–${report.potential.high}`}</dd>
        <dt>Güçlü yönler</dt><dd>{report.strengths.join(", ")}</dd><dt>Zayıf yönler</dt><dd>{report.weaknesses.join(", ")}</dd>
        <dt>Mevki</dt><dd>{report.position}{report.alternatives.length?` · alternatif: ${report.alternatives.join(", ")}`:""}</dd>
        <dt>Taktik uyumu</dt><dd>{report.tacticalFit}</dd>
        <dt>Tahmini bonservis</dt><dd>{money(report.fee)}</dd><dt>Tahmini maaş</dt><dd>{money(report.wage)}/hafta</dd>
        <dt>Sakatlık geçmişi</dt><dd>{report.injuries}</dd><dt>Kişilik</dt><dd>{report.personality}</dd>
        <dt>Transfer isteği</dt><dd>{report.interest}</dd><dt>Rapor güvenilirliği</dt><dd>{report.reliability} (bilgi %{report.knowledge})</dd>
      </dl></section>}
  </section>;
}
