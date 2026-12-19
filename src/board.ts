/**
 * Yönetim kurulu: haftalık güven değişimi, uyarı/ültimatom, kovulma kararı ve sezon hedefleri.
 * Güven ondalıklı tutulur (boardExact) ki küçük etkiler kaybolmasın.
 */
export interface BoardState {
 exact?:number;
 /** Uyarı verilen sezon ve ültimatomun bittiği finans haftası. */
 warnedSeason?:number;
 ultimatum?:number;
 /** Sezonun ikincil hedefleri. */
 goals?:{season:number;finance:boolean;youth:boolean};
 /** Sezon boyunca 21 yaş altı oyunculara verilen dakika. */
 youthMinutes?:number;
 youthSeason?:number;
}

export interface BoardWeekInput {
 board:number;
 result:number|null;
 opponentRatio:number;
 position:number;
 target:number;
 week:number;
 seasonWeek:number;
 season:number;
 balance:number;
 weeklyNet:number;
 fans:number;
 pressure:number;
}

export function confidenceLabel(v:number){return v>=80?"Tam destek":v>=65?"Güveniyor":v>=50?"Memnun":v>=35?"Endişeli":v>=20?"Sabrı azalıyor":"Görevden alma eşiğinde";}

export function boardWeek(state:BoardState,i:BoardWeekInput){
 let exact=state.exact??i.board;
 const factors:string[]=[];
 if(i.result!==null){
  const r=Math.sign(i.result);
  const d=r>0?2+(i.opponentRatio>1.08?1:0):r<0?-2-(i.opponentRatio<.92?1:0):(i.opponentRatio<.92?-.5:.3);
  exact+=d;
 }
 if(i.seasonWeek>=8){
  const gap=i.position-i.target;
  if(gap<=0)exact+=.4;else{exact-=.5*Math.min(4,gap);factors.push("Ligdeki sıralama hedefin gerisinde.");}
 }
 if(i.balance<0){exact-=1;factors.push("Kulüp kasası ekside.");}
 else if(i.weeklyNet<0&&i.balance<Math.abs(i.weeklyNet)*15){exact-=.5;factors.push("Kulüp düzenli zarar ediyor.");}
 if(i.fans<30){exact-=.7;factors.push("Taraftar tepkisi yönetimi rahatsız ediyor.");}else if(i.fans>75)exact+=.3;
 if(i.pressure>75)exact-=1;
 exact=Math.max(0,Math.min(100,exact));
 const board=Math.round(exact);
 const news:string[]=[];
 let {warnedSeason,ultimatum}=state;
 let sacked=false;
 if(board<30&&warnedSeason!==i.season&&ultimatum===undefined&&i.seasonWeek>=4){
  ultimatum=i.week+5;warnedSeason=i.season;
  news.push(`Yönetim uyarısı · Yönetim kurulu sonuçlardan memnun değil. Önümüzdeki 5 hafta içinde durum düzelmezse göreviniz tehlikeye girecek.${factors.length?" "+factors.join(" "):""}`);
 }
 if(ultimatum!==undefined&&i.week>=ultimatum){
  if(board<30)sacked=true;
  else news.push("Yönetim kurulu · Son haftalardaki toparlanma sonrası uyarı kaldırıldı.");
  ultimatum=undefined;
 }
 if(board<=10&&i.seasonWeek>=6)sacked=true;
 return {board,state:{...state,exact,warnedSeason,ultimatum} as BoardState,news,sacked,factors};
}

/** Sezon sonu ikincil hedef değerlendirmesi. */
export function secondaryReview(goals:BoardState["goals"],seasonNet:number|undefined,youthMinutes:number){
 const lines:string[]=[];let delta=0;
 if(goals?.finance&&seasonNet!==undefined){
  if(seasonNet>=0){delta+=4;lines.push("Finans hedefi tuttu: sezon kârla kapandı.");}
  else{delta-=4;lines.push("Finans hedefi tutmadı: sezon zararla kapandı.");}
 }
 if(goals?.youth){
  if(youthMinutes>=1000){delta+=3;lines.push(`Genç oyuncu hedefi tuttu: 21 yaş altına ${youthMinutes} dakika.`);}
  else{delta-=3;lines.push(`Genç oyuncu hedefi tutmadı: 21 yaş altına ${youthMinutes}/1000 dakika.`);}
 }
 return {delta,lines};
}
