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
  const [manager,setManager]=useState("");
  const [editor,setEditor]=useState(false);
  const [error,setError]=useState("");

  useEffect(()=>{
    if(!editor){
      readDatabase().then(setDb)
        .catch(e=>setError(String(e)));
    }
  },[editor]);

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
      if(!db)throw Error("Veritabani bulunamadi");
      const c=createRealCareer(db,manager,league,club);
      await onStart(c);
    }catch(e){
      setError(e instanceof Error?e.message:String(e));
    }
  }

  if(editor)return <main className="real-setup">
    <button onClick={()=>setEditor(false)}>
      Kariyer secimine don
    </button>
    <DatabaseEditor/>
  </main>;

  return <main className="real-setup">
    <div className="hero">
      <small>DD27 WORLD DATABASE</small>
      <h1>Gercek futbol <em>kariyeri</em></h1>
      <p>2026 / 2027</p>
    </div>

    <div className="stats">
      {[
        ["Ulke",db?.countries.length??0],
        ["Lig",db?.leagues.length??0],
        ["Kulup",db?.clubs.length??0],
        ["Futbolcu",db?.players.length??0]
      ].map(([label,count])=>
        <div className="panel" key={label}>
          <small>{label}</small>
          <h2>{count}</h2>
        </div>
      )}
    </div>

    <div className="panel">
      <h2>Teknik direktor profili</h2>
      <input value={manager} maxLength={60}
        placeholder="Adiniz ve soyadiniz"
        onChange={e=>setManager(e.target.value)}/>

      <label>Ulke</label>
      <select value={country} onChange={e=>{
        setCountry(e.target.value);
        setLeague("");setClub("");
      }}>
        <option value="">Ulke seciniz</option>
        {db?.countries.map(c=>
          <option key={c.id} value={c.id}>
            {c.name}
          </option>
        )}
      </select>

      <label>Lig / Grup</label>
      <select value={league} onChange={e=>{
        setLeague(e.target.value);setClub("");
      }}>
        <option value="">Lig seciniz</option>
        {leagues.map(l=>
          <option key={l.id} value={l.id}>
            {l.name}
          </option>
        )}
      </select>

      <label>Kulup</label>
      <select value={club}
        onChange={e=>setClub(e.target.value)}>
        <option value="">Kulup seciniz</option>
        {clubs.map(c=>
          <option key={c.id} value={c.id}>
            {c.name}
          </option>
        )}
      </select>

      {club&&<p>
        Kadro: {players.length} futbolcu
      </p>}

      <p className="muted">
        Kariyer icin ligdeki her kulubun en az
        11 futbolcusu bulunmalidir.
        Butce ve yetenek puanlari simulasyon degerleridir.
      </p>

      <button disabled={
        busy||!manager.trim()||!country||!league||!club
      } onClick={start}>
        Kariyeri baslat
      </button>

      <p role="alert">{error}</p>
    </div>

    <div className="panel">
      <h2>Veri paketleri</h2>
      <p>Gercek futbol verilerini JSON olarak yukleyin.</p>
      <div className="db-actions">
        <button onClick={()=>setEditor(true)}>
          Veritabani editoru
        </button>
        <button disabled={busy} onClick={onBack}>
          Geri don
        </button>
      </div>
    </div>
  </main>;
}