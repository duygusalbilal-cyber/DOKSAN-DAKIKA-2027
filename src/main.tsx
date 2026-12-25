import {clubTheme,StadiumIcon} from "./stadiumTheme";
import {prepareCareer} from "./careerPrep";
import {officialColors} from "./clubColors";
import {formatDate,matchDate} from "./calendar";
import {Dashboard} from "./FMViews";
import BrandLogo from "./BrandLogo";
import {ComparePlayers,MatchReport,Profile,SeasonView,SquadView} from "./CareerViews";
import CyberTactics from "./CyberTactics";
import "./cyber.css";
import MatchCentre,{readPendingMatch} from "./MatchCentre";
import ManagementPanel from "./ManagementPanel";
import {advance,settleSeason,management,reviewSeason} from "./management";
import type {RealCareer} from "./realCareer";
import {backupCareer} from "./storage";
import "./database.css";
import {lazy,Suspense,useEffect,useRef,useState} from "react";
import {createRoot} from "react-dom/client";
import {
  createWorld,newCareer,standings,nextSeason
} from "./engine";
import type {Career} from "./engine";
import {saveCareer,loadCareer,listCareers,validateCareer,isBackupId,backupKind,renameCareer,deleteBackup,requestPersistentStorage} from "./storage";
import type {CareerSlot} from "./storage";
import {coopOf,passTurn} from "./coop";
import CoopPage,{TurnGate} from "./CoopView";
import "./style.css";
import "./stadiumTheme.css";
import "./fm.css";

// 12 MB'lık gerçek futbol veritabanı yalnızca bu ekranlar açıldığında yüklenir.
const RealCareerSetup=lazy(()=>import("./RealCareerSetup"));
const DatabaseEditor=lazy(()=>import("./DatabaseEditor"));
const world=createWorld();
const pages=[
  ["Merkez","Ana Sayfa"],["Haberler","Gelen Kutusu"],["Medya","Basın ve Haberler"],["Kadro","Kadro"],["Taktik","Taktik"],["Antrenman","Antrenman"],["Sağlık","Sağlık Merkezi"],["İlişkiler","Oyuncu İlişkileri"],
  ["Maç Merkezi","Maç Merkezi"],["Takvim","Fikstür"],["Puan Durumu","Lig Tablosu"],["Sezon","Sezon"],["Transfer","Transfer"],
  ["Karşılaştırma","Karşılaştırma"],["Finans","Finans"],["Yönetim","Yönetim Kurulu"],["Kariyer","Teknik Direktör"],["Sıra","Sırayla Oyna"],["Altyapı","Altyapı"],["Kulüp","Kulüp Bilgisi"],["Veritabanı","Veritabanı"]
] as const;
const loadingScreen=<main className="real-setup"><p role="status">Futbol veritabanı yükleniyor…</p></main>;
const recoveryKey=(saved:CareerSlot)=>`dd27-match:${saved.id}:${saved.revision}`;
const money=(v:number)=>new Intl.NumberFormat("tr-TR",{
  style:"currency",currency:"EUR",maximumFractionDigits:0
}).format(v);

function App(){
  const [realSetup,setRealSetup]=useState(false);
  const [tableLeague,setTableLeague]=useState("");
  const [career,setCareer]=useState<Career|null>(null);
  const [slot,setSlot]=useState<CareerSlot>();
  const [library,setLibrary]=useState<CareerSlot[]|null>(null);
  const [inMatch,setInMatch]=useState(false);
  const [compareId,setCompareId]=useState<number>();
  const [profile,setProfile]=useState<{kind:"player"|"club";id:number}>();
  const onPlayer=(id:number)=>setProfile({kind:"player",id});
  const onClub=(id:number)=>setProfile({kind:"club",id});
  const saving=useRef(false);
  const [loading,setLoading]=useState(true);
  const [manager,setManager]=useState("");
  const [clubId,setClubId]=useState(0);
  const [page,setPage]=useState("Merkez");
  const [status,setStatus]=useState("");
  const [light,setLight]=useState(()=>{try{return localStorage.getItem("dd27-theme")==="light";}catch{return false;}});
  const [transferNotice,setTransferNotice]=useState<string>();
  useEffect(()=>{
    if(!transferNotice)return;
    const timer=window.setTimeout(()=>setTransferNotice(undefined),5000);
    return ()=>window.clearTimeout(timer);
  },[transferNotice]);
  const [celebration,setCelebration]=useState(false);
  const [busy,setBusy]=useState(false);

  useEffect(()=>{
    window.dispatchEvent(new CustomEvent("dd27:startup",{
      detail:{message:"Kariyer kayıtları okunuyor…",ready:false}
    }));
    void requestPersistentStorage();
    loadCareer().then(async saved=>{
      if(saved){
        window.dispatchEvent(new CustomEvent("dd27:startup",{detail:{message:"Kariyer hazırlanıyor…",ready:false}}));
        setCareer(await prepareCareer(validateCareer(saved.career)));setSlot(saved);slotRef.current=saved;
        if(readPendingMatch(recoveryKey(saved))){setPage("Maç Merkezi");setInMatch(true);}
      }
    }).catch(()=>setStatus("Kayıt okunamadı. Kariyer listesinden yedek açabilirsiniz."))
      .finally(()=>setLoading(false));
  },[]);

  useEffect(()=>{
    if(!loading)window.dispatchEvent(new CustomEvent("dd27:startup",{
      detail:{message:"Oyun hazır",ready:true}
    }));
  },[loading]);

  // Kayıtlar sırayla yazılır; taktik/antrenman değişiklikleri anında ekrana yansır ve kısa gecikmeyle kaydedilir.
  const slotRef=useRef<CareerSlot|undefined>(undefined);
  const careerRef=useRef<Career|null>(null);
  careerRef.current=career;
  const chain=useRef<Promise<unknown>>(Promise.resolve());
  const pendingSave=useRef<number|undefined>(undefined);
  const active=useRef(0);
  function commit(c:Career, newSlot=false, quiet=false):Promise<boolean>{
    window.clearTimeout(pendingSave.current);
    pendingSave.current=undefined;
    const previous=careerRef.current;
    if(!newSlot)c=passTurn(previous,c);
    if(!quiet){active.current++;setBusy(true);}
    const run=chain.current.then(async ()=>{
      try{
        saving.current=true;
        const saved=await saveCareer(c,newSlot?undefined:slotRef.current);
        slotRef.current=saved;
        setSlot(saved);
        const newest=management(saved.career).transferHistory?.[0];
        const before=previous?management(previous).transferHistory?.[0]:undefined;
        if(!newSlot&&newest&&(newest.to===saved.career.clubId||newest.from===saved.career.clubId)&&
          JSON.stringify(newest)!==JSON.stringify(before))setTransferNotice(`${newest.player} · ${newest.kind}`);
        if(!quiet)setCareer(saved.career);
        setStatus(quiet?"Değişiklikler otomatik kaydedildi.":"Kariyer kaydedildi.");
        return true;
      }catch(e){
        setStatus(e instanceof Error?e.message:"Kayıt başarısız. Tekrar deneyin.");
        return false;
      }finally{saving.current=false;if(!quiet&&--active.current<=0){active.current=0;setBusy(false);}}
    });
    chain.current=run;
    return run;
  }
  async function persist(next:Career):Promise<void>{
    const before=careerRef.current?management(careerRef.current).transferHistory?.[0]:undefined;
    const newest=management(next).transferHistory?.[0];
    if(newest&&(newest.to===next.clubId||newest.from===next.clubId)&&JSON.stringify(newest)!==JSON.stringify(before))
      setTransferNotice(`${newest.player} · ${newest.kind}`);
    careerRef.current=next;
    setCareer(next);
    window.clearTimeout(pendingSave.current);
    pendingSave.current=window.setTimeout(()=>{pendingSave.current=undefined;void commit(next,false,true);},700);
  }
  useEffect(()=>{
    const flush=()=>{if(pendingSave.current!==undefined&&careerRef.current){window.clearTimeout(pendingSave.current);pendingSave.current=undefined;void commit(careerRef.current,false,true);}};
    const hidden=()=>{if(document.visibilityState==="hidden")flush();};
    document.addEventListener("visibilitychange",hidden);
    window.addEventListener("pagehide",flush);
    return ()=>{document.removeEventListener("visibilitychange",hidden);window.removeEventListener("pagehide",flush);};
  });

  async function openLibrary(){
    try{setLibrary(await listCareers());}
    catch{setStatus("Kariyer listesi okunamadı.");}
  }

  function exportCareer(c:Career){
    const url=URL.createObjectURL(new Blob([JSON.stringify(c)],{type:"application/json"}));
    const link=document.createElement("a");
    link.href=url;
    link.download="DD27-kariyer.json";
    link.click();
    setTimeout(()=>URL.revokeObjectURL(url),1000);
  }

  async function importCareer(file:File){
    try{
      if(file.size>50*1024*1024)throw Error("Kariyer dosyası 50 MB sınırını aşıyor.");
      const incoming=await prepareCareer(validateCareer(JSON.parse(await file.text())));
      // Sırayla oynanan kariyer geri geldiğinde yeni kayıt açılmaz, aynı kaydın üstüne yazılır.
      const id=coopOf(incoming)?.id,same=id?(await listCareers()).find(s=>!s.corrupt&&!isBackupId(s.id)&&coopOf(s.career)?.id===id):undefined;
      if(same){
        const ahead=same.career.season*1000+same.career.week>incoming.season*1000+incoming.week;
        if(ahead&&!confirm("Bu cihazdaki kayıt gelen dosyadan daha ileride. Yine de dosyayı açmak ister misin?"))return;
        await backupCareer(same.career);slotRef.current=same;careerRef.current=incoming;
      }
      if(await commit(incoming,!same)){
        setPage("Merkez");setInMatch(false);setLibrary(null);
      }
    }catch(e){setStatus(String(e));}
  }

  if(loading)return <main>Oyun yükleniyor...</main>;

  if(library)return <main className="career-library">
    <BrandLogo placement="career"/>
    <h1>Kariyer kayıtları</h1>
    <button disabled={busy} onClick={()=>setLibrary(null)}>Geri dön</button>
    <button disabled={busy} onClick={()=>{setCareer(null);setSlot(undefined);slotRef.current=undefined;setInMatch(false);setPage("Merkez");setLibrary(null);}}>Yeni kariyer</button>
    <label>Kariyer içe aktar <input type="file" accept=".json,application/json" disabled={busy} onChange={e=>{
      const file=e.target.files?.[0];if(file)void importCareer(file);e.target.value="";
    }}/></label>
    <p role="status">{status}</p>
    {library.map(saved=>{
      const backup=isBackupId(saved.id);
      const club=saved.career?.clubs?.find?.(x=>x.id===saved.career.clubId)?.name;
      const when=saved.updatedAt?new Date(saved.updatedAt).toLocaleString("tr-TR",{dateStyle:"short",timeStyle:"short"}):"";
      return <div className={"match save-slot"+(saved.corrupt?" corrupt":"")} key={saved.id}>
      <span><b>{saved.name||saved.career?.manager||"Okunamayan kayıt"}</b> · {club??"?"} · {saved.career?.season} · Hafta {(saved.career?.week??0)+1}
        {" · "}{backupKind(saved.id)}{when?` · ${when}`:""}{saved.corrupt?` · ⚠ Bozuk kayıt: ${saved.corrupt}`:""}</span>
      <button disabled={busy||!!saved.corrupt} onClick={async ()=>{
        try{
          const c=await prepareCareer(validateCareer(saved.career));
          if(backup){
            if(!await commit(c,true))return;
          }else{setCareer(c);setSlot(saved);slotRef.current=saved;}
          const recovering=!backup&&!!readPendingMatch(recoveryKey(saved));
          setPage(recovering?"Maç Merkezi":"Merkez");setInMatch(recovering);setLibrary(null);
        }catch(e){setStatus(String(e));}
      }}>{backup?"Yeni kayıt olarak geri yükle":"Yükle"}</button>
      <button disabled={busy||!!saved.corrupt} onClick={()=>exportCareer(saved.career)}>Dışa aktar</button>
      <button disabled={busy} onClick={async ()=>{
        const name=prompt("Kayıt adı",saved.name??saved.career?.manager??"");
        if(name===null||!name.trim())return;
        try{await renameCareer(saved.id,name);setLibrary(await listCareers());}catch(e){setStatus(String(e));}
      }}>Adlandır</button>
      {backup&&<button disabled={busy} onClick={async ()=>{
        if(!confirm("Bu yedek kalıcı olarak silinsin mi? Bu işlem geri alınamaz."))return;
        try{await deleteBackup(saved.id);setLibrary(await listCareers());}catch(e){setStatus(String(e));}
      }}>Yedeği sil</button>}
    </div>;})}
  </main>;

  if(realSetup)return <Suspense fallback={loadingScreen}><RealCareerSetup
    busy={busy}
    onBack={()=>setRealSetup(false)}
    onStart={async next=>{
      if(!await commit(await prepareCareer(next),true))throw Error("Yeni kariyer kaydedilemedi. Tekrar deneyin.");
      setPage("Merkez");
      setRealSetup(false);
    }}/></Suspense>;

  if(!career)return <div className="welcome">
    <div className="start panel">
      <BrandLogo placement="welcome" decorative/>
      <small>YENİ NESİL FUTBOL SİMÜLASYONU</small>
      <h1>DOKSAN DAKİKA <em>2027</em></h1>
      <p>Futbol sahada oynanır. Tarih kulübede yazılır.</p>
      <h2>Yeni kariyer</h2>
      <button disabled={busy} onClick={()=>void openLibrary()}>Kariyer kayıtları</button>
      <button onClick={()=>setRealSetup(true)}>
        Gerçek futbol kariyeri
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
        onClick={async ()=>{if(await commit(await prepareCareer(newCareer(manager,clubId)),true))setPage("Merkez");}}>
        Kariyer oluştur
      </button>
      <p className="muted">{status}</p>
    </div>
  </div>;

  const c=career;
  const real=c as Partial<RealCareer>;
  const leagueTitle=c.leagues?.find(league=>league.id===c.clubs.find(club=>club.id===c.clubId)?.leagueId)?.name
    ??real.leagueName??"Türkiye Ulusal Ligi";
  const club=c.clubs.find(x=>x.id===c.clubId)!;
  const ownLeague=c.clubs.find(club=>club.id===c.clubId)?.leagueId;
  const shownLeague=c.leagues?.find(l=>l.id===tableLeague)??c.leagues?.find(l=>l.id===ownLeague);
  const table=standings(c,shownLeague?.id??ownLeague);
  const zone=(index:number)=>{
    const rules=shownLeague;if(!rules||rules.relegate===undefined&&rules.promote===undefined)return "";
    const promote=rules.promote??0,playoff=rules.playoff??0,lower=c.leagues?.some(l=>l.countryId===rules.countryId&&l.tier===rules.tier+1);
    const upper=c.leagues?.some(l=>l.countryId===rules.countryId&&l.tier===rules.tier-1);
    if(upper&&index<promote)return "zone-up";
    if(upper&&index<promote+playoff)return "zone-playoff";
    if(lower&&rules.relegate&&index>=table.length-rules.relegate)return "zone-down";
    return "";
  };
  const squad=c.players.filter(p=>p.clubId===c.clubId);
  const competition=(id?:string)=>c.tournaments?.find(t=>t.id===id)?.name;
  const name=(id:number)=>c.clubs.find(x=>x.id===id)!.name;

  return <div className={`shell stadium-shell ${light?"light-stand":""}`} style={clubTheme(club.name,club.color,club.color2)}>
    <aside>
      <div className="brand"><BrandLogo placement="menu" decorative/><span>DOKSAN DAKİKA<br/>2027</span></div>
      <div className="club"><span className="club-mark" aria-hidden="true"/> {club.name}</div>
      <small>YÖNETİM MERKEZİ</small>
      {pages.map(([p,label])=>
        <button key={p} className={page===p?"nav active":"nav"}
          disabled={inMatch&&p!==page} onClick={()=>setPage(p)}><StadiumIcon name={p}/>{label}{p==="Haberler"&&management(c).unemployed?" •":""}</button>
      )}
      <button className="nav" disabled={busy||inMatch}
        onClick={()=>setRealSetup(true)}>
        Yeni gerçek kariyer
      </button>
      <button className="nav" disabled={busy||inMatch} onClick={()=>void openLibrary()}>Kariyer kayıtları</button>
      <div className="version">Sürüm 0.8.0 · FM Edition</div>
    </aside>

    <main>
      <header>
        <div><small>TEKNİK DİREKTÖR</small><h2>{c.manager}</h2></div>
        <div className="headerRight">
          <span className="game-date"><b>{formatDate(matchDate(c.season,Math.min(c.week,c.fixtures.length),c.fixtures.length))}</b><br/>{c.season}/{c.season+1} · Hafta {Math.min(c.week+1,c.fixtures.length)}</span>
          <button aria-pressed={light} onClick={()=>{setLight(!light);try{localStorage.setItem("dd27-theme",light?"dark":"light");}catch{}}}>{light?"Koyu":"Açık"}</button>
          <button disabled={busy||inMatch} onClick={()=>void commit(c)}>Kaydet</button>
          <button disabled={busy||inMatch} onClick={async ()=>{
            try{await backupCareer(c);setStatus("Kariyer yedeği oluşturuldu.");}
            catch{setStatus("Yedek oluşturulamadı.");}
          }}>Yedekle</button>
          <button disabled={busy||inMatch||management(c).unemployed} onClick={async ()=>{try{
            const rollover=c.week===c.fixtures.length;
            const next=rollover?settleSeason(nextSeason(reviewSeason(c))):advance(c);
            if(await commit(next)&&rollover&&next.seasonArchive?.at(-1)?.champions.some(winner=>winner.clubId===next.clubId))setCelebration(true);
          }catch(e){setStatus(String(e));}}} className="continue-button">{c.week===c.fixtures.length?"Yeni sezon":"Devam"} →</button>
        </div>
      </header>
      <div className="status" role="status">{status}</div>
      {!inMatch&&<TurnGate c={c} commit={persist}/>}
      {page==="Taktik"&&<CyberTactics c={c} commit={persist} busy={busy} onMatch={()=>setPage("Maç Merkezi")}/>}
      {["Antrenman","Transfer","Finans","Haberler","Altyapı","Sağlık","İlişkiler","Medya","Yönetim","Kariyer"].includes(page)&&<ManagementPanel c={c} page={page} commit={persist} busy={busy} onPlayer={onPlayer}/>}
      {page==="Maç Merkezi"&&<MatchCentre key={`${c.season}-${c.week}`} c={c} commit={commit} busy={busy} onActive={setInMatch} onOpenRecords={()=>void openLibrary()} recoveryKey={slot?recoveryKey(slot):"dd27-match"}/>}
      {page==="Veritabanı"&&<Suspense fallback={loadingScreen}><DatabaseEditor/></Suspense>}
      {page==="Merkez"&&<Dashboard c={c} leagueTitle={leagueTitle} onPage={setPage} onClub={onClub} onPlayer={onPlayer}/>}

      {page==="Sıra"&&<CoopPage c={c} commit={persist}/>}
      {page==="Karşılaştırma"&&<ComparePlayers key={compareId??"comparison"} players={c.players} initialId={compareId} c={c}/>}
      {page==="Kadro"&&<SquadView c={c} players={squad} onPlayer={onPlayer}/>}
      {page==="Sezon"&&<SeasonView c={c} onClub={onClub} onPlayer={onPlayer}/>}

      {page==="Puan Durumu"&&<section className="panel">
        <h1>{shownLeague?.name??leagueTitle}</h1>
        {(c.leagues?.length??0)>1&&<label>Lig / grup<select value={shownLeague?.id??""} onChange={e=>setTableLeague(e.target.value)}>
          {[...new Set(c.leagues!.map(l=>l.tier))].sort((a,b)=>a-b).map(tier=><optgroup key={tier} label={`${tier}. kademe`}>
            {c.leagues!.filter(l=>l.tier===tier).map(l=><option key={l.id} value={l.id}>{l.name}{l.id===ownLeague?" (sizin lig)":""}</option>)}
          </optgroup>)}
        </select></label>}
        {shownLeague?.relegate!==undefined&&<p className="muted zone-legend"><span className="zone-up">Doğrudan yükselme</span> <span className="zone-playoff">Play-off</span> <span className="zone-down">Küme düşme</span></p>}
        <div className="tablewrap"><table>
          <thead><tr>{["#","Kulüp","O","G","B","M","AV","P"].map(x=>
            <th key={x}>{x}</th>)}</tr></thead>
          <tbody>{table.map((t,i)=><tr key={t.id}
            className={`${t.id===c.clubId?"selected":""} ${zone(i)}`}>
            <td>{i+1}</td><td><button className="text-button" onClick={()=>onClub(t.id)}>{t.name}</button></td><td>{t.p}</td>
            <td>{t.w}</td><td>{t.d}</td><td>{t.l}</td>
            <td>{t.gf-t.ga}</td><td><b>{t.pts}</b></td>
          </tr>)}</tbody>
        </table></div>
      </section>}

      {page==="Takvim"&&<section className="panel">
        <h1>Sezon takvimi</h1>
        {c.fixtures.map((round,i)=>{
          const m=round.find(x=>x.home===c.clubId||x.away===c.clubId);
          if(!m)return <div className="match" key={i}>
            <small>{i+1}. hafta</small>
            <span>Bay hafta</span>
          </div>;
          return <div key={i}><div className="match">
            <small>{i+1}. hafta {competition(m.competition)}</small>
            <span>{name(m.home)}</span>
            <b>{m.hg===undefined?"—":`${m.hg} - ${m.ag}`}{m.winner!==undefined&&m.hg===m.ag?` · ${name(m.winner)} penaltılarla`:""}</b>
            <span>{name(m.away)}</span>
          </div><MatchReport c={c} match={m} onPlayer={onPlayer}/></div>;
        })}
      </section>}

      {page==="Kulüp"&&<section className="panel">
        <h1>{club.name}</h1>
        <p>Teknik direktör: {c.manager}</p>
        <p>Yönetim {management(c).board??65}/100 · Taraftar {management(c).fans??65}/100 · İtibar {management(c).reputation??30}/100</p>
        <p className="muted">Yönetim, taraftar, itibar ve finans değerleri oyun içi simülasyondur.</p>
        <p>Stadyum: {club.stadium||"Bilinmiyor"}</p><p>Başkan: {club.president||"Bilinmiyor"}</p><p>Kapasite: {club.stadiumCapacity??"Bilinmiyor"}</p>
        <div className="club-colors">
          <h2>Kulüp renkleri</h2>
          <p className="muted">{officialColors(club.name)?"Resmi kulüp renkleri kullanılıyor. İstersen değiştirebilirsin.":"Bu kulübün resmi renkleri veritabanında yok. Doğru renkleri buradan seçebilirsin."}</p>
          <div className="club-color-row">
            <label>Birincil renk<input type="color" value={clubTheme(club.name,club.color,club.color2)["--club-accent"]}
              onChange={e=>void persist({...c,clubs:c.clubs.map(x=>x.id===club.id?{...x,color:e.target.value,color2:clubTheme(club.name,club.color,club.color2)["--club-shade"]}:x)})}/></label>
            <label>İkincil renk<input type="color" value={clubTheme(club.name,club.color,club.color2)["--club-shade"]}
              onChange={e=>void persist({...c,clubs:c.clubs.map(x=>x.id===club.id?{...x,color:clubTheme(club.name,club.color,club.color2)["--club-accent"],color2:e.target.value}:x)})}/></label>
            {officialColors(club.name)&&<button className="ghost" onClick={()=>{const [a,b]=officialColors(club.name)!;void persist({...c,clubs:c.clubs.map(x=>x.id===club.id?{...x,color:a,color2:b}:x)});}}>Resmi renklere dön</button>}
          </div>
        </div>
        <p>Takım gücü: {club.strength}/100</p>
        <p>Transfer bütçesi: {money(club.budget)}</p>
        <p>Kadro değeri: {money(squad.reduce((s,p)=>s+p.value,0))}</p>
        <p className="muted">
          {real.databaseMode==="real"
            ?`${real.countryName} - ${real.leagueName}`
            :"Kurgusal kulüp - Ulusal Lig"}
        </p>
      </section>}
    </main>
    {transferNotice&&<aside role="status" className="transfer-toast"><small>TRANSFER DUYURUSU</small><b>{transferNotice}</b></aside>}
    {celebration&&<div className="profile-overlay"><section className="panel profile cup-celebration" role="dialog" aria-modal="true" aria-label="Şampiyonluk kutlaması">
      <div aria-hidden="true" className="cup-award">★</div><h1>{club.name} şampiyon</h1>
      {c.seasonArchive?.at(-1)?.champions.filter(winner=>winner.clubId===c.clubId).map(winner=><p key={winner.competition}>{winner.competition}</p>)}
      <button autoFocus onClick={()=>setCelebration(false)}>Yeni sezona devam</button>
    </section></div>}
    {profile&&<Profile c={c}
      player={profile.kind==="player"?c.players.find(p=>p.id===profile.id):undefined}
      club={profile.kind==="club"?c.clubs.find(x=>x.id===profile.id):undefined}
      close={()=>setProfile(undefined)} onCompare={id=>{setProfile(undefined);setCompareId(id);setPage("Karşılaştırma");}}/>}
  </div>;
}

createRoot(document.getElementById("root")!).render(<App/>);
if(window.isSecureContext&&location.protocol!=="file:" && "serviceWorker" in navigator){
  navigator.serviceWorker.register("./sw.js").catch(console.error);
}