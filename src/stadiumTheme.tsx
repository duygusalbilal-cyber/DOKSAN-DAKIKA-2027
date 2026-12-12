import type {CSSProperties} from "react";

const official:Record<string,readonly [string,string]> = {
  galatasaray:["#ffc72c","#a71930"],
  fenerbahce:["#ffe145","#11235b"],
  besiktas:["#f4f5f7","#161922"],
  trabzonspor:["#8b1e3f","#4fa3db"],
  basaksehir:["#f26522","#13284b"],
  goztepe:["#ffd200","#c8102e"],
  samsunspor:["#e30613","#ffffff"],
  kasimpasa:["#1b3c8c","#ffffff"],
  konyaspor:["#00843d","#ffffff"],
  antalyaspor:["#e30613","#ffffff"],
  alanyaspor:["#ff7f00","#00843d"],
  kayserispor:["#ffd200","#c8102e"],
  rizespor:["#00843d","#1b4fa0"],
  gaziantep:["#c8102e","#1d1d1b"],
  eyupspor:["#7b2d8e","#ffd200"],
  karagumruk:["#c8102e","#1d1d1b"],
  genclerbirligi:["#c8102e","#1d1d1b"],
  kocaelispor:["#00843d","#1d1d1b"]
};

export function clubTheme(name:string,color:string):CSSProperties & {"--club-accent":string;"--club-shade":string} {
  const key=name.toLocaleLowerCase("tr").normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/ı/g,"i");
  const team=Object.keys(official).find(team=>key.includes(team));
  const [accent,shade]=team?official[team]:[/^#[0-9a-f]{6}$/i.test(color)?color:"#6ce7ae","#132c2a"];
  return {"--club-accent":accent,"--club-shade":shade};
}

const icons:Record<string,string> = {
  "Ana Sayfa":"M3 10l9-7 9 7v10h-6v-6H9v6H3z",
  Merkez:"M3 10l9-7 9 7v10h-6v-6H9v6H3z",
  Kadro:"M3 5h18v14H3z M6 9h4m3 0h5M6 14h4m3 0h5",
  "Karşılaştırma":"M4 7h15m-4-4 4 4-4 4M20 17H5m4-4-4 4 4 4",
  "Puan Durumu":"M4 19V11h4v8m2 0V4h4v15m2 0v-6h4v6M3 20h18",
  Takvim:"M3 6h18v15H3zM7 3v5m10-5v5M3 10h18m-14 5h2m4 0h2m3 0h1",
  Sezon:"M7 4h10v6c0 4-2 6-5 6s-5-2-5-6zM7 6H3c0 5 2 7 5 7M17 6h4c0 5-2 7-5 7M12 16v4m-4 1h8",
  "Kulüp":"M12 3 20 6v6c0 5-3 7-8 9-5-2-8-4-8-9V6z M8 12l3 3 5-6",
  Taktik:"M3 4h18v16H3zM12 4v16m-2-8a2 2 0 1 0 4 0 2 2 0 1 0-4 0M3 8h4v8H3m18-8h-4v8h4",
  Antrenman:"M2 12h20M5 7v10m3-12v14m8-14v14m3-12v10",
  Transfer:"M4 8h15l-4-4m5 12H5l4 4m10-12-4 4M5 16l4-4",
  Finans:"M18 5a7 7 0 1 0 0 14M5 10h10M5 14h9",
  Haberler:"M3 5h18v14H3z M4 7l8 7 8-7",
  "Maç Merkezi":"M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 8l4 3-2 5h-4l-2-5zM12 3v5m9 2-5 1m1 8-3-3m-7 3 3-3m-7-6 5 1",
  "Altyapı":"M12 21V10m0 3C6 13 3 9 3 5c6 0 9 2 9 8m0 1c0-6 3-9 9-10 0 6-4 10-9 10",
  "Veritabanı":"M4 6c0-4 16-4 16 0s-16 4-16 0v12c0 4 16 4 16 0V6M4 12c0 4 16 4 16 0"
};

export function StadiumIcon({name}:{name:string}){
  return <span aria-hidden="true" className="nav-icon"><svg viewBox="0 0 24 24">
    <path d={icons[name]} fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"/>
  </svg></span>;
}
