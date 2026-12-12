/** Türk kulüplerinin resmi forma renkleri (birincil, ikincil). */
type Pair=readonly [string,string];

export const normalizeClub=(name:string)=>name.toLocaleLowerCase("tr").normalize("NFD")
  .replace(/[̀-ͯ]/g,"").replace(/ı/g,"i").replace(/[^a-z0-9 ]+/g," ").replace(/\s+/g," ").trim();

/** Ada içinde geçmesi yeterli olan, başka kulüple karışmayan anahtarlar. */
const contains:Record<string,Pair>={
  galatasaray:["#ffc72c","#a71930"], fenerbahce:["#ffe145","#11235b"], besiktas:["#f4f5f7","#161922"],
  trabzonspor:["#8b1e3f","#4fa3db"], basaksehir:["#f26522","#13284b"], goztepe:["#ffd200","#c8102e"],
  samsunspor:["#e30613","#ffffff"], kasimpasa:["#1b3c8c","#ffffff"], konyaspor:["#00843d","#ffffff"],
  antalyaspor:["#e30613","#ffffff"], alanyaspor:["#ff7f00","#00843d"], kayserispor:["#ffd200","#c8102e"],
  rizespor:["#00843d","#1b4fa0"], eyupspor:["#7b2d8e","#ffd200"], karagumruk:["#c8102e","#1d1d1b"],
  kocaelispor:["#00843d","#1d1d1b"], erzurumspor:["#1b4fa0","#ffffff"], bursaspor:["#00843d","#ffffff"],
  sivasspor:["#e30613","#ffffff"], boluspor:["#e30613","#ffffff"], pendikspor:["#8b1e3f","#ffffff"],
  istanbulspor:["#ffd200","#1d1d1b"], keciorengucu:["#6a1b9a","#ffffff"], umraniyespor:["#e30613","#ffffff"],
  bandirmaspor:["#e30613","#13284b"], orduspor:["#8b1e3f","#4fa3db"], hatayspor:["#7a1e3a","#ffffff"],
  elazigspor:["#8b1e3f","#ffffff"], sanliurfaspor:["#00843d","#ffd200"], ankaragucu:["#ffd200","#13284b"],
  altinordu:["#c8102e","#13284b"], sakaryaspor:["#00843d","#1d1d1b"], eskisehirspor:["#e30613","#1d1d1b"],
  balikesirspor:["#e30613","#ffffff"], bucaspor:["#ffd200","#13284b"], zonguldakspor:["#e30613","#13284b"],
  giresunspor:["#00843d","#ffffff"], manisaspor:["#1d1d1b","#ffffff"]
};
/** Yalnızca tam ad eşleşmesinde kullanılan anahtarlar. */
const exact:Record<string,Pair>={
  "gaziantep fk":["#c8102e","#1d1d1b"], "genclerbirligi":["#c8102e","#1d1d1b"], "genclerbirligi sk":["#c8102e","#1d1d1b"],
  "amed sfk":["#00843d","#e30613"], "amedspor":["#00843d","#e30613"], "corum belediyespor":["#e30613","#1d1d1b"], "corum fk":["#e30613","#1d1d1b"],
  "bodrumspor":["#0b8e36","#ffffff"], "bodrum fk":["#0b8e36","#ffffff"], "sariyer":["#1b3c8c","#ffffff"],
  "adana demirspor":["#13284b","#4fa3db"], "1461 trabzon":["#7a1e3a","#4fa3db"], "karsiyaka":["#00843d","#c8102e"],
  "altay":["#1d1d1b","#ffffff"], "batman petrolspor":["#e30613","#1d1d1b"], "adanaspor":["#f26522","#ffffff"], "yeni malatyaspor":["#ffd200","#1d1d1b"]
};

export function officialColors(name:string):Pair|undefined{
  const key=normalizeClub(name);
  if(exact[key])return exact[key];
  const team=Object.keys(contains).find(team=>key.replace(/ /g,"").includes(team));
  return team?contains[team]:undefined;
}
