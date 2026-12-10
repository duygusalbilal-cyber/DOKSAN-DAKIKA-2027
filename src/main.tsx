import CyberTactics from "./CyberTactics";
import "./cyber.css";
import MatchCentre from "./MatchCentre";
import ManagementPanel from "./ManagementPanel";
import {advance} from "./management";
import RealCareerSetup from "./RealCareerSetup";
import type {RealCareer} from "./realCareer";
import {backupCareer} from "./storage";
import DatabaseEditor from "./DatabaseEditor";
import "./database.css";
import React,{useEffect,useState} from "react";
import {createRoot} from "react-dom/client";
import {
  createWorld,newCareer,playWeek,standings,nextSeason
} from "./engine";
import type {Career} from "./engine";
import {saveCareer,loadCareer} from "./storage";
import "./style.css";

const world=createWorld();
const money=(v:number)=>new Intl.NumberFormat("tr-TR",{
  style:"currency",currency:"EUR",maximumFractionDigits:0
}).format(v);

function App(){
  const [realSetup,setRealSetup]=useState(false);
  const [career,setCareer]=useState<Career|null>(null);
  const [loading,setLoading]=useState(true);
  const [manager,setManager]=useState("");
  const [clubId,setClubId]=useState(0);
  const [page,setPage]=useState("Merkez");
  const [status,setStatus]=useState("");
  const [busy,setBusy]=useState(false);

  useEffect(()=>{
    loadCareer().then(setCareer)
      .catch(()=>setStatus("Kayıt okunamadı."))
      .finally(()=>setLoading(false));
  },[]);

  async function commit(c:Career){
    setBusy(true);
    try{
      await saveCareer(c);
      setCareer(c);
      setStatus("Kariyer kaydedildi.");
    }catch{
      setStatus("Kayıt başarısız. Tekrar deneyin.");
    }finally{setBusy(false);}
  }

  if(loading)return <main>Oyun yükleniyor...</main>;

  if(realSetup)return <RealCareerSetup
    busy={busy}
    onBack={()=>setRealSetup(false)}
    onStart={async next=>{
      setBusy(true);
      try{
        if(career)await backupCareer(career);
        await saveCareer(next);
        setCareer(next);
        setPage("Merkez");
        setStatus("Yeni kariyer kaydedildi.");
        setRealSetup(false);
      }finally{setBusy(false);}
    }}/>;

  if(!career)return <div className="welcome">
    <div className="start panel">
      <div className="logo">90′</div>
      <small>YENİ NESİL FUTBOL SİMÜLASYONU</small>
      <h1>DOKSAN DAKİKA <em>2027</em></h1>
      <p>Futbol sahada oynanır. Tarih kulübede yazılır.</p>
      <h2>Yeni kariyer</h2>
      <button onClick={()=>setRealSetup(true)}>
        Gercek futbol kariyeri
      </button>
      <p className="muted">Kurgusal deneme kariyeri</p>
      <label>Teknik direktör adı</label>
      <input value={manager} maxLength={60}
        onChange={e=>setManager(e.target.value)}
        placeholder="Adınız ve soyadınız"/>
      <label>Yöneteceğiniz kulüp</label>
      <select value={clubId} onChange={e=>setClubId(+e.target.value)}>
        {world.clubs.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}
      </select>
      <button disabled={!manager.trim()||busy}
        onClick={()=>commit(newCareer(manager,clubId))}>
        Kariyer oluştur
      </button>
      <p className="muted">{status}</p>
    </div>
  </div>;

  const c=career;
  const real=c as Partial<RealCareer>;
  const leagueTitle=real.databaseMode==="real"
    ?real.leagueName:"Türkiye Ulusal Ligi";
  const club=c.clubs.find(x=>x.id===c.clubId)!;
  const table=standings(c);
  const rank=table.findIndex(x=>x.id===c.clubId)+1;
  const squad=c.players.filter(p=>p.clubId===c.clubId);
  const current=c.fixtures[c.week]?.find(m=>
    m.home===c.clubId||m.away===c.clubId);
  const name=(id:number)=>c.clubs.find(x=>x.id===id)!.name;

  return <div className="shell">
    <aside>
      <div className="brand"><b>90′</b><span>DOKSAN DAKİKA<br/>2027</span></div>
      <div className="club"><span style={{color:club.color}}>◆</span> {club.name}</div>
      <small>YÖNETİM MERKEZİ</small>
      {["Merkez","Kadro","Puan Durumu","Fikstür","Kulüp","Taktik","Antrenman","Transfer","Finans","Haberler","Maç Merkezi","Veritabanı"].map(p=>
        <button key={p} className={page===p?"nav active":"nav"}
          onClick={()=>setPage(p)}>{p}</button>
      )}
      <button className="nav" disabled={busy}
        onClick={()=>setRealSetup(true)}>
        Yeni gercek kariyer
      </button>
      <div className="version">Geliştirme sürümü 0.5.0</div>
    </aside>

    <main>
      <header>
        <div><small>TEKNİK DİREKTÖR</small><h2>{c.manager}</h2></div>
        <div className="headerRight">
          <span>{c.season}/{c.season+1} · Hafta {Math.min(c.week+1,c.fixtures.length)}</span>
          <button disabled={busy} onClick={()=>{try{void commit(c.week===c.fixtures.length?nextSeason(c):advance(c));}catch(e){setStatus(String(e));}}}>{c.week===c.fixtures.length?"Yeni sezon":"Haftayı oyna"} →</button>
        </div>
      </header>
      <div className="status" role="status">{status}</div>
      {page==="Taktik"&&<CyberTactics c={c} commit={commit} busy={busy} onMatch={()=>setPage("Maç Merkezi")}/>}
      {["Antrenman","Transfer","Finans","Haberler"].includes(page)&&<ManagementPanel c={c} page={page} commit={commit} busy={busy}/>}
      {page==="Maç Merkezi"&&<MatchCentre key={`${c.season}-${c.week}`} c={c} commit={commit} busy={busy}/>}
      {page==="Veritabanı"&&<DatabaseEditor/>}
      {page==="Merkez"&&<>
        <section className="hero">
          <small>KARİYER MERKEZİ</small>
          <h1>Zaferin ilk adımı<br/> <em>kulübede başlar.</em></h1>
          <p>{club.name} yönetim paneline hoş geldiniz.</p>
        </section>
        <div className="stats">
          {[
            ["Lig sırası",rank+"."],
            ["Transfer bütçesi",money(club.budget)],
            ["Kadro",squad.length+" oyuncu"],
            ["Oynanan hafta",c.week+"/"+c.fixtures.length]
          ].map(([label,value])=><div className="panel" key={label}>
            <small>{label}</small><h2>{value}</h2>
          </div>)}
        </div>
        <section className="panel">
          <small>SIRADAKİ KARŞILAŞMA</small>
          {current?<h2>{name(current.home)} — {name(current.away)}</h2>
            :<h2>{c.week>=c.fixtures.length?"Sezon tamamlandı":"Bay hafta"}</h2>}
        </section>
        <section className="panel">
          <h2>Son hafta sonuçları</h2>
          {c.week===0?<p>Henüz maç oynanmadı.</p>:
            c.fixtures[c.week-1].map(m=><div className="match" key={m.home}>
              <span>{name(m.home)}</span>
              <b>{m.hg} - {m.ag}</b>
              <span>{name(m.away)}</span>
            </div>)}
        </section>
      </>}

      {page==="Kadro"&&<section className="panel">
        <h1>Birinci takım</h1>
        <div className="tablewrap"><table>
          <thead><tr>{["Futbolcu","Yaş","Mevki","Yetenek","Potansiyel","Değer"].map(x=>
            <th key={x}>{x}</th>)}</tr></thead>
          <tbody>{squad.map(p=><tr key={p.id}>
            <td>{p.name}</td><td>{p.age}</td><td>{p.position}</td>
            <td className="green">{p.ability}</td><td>{p.potential}</td>
            <td>{money(p.value)}</td>
          </tr>)}</tbody>
        </table></div>
      </section>}

      {page==="Puan Durumu"&&<section className="panel">
        <h1>{leagueTitle}</h1>
        <div className="tablewrap"><table>
          <thead><tr>{["#","Kulüp","O","G","B","M","AV","P"].map(x=>
            <th key={x}>{x}</th>)}</tr></thead>
          <tbody>{table.map((t,i)=><tr key={t.id}
            className={t.id===c.clubId?"selected":""}>
            <td>{i+1}</td><td>{t.name}</td><td>{t.p}</td>
            <td>{t.w}</td><td>{t.d}</td><td>{t.l}</td>
            <td>{t.gf-t.ga}</td><td><b>{t.pts}</b></td>
          </tr>)}</tbody>
        </table></div>
      </section>}

      {page==="Fikstür"&&<section className="panel">
        <h1>Sezon fikstürü</h1>
        {c.fixtures.map((round,i)=>{
          const m=round.find(x=>x.home===c.clubId||x.away===c.clubId);
          if(!m)return <div className="match" key={i}>
            <small>{i+1}. hafta</small>
            <span>Bay hafta</span>
          </div>;
          return <div className="match" key={i}>
            <small>{i+1}. hafta</small>
            <span>{name(m.home)}</span>
            <b>{m.hg===undefined?"—":`${m.hg} - ${m.ag}`}</b>
            <span>{name(m.away)}</span>
          </div>;
        })}
      </section>}

      {page==="Kulüp"&&<section className="panel">
        <h1>{club.name}</h1>
        <p>Teknik direktör: {c.manager}</p>
        <p>Stadyum: {club.stadium||"Bilinmiyor"}</p><p>Başkan: {club.president||"Bilinmiyor"}</p><p>Kapasite: {club.stadiumCapacity??"Bilinmiyor"}</p>
        <p>Takım gücü: {club.strength}/100</p>
        <p>Transfer bütçesi: {money(club.budget)}</p>
        <p>Kadro değeri: {money(squad.reduce((s,p)=>s+p.value,0))}</p>
        <p className="muted">
          {real.databaseMode==="real"
            ?`${real.countryName} - ${real.leagueName}`
            :"Kurgusal kulup - Ulusal Lig"}
        </p>
      </section>}
    </main>
  </div>;
}

createRoot(document.getElementById("root")!).render(<App/>);
if(location.protocol==="https:" && "serviceWorker" in navigator){
  navigator.serviceWorker.register("./sw.js").catch(console.error);
}