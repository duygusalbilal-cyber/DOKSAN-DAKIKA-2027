import {useEffect,useState} from "react";
import {
  emptyDatabase,readDatabase,writeDatabase,
  validateDatabase,applyTransfer,uid
} from "./database";
import type {Database} from "./database";

type Tab = "Ulkeler"|"Ligler"|"Kulupler"|"Futbolcular"|"Transferler";

export default function DatabaseEditor(){
  const [d,setD]=useState<Database>(emptyDatabase);
  const [tab,setTab]=useState<Tab>("Ulkeler");
  const [form,setForm]=useState<Record<string,string>>({});
  const [edit,setEdit]=useState("");
  const [query,setQuery]=useState("");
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
        <option value="">Seciniz</option>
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
      await writeDatabase(value);
      setD(value);
      reset();
      setStatus("Veritabani kaydedildi.");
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
      if(tab==="Ulkeler"){
        await commit({...d,countries:upsert(d.countries,{id,name})});
      }
      if(tab==="Ligler"){
        await commit({...d,leagues:upsert(d.leagues,{
          id,name,countryId:form.countryId??"",
          tier:Number(form.tier||1)
        })});
      }
      if(tab==="Kulupler"){
        await commit({...d,clubs:upsert(d.clubs,{
          ...d.clubs.find(club=>club.id===id),
          id,name,leagueId:form.leagueId??"",
          city:form.city??"",stadium:form.stadium??""
        })});
      }
      if(tab==="Futbolcular"){
        await commit({...d,players:upsert(d.players,{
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
      if(confirm("Mevcut editor veritabani degistirilsin mi?")){
        await commit(value);
      }
    } catch(e){
      setStatus(e instanceof Error?e.message:String(e));
    }
  }

  const clubName=(id:string)=>
    d.clubs.find(x=>x.id===id)?.name||"Serbest";

  const tabs:Tab[]=["Ulkeler","Ligler","Kulupler","Futbolcular","Transferler"];

  const rows = tab==="Ulkeler"?d.countries:
    tab==="Ligler"?d.leagues:
    tab==="Kulupler"?d.clubs:
    tab==="Futbolcular"?d.players:[];

  return <section className="db-editor">
    <div className="hero">
      <small>DD27 MASTER DATABASE</small>
      <h1>Futbol <em>Veritabani</em></h1>
      <p>2026/2027 - Bagimsiz veri editoru</p>
      <p className="muted">API gerektirmez. Kaynaklari dogrulanmis
      veri paketleri kullanin.</p>
    </div>

    <div className="db-stats">
      {[
        ["Ulke",d.countries.length],
        ["Lig",d.leagues.length],
        ["Kulup",d.clubs.length],
        ["Futbolcu",d.players.length],
        ["Transfer",d.transfers.length]
      ].map(([name,count])=><div className="panel" key={name}>
        <small>{name}</small><h2>{count}</h2>
      </div>)}
    </div>

    <div className="panel">
      <div className="db-actions">
        <button disabled={!ready||busy} onClick={exportData}>
          JSON disa aktar
        </button>
        <label className="db-upload">JSON ice aktar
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
        onClick={()=>{setTab(t);reset();setQuery("");}}>
        {t}
      </button>)}
    </div>

    <div className="panel">
      <h2>{edit?"Kaydi duzenle":"Yeni kayit"}</h2>
      {tab!=="Transferler"&&field("name","Ad")}
      {tab==="Ligler"&&<>
        {select("countryId","Ulke",d.countries)}
        {field("tier","Lig seviyesi","number")}
      </>}
      {tab==="Kulupler"&&<>
        {select("leagueId","Lig",d.leagues)}
        {field("city","Sehir")}
        {field("stadium","Stadyum")}
      </>}
      {tab==="Futbolcular"&&<>
        {select("clubId","Kulup (bos ise serbest)",d.clubs)}
        {field("birthDate","Dogum tarihi","date")}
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
        {select("toClubId","Yeni kulup (bos ise serbest)",d.clubs)}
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
        onChange={e=>setQuery(e.target.value)}/>
      {tab!=="Transferler"&&rows.filter(x=>
        x.name.toLocaleLowerCase("tr").includes(
          query.toLocaleLowerCase("tr"))
      ).slice(0,200).map(x=>
        <div className="db-row" key={x.id}>
          <div>
            <b>{x.name}</b>
            {"clubId" in x&&typeof x.clubId==="string"&&<small>{clubName(x.clubId)}</small>}
          </div>
          <button disabled={busy} onClick={()=>{
            setEdit(x.id);
            setForm(Object.fromEntries(
              Object.entries(x).map(([k,v])=>[k,String(v??"")])
            ));
          }}>Duzenle</button>
        </div>
      )}
      {tab==="Transferler"&&d.transfers.filter(t=>
        (d.players.find(p=>p.id===t.playerId)?.name||"")
          .toLocaleLowerCase("tr").includes(query.toLocaleLowerCase("tr"))
      ).slice().reverse().slice(0,200).map(t=>
        <div className="db-row" key={t.id}>
          <div>
            <b>{d.players.find(p=>p.id===t.playerId)?.name}</b>
            <small>{clubName(t.fromClubId)} → {clubName(t.toClubId)}</small>
            <small>{t.date} · {t.type}</small>
            <small>{t.fee===null?"Ucret bilinmiyor":t.fee+" EUR"}</small>
          </div>
        </div>
      )}
      <small>Arama sonucunda ilk 200 kayit gosterilir.</small>
    </div>
  </section>;
}