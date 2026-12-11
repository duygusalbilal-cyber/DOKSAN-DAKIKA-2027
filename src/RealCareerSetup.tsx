import BrandLogo from "./BrandLogo";
import {useEffect,useState} from "react";
import {readDatabase} from "./database";
import type {Database} from "./database";
import type {Career} from "./engine";
import {createRealCareer} from "./realCareer";
import DatabaseEditor from "./DatabaseEditor";

interface Props {
  onStart:(career:Career)=>Promise<void>;
  onBack:()=>void;
  busy:boolean;
}

export default function RealCareerSetup({
  onStart,onBack,busy
}:Props){
  const [db,setDb]=useState<Database|null>(null);
  const [country,setCountry]=useState("");
  const [league,setLeague]=useState("");
  const [club,setClub]=useState("");
  const [extra,setExtra]=useState<string[]>([]);
  const [manager,setManager]=useState("");
  const [editor,setEditor]=useState(false);
  const [error,setError]=useState("");

  useEffect(()=>{
    if(!editor){
      readDatabase().then(setDb)
        .catch(e=>setError(String(e)));
    }
  },[editor]);

  const countries=db?.countries.slice().sort((a,b)=>Number(b.id==="TUR")-Number(a.id==="TUR")||a.name.localeCompare(b.name,"tr"));
  const leagues=db?.leagues.filter(
    l=>l.countryId===country
  )??[];

  const clubs=db?.clubs.filter(
    c=>c.leagueId===league
  )??[];

  const players=db?.players.filter(
    p=>p.clubId===club
  )??[];

  async function start(){
    try{
      if(!db)throw Error("Veritabanı bulunamadı");
      const c=createRealCareer(db,manager,league,club,extra);
      await onStart(c);
    }catch(e){
      setError(e instanceof Error?e.message:String(e));
    }
  }

  if(editor)return <main className="real-setup">
    <button onClick={()=>setEditor(false)}>
      Kariyer seçimine dön
    </button>
    <DatabaseEditor/>
  </main>;

  return <main className="real-setup">
    <div className="hero">
      <BrandLogo placement="career"/>
      <small>DD27 WORLD DATABASE</small>
      <h1>Gerçek futbol <em>kariyeri</em></h1>
      <p>2026 / 2027</p>
    </div>

    {!db&&!error&&<p role="status">Futbol veritabanı yükleniyor…</p>}
    <div className="stats">
      {[
        ["Ülke",db?.countries.length??0],
        ["Lig",db?.leagues.length??0],
        ["Kulüp",db?.clubs.length??0],
        ["Futbolcu",db?.players.length??0]
      ].map(([label,count])=>
        <div className="panel" key={label}>
          <small>{label}</small>
          <h2>{count}</h2>
        </div>
      )}
    </div>

    <div className="panel">
      <h2>Teknik direktör profili</h2>
      <label htmlFor="real-manager">Teknik direktör adı</label>
      <input id="real-manager" value={manager} maxLength={60}
        placeholder="Adınız ve soyadınız"
        onChange={e=>setManager(e.target.value)}/>

      <label htmlFor="real-country">Ülke</label>
      <select id="real-country" value={country} onChange={e=>{
        setCountry(e.target.value);
        setLeague("");setClub("");
      }}>
        <option value="">Ülke seçiniz</option>
        {countries?.map(c=>
          <option key={c.id} value={c.id}>
            {c.name}
          </option>
        )}
      </select>

      <label htmlFor="real-league">Lig / grup</label>
      <select id="real-league" value={league} onChange={e=>{
        setLeague(e.target.value);setClub("");
      }}>
        <option value="">Lig seçiniz</option>
        {leagues.map(l=>
          <option key={l.id} value={l.id}>
            {l.name}
          </option>
        )}
      </select>

      <label htmlFor="real-club">Kulüp</label>
      <select id="real-club" value={club}
        onChange={e=>setClub(e.target.value)}>
        <option value="">Kulüp seçiniz</option>
        {clubs.map(c=>
          <option key={c.id} value={c.id}>
            {c.name}
          </option>
        )}
      </select>

      <details>
        <summary>Eş zamanlı simüle edilecek diğer ligler ({extra.filter(id=>id!==league).length})</summary>
        <div className="league-picker">{db?.leagues.filter(l=>l.id!==league).map(l=><label className="pick" key={l.id}>
          <input type="checkbox" checked={extra.includes(l.id)} onChange={e=>setExtra(e.target.checked?[...extra,l.id]:extra.filter(id=>id!==l.id))}/>
          {db.countries.find(country=>country.id===l.countryId)?.name} · {l.name}
        </label>)}</div>
      </details>
      {club&&<p>
        Kadro: {players.length} futbolcu
      </p>}

      <p className="muted">
        Kariyer için ligdeki her kulubun en az
        11 futbolcusu bulunmalidir.
        Bütçe ve yetenek puanlari simülasyon değerleridir.
      </p>

      <button disabled={
        busy||!manager.trim()||!country||!league||!club
      } onClick={start}>
        Kariyeri başlat
      </button>

      <p role="alert">{error}</p>
    </div>

    <div className="panel">
      <h2>Veri paketleri</h2>
      <p>Gerçek futbol verilerini JSON olarak yükleyin.</p>
      <div className="db-actions">
        <button onClick={()=>setEditor(true)}>
          Veritabanı editörü
        </button>
        <button disabled={busy} onClick={onBack}>
          Geri dön
        </button>
      </div>
    </div>
  </main>;
}