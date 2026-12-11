import {AttributeTable,ComparePlayers,PlayerEvidence} from "./CareerViews";
import {scoutPlayer} from "./realCareer";
import {useEffect,useState} from "react";
import {
  emptyDatabase,readDatabase,writeDatabase,
  validateDatabase,applyTransfer,uid,mergeDatabases,readDatabaseBackup,footballCoverage
} from "./database";
import type {Database} from "./database";

type Tab = "Ülkeler"|"Ligler"|"Kulüpler"|"Futbolcular"|"Transferler";

export default function DatabaseEditor(){
  const [d,setD]=useState<Database>(emptyDatabase);
  const [tab,setTab]=useState<Tab>("Ülkeler");
  const [form,setForm]=useState<Record<string,string>>({});
  const [edit,setEdit]=useState("");
  const [profile,setProfile]=useState<string>();
  const [comparison,setComparison]=useState(false);
  const [query,setQuery]=useState("");
  const [offset,setOffset]=useState(0);
  const [importMode,setImportMode]=useState("merge");
  const [status,setStatus]=useState("");
  const [busy,setBusy]=useState(true);
  const [ready,setReady]=useState(false);

  useEffect(()=>{
    readDatabase().then(x=>{
      setD(x);setReady(true);
    }).catch(e=>setStatus(String(e)))
      .finally(()=>setBusy(false));
  },[]);

  function field(key:string,label:string,type="text"){
    return <label className="db-field">{label}
      <input type={type} value={form[key]??""}
        onChange={e=>setForm({...form,[key]:e.target.value})}/>
    </label>;
  }

  function select(key:string,label:string,
    options:{id:string;name:string}[]){
    return <label className="db-field">{label}
      <select value={form[key]??""}
        onChange={e=>setForm({...form,[key]:e.target.value})}>
        <option value="">Seçiniz</option>
        {options.map(x=><option key={x.id} value={x.id}>
          {x.name}
        </option>)}
      </select>
    </label>;
  }

  function reset(){
    setForm({});setEdit("");
  }

  async function commit(next:Database){
    setBusy(true);
    try {
      const value=validateDatabase({
        ...next,updatedAt:new Date().toISOString()
      });
      setD(await writeDatabase(value,d.revision??0));
      reset();
      setStatus("Veritabanı kaydedildi.");
    } catch(e) {
      setStatus(e instanceof Error?e.message:String(e));
    } finally {setBusy(false);}
  }

  function upsert<T extends {id:string}>(list:T[],item:T){
    return list.some(x=>x.id===item.id)
      ? list.map(x=>x.id===item.id?item:x)
      : [...list,item];
  }

  async function submit(){
    const id=edit||uid();
    const name=(form.name??"").trim();

    try {
      if(tab==="Ülkeler"){
        await commit({...d,countries:upsert(d.countries,{id,name})});
      }
      if(tab==="Ligler"){
        await commit({...d,leagues:upsert(d.leagues,{
          id,name,countryId:form.countryId??"",
          tier:Number(form.tier||1),
          tieBreak:form.tieBreak==="headToHead"?"headToHead":"overall"
        })});
      }
      if(tab==="Kulüpler"){
        await commit({...d,clubs:upsert(d.clubs,{
          ...d.clubs.find(club=>club.id===id),
          id,name,leagueId:form.leagueId??"",
          city:form.city??"",stadium:form.stadium??""
        })});
      }
      if(tab==="Futbolcular"){
        await commit({...d,players:upsert(d.players,{
          ...d.players.find(player=>player.id===id),
          id,name,clubId:form.clubId??"",
          birthDate:form.birthDate??"",
          nationality:form.nationality??"",
          position:form.position||"?",
          source:form.source??""
        })});
      }
      if(tab==="Transferler"){
        const p=d.players.find(x=>x.id===form.playerId);
        if(!p)throw Error("Futbolcu seciniz");
        await commit(applyTransfer(d,{
          id:uid(),playerId:p.id,fromClubId:p.clubId,
          toClubId:form.toClubId??"",
          date:form.date??"",
          type:form.type??"",
          fee:form.fee?Number(form.fee):null,
          source:form.source??""
        }));
      }
    } catch(e){
      setStatus(e instanceof Error?e.message:String(e));
    }
  }

  function exportData(){
    const blob=new Blob([JSON.stringify(d,null,2)],
      {type:"application/json"});
    const url=URL.createObjectURL(blob);
    const a=document.createElement("a");
    a.href=url;
    a.download="DD27-2026-2027-database.json";
    a.click();
    setTimeout(()=>URL.revokeObjectURL(url),1000);
  }

  async function importData(file:File){
    if(file.size>50*1024*1024){
      setStatus("Dosya 50 MB sinirini asiyor.");return;
    }
    try {
      const value=validateDatabase(JSON.parse(await file.text()));
      if(importMode==="merge"){
        await commit(mergeDatabases(d,value));
      }else if(confirm("Mevcut editör veritabanı değiştirilsin mi?")){
        await commit(value);
      }
    } catch(e){
      setStatus(e instanceof Error?e.message:String(e));
    }
  }

  const clubName=(id:string)=>
    d.clubs.find(x=>x.id===id)?.name||"Serbest";

  const tabs:Tab[]=["Ülkeler","Ligler","Kulüpler","Futbolcular","Transferler"];

  const profileIndex=profile===undefined?-1:d.players.findIndex(p=>p.id===profile);
  const tiers=new Map(d.leagues.map(l=>[l.id,l.tier]));
  const clubTiers=new Map(d.clubs.map(c=>[c.id,tiers.get(c.leagueId)??1]));
  const evaluate=(player:Database["players"][number],i:number)=>scoutPlayer(player,i,-1,clubTiers.get(player.clubId)??1);
  const selectedPlayer=profileIndex<0?undefined:evaluate(d.players[profileIndex],profileIndex);

  const rows = tab==="Ülkeler"?d.countries:
    tab==="Ligler"?d.leagues:
    tab==="Kulüpler"?d.clubs:
    tab==="Futbolcular"?d.players:[];

  return <section className="db-editor">
    <div className="hero">
      <small>DD27 MASTER DATABASE</small>
      <h1>Futbol <em>Veritabanı</em></h1>
      <p>2026/2027 · Yerel revizyon {d.revision??0}</p>
      <p>Paket kapsamı {footballCoverage.counts.countries} ülke · {footballCoverage.counts.leagues} lig · {footballCoverage.counts.clubs} kulüp · {footballCoverage.counts.players} futbolcu</p>
      <p>Oyuncu değerlendirmesi · Güncel sezon verisi {footballCoverage.ratings.current} · Kariyer verisi {footballCoverage.ratings.career} · Kadro anlık görüntüsü dışında bireysel performans yok {footballCoverage.ratings.noCurrentOrCareer}</p>
      <details><summary>Türkiye futbol piramidi · 2026/27</summary><ul>
        {["Süper Lig","TFF 1. Lig","TFF 2. Lig","TFF 3. Lig","Profesyonelliğe Geçiş Ligi (eski BAL)","Yerel amatör ligler"].map((name,index)=>
           <li key={name}>{name} · {index===0?"Oynanabilir kaynak kadroları":"Doğrulanmış ve yeniden dağıtılabilir tam kadro paketi yok"}</li>)}
      </ul><p>Türkiye Kupası ve yükselme kuralları bu pakette oyun içi biçimiyle kullanılır.</p></details>
      <p>Kaynak forma numarası: {footballCoverage.shirtNumbers} · Türkiye: {footballCoverage.turkey.filter(l=>l.playable).map(l=>l.name).join(", ")||"Oynanabilir lig yok"}</p>
      <p>Birden fazla kulüpte görülen kaynak kimliği {footballCoverage.duplicateSourceIdentities} · Kalecisiz kadro bulunan lig {footballCoverage.leaguesWithoutGoalkeeper}</p>
      <p>Paket doğrulanmış bir gerçek transfer geçmişi içermiyor. Kaynak OpenFootballBase, Wikipedia (CC BY-SA 4.0) ve Wikidata (CC0).</p>
      <p className="muted">API gerektirmez. Kaynaklari doğrulanmış
      veri paketleri kullanin.</p>
    </div>

    <div className="db-stats">
      {[
        ["Ülke",d.countries.length],
        ["Lig",d.leagues.length],
        ["Kulüp",d.clubs.length],
        ["Futbolcu",d.players.length],
        ["Transfer",d.transfers.length]
      ].map(([name,count])=><div className="panel" key={name}>
        <small>{name}</small><h2>{count}</h2>
      </div>)}
    </div>

    <div className="panel">
      <div className="db-actions">
        <button disabled={!ready||busy} onClick={exportData}>
          JSON dışa aktar
        </button>
        <button disabled={!ready||busy} onClick={async ()=>{
            try{const previous=await readDatabaseBackup();if(previous)await commit(previous);else setStatus("Veritabanı yedeği bulunamadı.");}
            catch(e){setStatus(String(e));}
          }}>Önceki veritabanını geri yükle</button>
          <label>İçe aktarma <select value={importMode} onChange={e=>setImportMode(e.target.value)}>
            <option value="merge">Birleştir ve yerel alanları koru</option><option value="replace">Paketi değiştir</option>
          </select></label>
          <label className="db-upload">JSON içe aktar
          <input type="file" accept=".json,application/json"
            disabled={busy||!ready}
            onChange={e=>{
              const file=e.target.files?.[0];
              if(file)void importData(file);
              e.target.value="";
            }}/>
        </label>
      </div>
      <p role="status" className="green">{status}</p>
      <p className="muted">
        Editor verileri mevcut kariyerden bagimsizdir.
      </p>
    </div>

    <div className="db-tabs">
      {tabs.map(t=><button key={t}
        className={tab===t?"nav active":"nav"}
        onClick={()=>{setTab(t);reset();setQuery("");setOffset(0);}}>
        {t}
      </button>)}
    </div>

    <div className="panel">
      <h2>{edit?"Kaydı düzenle":"Yeni kayıt"}</h2>
      {tab!=="Transferler"&&field("name","Ad")}
      {tab==="Ligler"&&<>
        {select("countryId","Ülke",d.countries)}
        {field("tier","Lig seviyesi","number")}
        {select("tieBreak","Puan eşitliği kuralı (simülasyon)",[{id:"overall",name:"Genel averaj"},{id:"headToHead",name:"İkili / çoklu averaj"}])}
      </>}
      {tab==="Kulüpler"&&<>
        {select("leagueId","Lig",d.leagues)}
        {field("city","Şehir")}
        {field("stadium","Stadyum")}
      </>}
      {tab==="Futbolcular"&&<>
        {select("clubId","Kulüp (boş ise serbest)",d.clubs)}
        {field("birthDate","Doğum tarihi","date")}
        {field("nationality","Milliyet")}
        {select("position","Mevki",[
          {id:"KL",name:"Kaleci"},
          {id:"DF",name:"Defans"},
          {id:"OS",name:"Orta saha"},
          {id:"FV",name:"Forvet"},
          {id:"?",name:"Bilinmiyor"}
        ])}
        {field("source","Veri kaynagi / URL")}
      </>}
      {tab==="Transferler"&&<>
        {select("playerId","Futbolcu",d.players)}
        {select("toClubId","Yeni kulup (boş ise serbest)",d.clubs)}
        {field("date","Transfer tarihi","date")}
        {select("type","Transfer turu",
          ["Bonservis","Kiralik","Bedelsiz","Kiralik donusu"]
          .map(x=>({id:x,name:x})))}
        {field("fee","Bonservis EUR (bilinmiyorsa bos)","number")}
        {field("source","Transfer kaynagi / URL")}
      </>}
      <div className="db-actions">
        <button disabled={busy||!ready} onClick={submit}>
          {tab==="Transferler"?"Transferi kaydet":"Kaydet"}
        </button>
        <button disabled={busy} onClick={reset}>Temizle</button>
      </div>
    </div>

    <div className="panel">
      <h2>{tab}</h2>
      <input placeholder="Kayit ara..." value={query}
        onChange={e=>{setQuery(e.target.value);setOffset(0);}}/>
      {tab!=="Transferler"&&rows.filter(x=>
        x.name.toLocaleLowerCase("tr").includes(
          query.toLocaleLowerCase("tr"))
      ).slice(offset,offset+100).map(x=>
        <div className="db-row" key={x.id}>
          <div>
            {"clubId" in x?<button className="text-button" onClick={()=>{setComparison(false);setProfile(x.id);}}>{x.name}</button>:<b>{x.name}</b>}
            {"clubId" in x&&typeof x.clubId==="string"&&<small>{clubName(x.clubId)}</small>}
          </div>
          <button disabled={busy} onClick={()=>{
            setEdit(x.id);
            setForm(Object.fromEntries(
              Object.entries(x).map(([k,v])=>[k,String(v??"")])
            ));
          }}>Düzenle</button>
        </div>
      )}
      {tab==="Transferler"&&d.transfers.filter(t=>
        (d.players.find(p=>p.id===t.playerId)?.name||"")
          .toLocaleLowerCase("tr").includes(query.toLocaleLowerCase("tr"))
      ).slice().reverse().slice(offset,offset+100).map(t=>
        <div className="db-row" key={t.id}>
          <div>
            <b>{d.players.find(p=>p.id===t.playerId)?.name}</b>
            <small>{clubName(t.fromClubId)} → {clubName(t.toClubId)}</small>
            <small>{t.date} · {t.type}</small>
            <small>{t.fee===null?"Ucret bilinmiyor":t.fee+" EUR"}</small>
          </div>
        </div>
      )}
      <div className="pager">
        <button disabled={offset===0} onClick={()=>setOffset(Math.max(0,offset-100))}>Önceki</button>
        <span>{offset/100+1}. sayfa</span>
        <button disabled={offset+100>=(tab==="Transferler"?d.transfers.filter(t=>(d.players.find(p=>p.id===t.playerId)?.name??"").toLocaleLowerCase("tr").includes(query.toLocaleLowerCase("tr"))).length:rows.filter(row=>row.name.toLocaleLowerCase("tr").includes(query.toLocaleLowerCase("tr"))).length)} onClick={()=>setOffset(offset+100)}>Sonraki</button>
      </div>
    </div>
    {selectedPlayer&&<div className="profile-overlay" onClick={()=>setProfile(undefined)}>
      <section role="dialog" aria-modal="true" aria-label={selectedPlayer.name} className="panel profile"
        onClick={e=>e.stopPropagation()} onKeyDown={e=>{if(e.key==="Escape")setProfile(undefined);}}>
        <button autoFocus onClick={()=>setProfile(undefined)}>Kapat</button>
        {comparison?<ComparePlayers players={d.players.map(evaluate)} initialId={selectedPlayer.id}/>:
          <><h1>{selectedPlayer.name}</h1>
          <p>{clubName(d.players[profileIndex].clubId)} · {selectedPlayer.position} · {selectedPlayer.age||"Yaş bilinmiyor"}</p>
          <button onClick={()=>setComparison(true)}>Oyuncuyla karşılaştır</button>
          <AttributeTable first={selectedPlayer}/><PlayerEvidence player={selectedPlayer}/></>}
      </section>
    </div>}
  </section>;
}