/**
 * Yardımcı antrenörün maç sonu raporu. Bütün cevaplar maçın gerçek verisinden (şut kaydı, xG, oyuncu puanları,
 * taktik değişikliği zamanları, istatistikler) üretilir. Kesin olarak belirlenemeyen nedenler olasılık diliyle yazılır.
 */
import type {Player} from "./engine";
import type {Live} from "./liveMatch";
import {liveRating} from "./liveMatch";
import type {ShotRecord} from "./matchModel";

export interface TacticLogEntry {minute:number;label:string}
export interface ReportSection {question:string;answer:string[]}

const kindText:Record<string,string>={open:"akan oyundan bir şut",header:"kafa vuruşu",oneOnOne:"bire bir pozisyon",longShot:"uzak mesafeli şut",freeKick:"doğrudan frikik",penalty:"penaltı"};
const fmt=(v:number)=>v.toFixed(2);

function xgBetween(shots:ShotRecord[],side:0|1,from:number,to:number){return shots.filter(s=>s.side===side&&s.minute>from&&s.minute<=to).reduce((a,s)=>a+s.xg,0);}

/** players: kendi kadromuz (puanlar için); everyone: isimler için iki takımın oyuncuları. */
export function matchReport(live:Live,own:0|1,players:Player[],tacticLog:TacticLogEntry[]=[],everyone:Player[]=players):ReportSection[]{
  const opp=(1-own) as 0|1, shots=live.shotLog??[];
  const name=(id:number)=>everyone.find(p=>p.id===id)?.name??"Rakip oyuncu";
  const [gf,ga]=[live.score[own],live.score[opp]], [xf,xa]=[live.xg[own],live.xg[opp]];
  const result=gf>ga?"galibiyet":gf<ga?"mağlubiyet":"beraberlik";
  const sections:ReportSection[]=[];
  const share=Math.round(100*live.possession[own]/Math.max(1,live.possession[0]+live.possession[1]));
  const bigFor=live.bigChances?.[own]??0, bigAgainst=live.bigChances?.[opp]??0;
  const setGoals=(side:0|1)=>shots.filter(s=>s.side===side&&s.outcome==="goal"&&(s.setPiece||s.kind==="penalty"||s.kind==="freeKick")).length;

  // Neden kazandık / kaybettik / berabere kaldık?
  const why:string[]=[];
  why.push(`Beklenen gol ${fmt(xf)} – ${fmt(xa)}, şut ${live.shots[own]} – ${live.shots[opp]}, büyük fırsat ${bigFor} – ${bigAgainst}, topa sahip olma %${share}.`);
  const dominance=xf-xa;
  if(result==="galibiyet")why.push(dominance>.5?"Galibiyet büyük olasılıkla oyun üstünlüğünden geldi: daha kaliteli pozisyonlar ürettik.":
    dominance<-.3?"Pozisyon kalitesinde rakip daha iyiydi; galibiyette bitiricilik ve şans payı yüksek görünüyor.":"Dengeli bir maçtı; farkı büyük olasılıkla fırsat değerlendirme yarattı.");
  if(result==="mağlubiyet")why.push(dominance<-.5?"Rakip daha kaliteli pozisyonlar üretti; mağlubiyet büyük olasılıkla oyunun gidişatını yansıtıyor.":
    dominance>.3?`Daha fazla beklenen gol ürettik ama ${fmt(xf)} xG'yi ${gf} gole çevirebildik; sonuç oyunu tam yansıtmıyor olabilir.`:"Pozisyonlar dengeliydi; fark muhtemelen bitiricilikte ve kritik anlarda oluştu.");
  if(result==="beraberlik")why.push(Math.abs(dominance)<.4?"İki takım da benzer kalitede pozisyon üretti; beraberlik makul görünüyor.":
    dominance>0?"Beklenen gollere göre kazanmaya daha yakın taraf biz görünüyoruz; pozisyonları değerlendiremedik.":"Rakip daha tehlikeliydi; bir puan kârlı sayılabilir.");
  if(gf-xf>=1)why.push(`Bitiricilik beklentinin üstündeydi (+${fmt(gf-xf)} gol).`);
  if(xf-gf>=1)why.push(`Bitiricilik beklentinin altında kaldı (${fmt(gf-xf)} gol).`);
  if(setGoals(own))why.push(`Gollerimizin ${setGoals(own)} tanesi duran toptan geldi.`);
  const reds=live.timeline.filter(e=>e.kind==="red");
  for(const r of reds)why.push(`${r.minute}′ ${r.side===own?"bizim":"rakibin"} kırmızı kartı maçın dengesini etkilemiş olabilir.`);
  const vars=live.timeline.filter(e=>e.kind==="var");
  if(vars.length)why.push(`VAR ${vars.length} kez müdahale etti.`);
  sections.push({question:result==="galibiyet"?"Neden kazandık?":result==="mağlubiyet"?"Neden kaybettik?":"Neden berabere kaldık?",answer:why});

  // Neden gol yedik?
  const conceded=shots.filter(s=>s.side===opp&&s.outcome==="goal");
  if(conceded.length){
    const lines=conceded.map(s=>`${s.minute}′ ${name(s.player)} – ${kindText[s.kind]??"şut"} (xG ${fmt(s.xg)})${s.xg<.08?": düşük olasılıklı bir pozisyondu":s.xg>=.35?": net bir gol fırsatı verdik":""}.`);
    const fromSet=setGoals(opp);
    if(fromSet)lines.push(`Yenilen ${conceded.length} golün ${fromSet} tanesi duran toptan.`);
    const late=conceded.filter(s=>s.minute>=75).length;
    if(late>=1&&conceded.length>=2)lines.push(`${late} gol son çeyrekte geldi; yorgunluk veya konsantrasyon düşüşü etkili olmuş olabilir.`);
    sections.push({question:"Neden gol yedik?",answer:lines});
  }

  // Etkili ve yetersiz oyuncular
  const rated=players.filter(p=>(live.minutes[p.id]??0)>=30).map(p=>({p,r:liveRating(live,p,own)??6})).sort((a,b)=>b.r-a.r);
  if(rated.length){
    sections.push({question:"Hangi oyuncular etkiliydi?",answer:rated.slice(0,3).map(({p,r})=>{
      const st=live.players[p.id];
      const notes=[st?.goals?`${st.goals} gol`:"",st?.assists?`${st.assists} asist`:"",st?.keyPasses?`${st.keyPasses} kilit pas`:"",st?.saves?`${st.saves} kurtarış`:""].filter(Boolean).join(", ");
      return `${p.name} (${r.toFixed(1)})${notes?` – ${notes}`:""}.`;
    })});
    const weak=rated.filter(x=>x.r<6.4&&(live.minutes[x.p.id]??0)>=45).slice(-3).reverse();
    sections.push({question:"Hangi oyuncular yetersiz kaldı?",answer:weak.length?weak.map(({p,r})=>{
      const st=live.players[p.id];
      return `${p.name} (${r.toFixed(1)})${(st?.fouls??0)>=3?` – ${st?.fouls} faul`:""}${st?.yellow?" – sarı kart":""}${(st?.shots??0)>=3&&!(st?.goals)?` – ${st?.shots} şut, gol yok`:""}.`;
    }):["Belirgin biçimde beklentinin altında kalan oyuncu yok."]});
  }

  // Taktik değişikliklerinin sonucu
  if(tacticLog.length){
    sections.push({question:"Taktik değişiklikleri nasıl sonuç verdi?",answer:tacticLog.slice(-4).map(t=>{
      const end=live.endMinute??90, span=Math.min(15,end-t.minute);
      if(span<5)return `${t.minute}′ ${t.label}: etkisini ölçmek için yeterli süre kalmadı.`;
      const before=[xgBetween(shots,own,t.minute-span,t.minute),xgBetween(shots,opp,t.minute-span,t.minute)];
      const after=[xgBetween(shots,own,t.minute,t.minute+span),xgBetween(shots,opp,t.minute,t.minute+span)];
      const goals=live.timeline.filter(e=>(e.kind==="goal"||e.kind==="penalty")&&e.minute>t.minute&&e.minute<=t.minute+span);
      const delta=(after[0]-after[1])-(before[0]-before[1]);
      const verdict=delta>.25?"olumlu etki yapmış görünüyor":delta<-.25?"beklenen etkiyi yapmamış görünüyor":"belirgin bir fark yaratmadı";
      return `${t.minute}′ ${t.label}: önceki ${span} dk xG ${fmt(before[0])}–${fmt(before[1])}, sonraki ${span} dk ${fmt(after[0])}–${fmt(after[1])}${goals.length?` (${goals.filter(g=>g.side===own).length}–${goals.filter(g=>g.side===opp).length} gol)`:""}; ${verdict}.`;
    })});
  }

  // Bir sonraki maç için öneriler
  const next:string[]=[];
  const a=live.analysis?.teams;
  if(setGoals(opp)>=1)next.push("Duran top savunmasını gözden geçirin (Taktik → Duran toplar → savunma türü).");
  if(share<42&&dominance<0)next.push("Orta sahada üstünlük kaybedildi; daha kontrollü bir oyun planı veya ek bir orta saha oyuncusu düşünülebilir.");
  if(live.shots[own]>=12&&xf/Math.max(1,live.shots[own])<.08)next.push("Çok şut çektik ama pozisyon kalitesi düşüktü; yaratıcı roller (ileri oyun kurucu, iç forvet) daha iyi fırsat üretebilir.");
  if(a&&a[own].passAtt>0&&a[own].passOk/a[own].passAtt<.75)next.push(`Pas isabeti %${Math.round(100*a[own].passOk/a[own].passAtt)}; rakip baskısına karşı daha direkt oyun denenebilir.`);
  const flank=shots.filter(s=>s.side===opp);
  const left=flank.filter(s=>s.y<35).length, right=flank.filter(s=>s.y>65).length;
  if(flank.length>=6&&Math.max(left,right)>=flank.length*.5)next.push(`Rakip şutlarının çoğu ${(own===0)===(left>right)?"sol":"sağ"} kanadımızdan geldi; o tarafta savunma desteği artırılabilir.`);
  const tired=players.filter(p=>(live.condition?.[p.id]??100)<62&&(live.minutes[p.id]??0)>=80);
  if(tired.length)next.push(`${tired.map(p=>p.name).slice(0,3).join(", ")} maçı çok yorgun bitirdi; bir sonraki maçta rotasyon düşünülebilir.`);
  if(!next.length)next.push("Belirgin bir zaaf görünmüyor; aynı plan korunabilir.");
  sections.push({question:"Bir sonraki maçta neyi değiştirmeliyiz?",answer:next});
  return sections;
}
