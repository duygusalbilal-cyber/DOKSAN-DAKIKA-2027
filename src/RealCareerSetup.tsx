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
  const [levels,setLevels]=useState({pro:true,pgl:true,amateur:false});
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

  const tierNames:Record<number,string>=country==="TUR"?{1:"Süper Lig",2:"TFF 1. Lig",3:"TFF 2. Lig",4:"TFF 3. Lig",5:"Profesyonelliğe Geçiş Ligi",6:"Süper Amatör il ligleri",7:"1. Amatör il ligleri"}:{};
  const tiers=[...new Set(leagues.map(l=>l.tier))].sort((a,b)=>a-b);
  const selectedTier=leagues.find(l=>l.id===league)?.tier??0;
  const pyramid=country==="TUR"?leagues.filter(l=>(l.tier<=4&&levels.pro)||(l.tier===5&&(levels.pgl||selectedTier>=5))||(l.tier>=6&&(levels.amateur||selectedTier>=6))).map(l=>l.id):[];
  const pyramidClubs=db?.clubs.filter(c=>pyramid.includes(c.leagueId)||c.leagueId===league).length??0;
  const generatedSquad=players.some(p=>p.generated);

  async function start(){
    try{
      if(!db)throw Error("Veritabanı bulunamadı");
      const c=createRealCareer(db,manager,league,club,[...new Set([...extra,...pyramid])].filter(id=>id!==league));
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
        {tiers.map(tier=><optgroup key={tier} label={`${tier}. kademe${tierNames[tier]?" · "+tierNames[tier]:""}`}>
          {leagues.filter(l=>l.tier===tier).map(l=>
            <option key={l.id} value={l.id}>
              {l.name}
            </option>
          )}
        </optgroup>)}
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

      {country==="TUR"&&<fieldset className="pyramid-picker">
        <legend>Türkiye lig piramidi (yükselme ve düşme ile)</legend>
        <label className="pick"><input type="checkbox" checked={levels.pro} onChange={e=>setLevels({...levels,pro:e.target.checked})}/>
          Profesyonel ligler · Süper Lig, 1. Lig, 2. Lig (2 grup), 3. Lig (3 grup)</label>
        <label className="pick"><input type="checkbox" checked={levels.pgl||selectedTier>=5} disabled={selectedTier>=5} onChange={e=>setLevels({...levels,pgl:e.target.checked})}/>
          Profesyonelliğe Geçiş Ligi · 12 grup (eski BAL)</label>
        <label className="pick"><input type="checkbox" checked={levels.amateur||selectedTier>=6} disabled={selectedTier>=6} onChange={e=>setLevels({...levels,amateur:e.target.checked})}/>
          Amatör il ligleri · 81 il (gerçek kulüpler: Düzce, Bursa, Ankara, Bilecik, Nevşehir; diğer iller temsili)</label>
        <p className="muted">Kariyerde {pyramidClubs} kulüp simüle edilecek.
          {(levels.amateur||selectedTier>=6)?" Amatör ligler kayıt dosyasını büyütür; telefonda haftalar biraz daha yavaş ilerleyebilir.":""}</p>
        <p className="muted">1. Lig kadroları Wikipedia kulüp sayfalarından gelir (Boluspor hariç). 2. Lig, 3. Lig, PGL ve amatör liglerde kulüp adları gerçek 2026/27 listelerinden gelir, oyuncular oyun tarafından üretilir.</p>
      </fieldset>}

      <details>
        <summary>Eş zamanlı simüle edilecek diğer ligler ({extra.filter(id=>id!==league).length})</summary>
        <div className="league-picker">{db?.leagues.filter(l=>l.id!==league).map(l=><label className="pick" key={l.id}>
          <input type="checkbox" checked={extra.includes(l.id)} onChange={e=>setExtra(e.target.checked?[...extra,l.id]:extra.filter(id=>id!==l.id))}/>
          {db.countries.find(country=>country.id===l.countryId)?.name} · {l.name}
        </label>)}</div>
      </details>
      {club&&<p>
        Kadro: {players.length} futbolcu{generatedSquad?" (oyun tarafından üretilen kadro)":""}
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