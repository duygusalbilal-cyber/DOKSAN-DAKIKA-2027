import type {CSSProperties} from "react";
import {officialColors} from "./clubColors";

/**
 * Kulüp teması: önce kullanıcının seçtiği renkler (color2 varsa), sonra resmi Türk kulüp renkleri,
 * sonra veritabanındaki kulüp rengi.
 */
export function clubTheme(name:string,color:string,color2?:string):CSSProperties & {"--club-accent":string;"--club-shade":string} {
  const valid=(value?:string)=>!!value&&/^#[0-9a-f]{6}$/i.test(value);
  if(valid(color)&&valid(color2))return {"--club-accent":color,"--club-shade":color2!};
  const known=officialColors(name);
  const [accent,shade]=known??[valid(color)?color:"#6ce7ae","#132c2a"];
  return {"--club-accent":accent,"--club-shade":shade};
}

const icons:Record<string,string> = {
  "Ana Sayfa":"M3 10l9-7 9 7v10h-6v-6H9v6H3z",
  "Sıra":"M8 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6M2 20a6 6 0 0 1 11-3M15 8h6m-3-3 3 3-3 3M21 17h-6m3-3-3 3 3 3",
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
  Medya:"M9 3h6v9a3 3 0 0 1-6 0zM5 11a7 7 0 0 0 14 0M12 18v3m-4 0h8",
  "Yönetim":"M4 21V9l8-5 8 5v12M9 21v-6h6v6M8 12h2m4 0h2",
  Kariyer:"M12 3a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM4 21c0-5 4-8 8-8s8 3 8 8M12 13l-1 3 1 4 1-4z",
  "Sağlık":"M9 3h6v6h6v6h-6v6H9v-6H3V9h6z",
  "İlişkiler":"M8 4a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM16 6a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM2 20c0-4 3-6 6-6s6 2 6 6M14 15c1-1 2-1 2-1 3 0 6 2 6 6",
  "Maç Merkezi":"M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 8l4 3-2 5h-4l-2-5zM12 3v5m9 2-5 1m1 8-3-3m-7 3 3-3m-7-6 5 1",
  "Altyapı":"M12 21V10m0 3C6 13 3 9 3 5c6 0 9 2 9 8m0 1c0-6 3-9 9-10 0 6-4 10-9 10",
  "Veritabanı":"M4 6c0-4 16-4 16 0s-16 4-16 0v12c0 4 16 4 16 0V6M4 12c0 4 16 4 16 0"
};

export function StadiumIcon({name}:{name:string}){
  return <span aria-hidden="true" className="nav-icon"><svg viewBox="0 0 24 24">
    <path d={icons[name]} fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"/>
  </svg></span>;
}
