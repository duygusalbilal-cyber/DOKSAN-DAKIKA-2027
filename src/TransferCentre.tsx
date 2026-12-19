import {useMemo,useState} from "react";
import {createPortal} from "react-dom";
import type {Player} from "./engine";
import {buy,configure,management,transferWindow,canRelease} from "./management";
import type {ManagedCareer} from "./management";
import {reserves,scoutReport,transferInterest,transferTerms} from "./clubOperations";
import {weeklyWage} from "./playerRatings";
import {RatingStars} from "./CareerViews";
import {applyExtras,bonusEffect,clubOfferValue,playingTimeEffect,playingTimeOptions,sellOnValue,swapValue} from "./negotiation";
import type {SquadStatus} from "./relations";
import {estimate,knowledgeOf} from "./scouting";

const money=(value:number)=>new Intl.NumberFormat("tr-TR",{style:"currency",currency:"EUR",notation:Math.abs(value)>=1e6?"compact":"standard",maximumFractionDigits:Math.abs(value)>=1e6?1:0}).format(value);
type SortKey="name"|"age"|"position"|"ability"|"potential"|"value"|"interest";

/** Satıcı kulübün istediği bonservis: değer, oyuncunun takımdaki önemi ve kulübün mali durumu. */
export function askingPrice(c:ManagedCareer,p:Player){
 if(p.clubId<0)return 0;
 const m=management(c);
 const release=m.releaseClauses?.[p.id];
 if(release)return release;
 const club=c.clubs.find(x=>x.id===p.clubId);
 const squad=c.players.filter(x=>x.clubId===p.clubId&&!x.retired);
 const rank=squad.slice().sort((a,b)=>b.ability-a.ability).findIndex(x=>x.id===p.id);
 const depth=squad.filter(x=>x.position===p.position).length;
 const importance=rank<0?1:rank<5?1.35:rank<11?1.18:rank<16?1:.86;
 const age=p.age&&p.age<=21?1.12:p.age>=31?.85:1;
 const need=depth<4?1.15:1;
 const broke=club&&club.budget<0?.85:1;
 return Math.max(10000,Math.round(Math.max(10000,p.value)*importance*age*need*broke/1000)*1000);
}

/** Oyuncunun haftalık maaş beklentisi. */
export function wageDemand(c:ManagedCareer,p:Player){
 const club=c.clubs.find(x=>x.id===c.clubId);
 const step=(p.ability-(club?.strength??60))/100;
 return Math.round(weeklyWage(p)*(1.05+Math.max(-.1,step))/50)*50;
}

interface Talks {id:number;stage:"club"|"player"|"done";loan:boolean;fee:number;asking:number;rounds:number;installments:number;obligation:number;
 wage:number;years:number;signing:number;release:number;goalBonus:number;agentFee:number;log:string[];agreedFee?:number;demand?:number;
 sellOn:number;swapId?:number;appearanceBonus:number;successBonus:number;playingTime:SquadStatus}

export default function TransferCentre({c,busy,apply,onPlayer,onScout}:{c:ManagedCareer;busy:boolean;apply:(action:()=>ManagedCareer)=>void;onPlayer:(id:number)=>void;onScout:(id:number)=>void}){
 const m=management(c);
 const own=c.clubs.find(x=>x.id===c.clubId)!;
 const [query,setQuery]=useState(""),[position,setPosition]=useState(""),[league,setLeague]=useState(""),[club,setClub]=useState("");
 const [minAge,setMinAge]=useState(15),[maxAge,setMaxAge]=useState(40),[maxValue,setMaxValue]=useState(0),[status,setStatus]=useState("");
 const [sort,setSort]=useState<{key:SortKey;dir:number}>({key:"ability",dir:-1}),[offset,setOffset]=useState(0);
 const [talks,setTalks]=useState<Talks>();
 const shortlist=m.scoutShortlist??[];
 const clubById=useMemo(()=>new Map(c.clubs.map(x=>[x.id,x])),[c.clubs]);
 const leagueName=(clubId:number)=>c.leagues?.find(l=>l.id===clubById.get(clubId)?.leagueId)?.name??"";
 const budget=own.budget-reserves(m,own.id);
 const potential=(p:Player)=>{const report=scoutReport(m,p);return report?.ready?Math.round((report.low+report.high)/2):undefined;};
 const rows=useMemo(()=>{
   const q=query.toLocaleLowerCase("tr");
   const list=c.players.filter(p=>!p.retired&&p.clubId!==c.clubId&&
     (!position||p.position===position)&&(!q||p.name.toLocaleLowerCase("tr").includes(q))&&
     (!league||clubById.get(p.clubId)?.leagueId===league)&&(!club||p.clubId===Number(club))&&
     (!p.age||p.age>=minAge&&p.age<=maxAge)&&(!maxValue||p.value<=maxValue)&&
     (status!=="free"||p.clubId<0)&&(status!=="short"||shortlist.includes(p.id)));
   const key=(p:Player):number|string=>sort.key==="name"?p.name:sort.key==="position"?["KL","DF","OS","FV","?"].indexOf(p.position):
     sort.key==="potential"?potential(p)??0:sort.key==="interest"?transferInterest(c,m,p,wageDemand(c,p)):p[sort.key]??0;
   return list.sort((a,b)=>{const x=key(a),y=key(b);return sort.dir*(typeof x==="string"?x.localeCompare(String(y),"tr"):x-Number(y));});
 // eslint-disable-next-line react-hooks/exhaustive-deps
 },[c.players,query,position,league,club,minAge,maxAge,maxValue,status,sort,shortlist.length]);

 function open(p:Player,loan=false){
   const asking=loan?Math.ceil(Math.max(10000,p.value)*.12):askingPrice(c,p);
   const demand=wageDemand(c,p);
   setTalks({id:p.id,stage:p.clubId<0?"player":"club",loan,fee:p.clubId<0?0:Math.round(asking*.85/1000)*1000,asking,rounds:0,installments:1,obligation:0,
     wage:demand,years:loan?1:3,signing:0,release:0,goalBonus:0,agentFee:Math.round(Math.max(10000,p.value)*.04/1000)*1000,demand,
     sellOn:0,appearanceBonus:0,successBonus:0,playingTime:"Rotasyon",
     log:[p.clubId<0?`${p.name} serbest; doğrudan sözleşme görüşmesine geçildi.`:`${clubById.get(p.clubId)?.name} ${loan?"kiralık bedel":"bonservis"} için ${money(asking)} istiyor.`]});
 }
 const target=talks?c.players.find(p=>p.id===talks.id):undefined;

 function offerClub(){
   if(!talks||!target)return;
   if(!canRelease(c,target.id)){setTalks({...talks,stage:"done",log:[`${clubById.get(target.clubId)?.name} oyuncuyu satmayı reddetti: kadrosu yetersiz kalır.`,...talks.log]});return;}
   // Etkin değer: bonservis − taksit indirimi + takas oyuncusunun değeri + sonraki satıştan payın beklenen değeri.
   const swap=c.players.find(p=>p.id===talks.swapId);
   const ratio=clubOfferValue(c,target,talks.fee,talks.installments,talks.loan?0:talks.sellOn,talks.loan?undefined:swap)/talks.asking;
   if(ratio>=.98){
     setTalks({...talks,stage:"player",agreedFee:talks.fee,log:[`Kulüpler ${money(talks.fee)} bedelde anlaştı${talks.installments>1?` (${talks.installments} taksit)`:""}. Şimdi oyuncuyla görüşme.`,...talks.log]});
   }else if(ratio>=.78&&talks.rounds<3){
     const counter=Math.round((talks.fee+talks.asking)/2*1.03/1000)*1000;
     setTalks({...talks,rounds:talks.rounds+1,asking:Math.max(counter,talks.fee+1000),log:[`Karşı teklif: ${money(Math.max(counter,talks.fee+1000))}. (${3-talks.rounds} pazarlık hakkı kaldı)`,...talks.log]});
   }else if(talks.rounds>=3){
     setTalks({...talks,stage:"done",log:["Satıcı kulüp görüşmeleri kesti.",...talks.log]});
   }else{
     setTalks({...talks,rounds:talks.rounds+1,log:[`Teklif reddedildi. Kulüp en az ${money(talks.asking)} bekliyor.`,...talks.log]});
   }
 }
 function offerPlayer(){
   if(!talks||!target)return;
   const time=playingTimeEffect(c,target,talks.playingTime);
   const interest=transferInterest(c,m,target,talks.wage+talks.signing/Math.max(52,talks.years*52))+(talks.goalBonus>0?2:0)+(talks.agentFee>=target.value*.05?3:0)-(talks.release&&talks.release<target.value*1.5?4:0)
     +time.effect+bonusEffect(talks.wage,talks.appearanceBonus,talks.successBonus);
   if(time.effect<=-10){setTalks({...talks,rounds:talks.rounds+1,log:[`${target.name} “${talks.playingTime}” statüsünü kabul etmiyor; kendini en az “${time.realistic}” olarak görüyor.`,...talks.log]});return;}
   if(interest>=50){
     setTalks({...talks,stage:"done",log:[`${target.name} kişisel şartları kabul etti (istek ${Math.round(interest)}/100). Transferi tamamlayabilirsin.`,...talks.log]});
   }else if(interest>=32&&talks.rounds<6){
     const demand=Math.round(Math.max(talks.wage*1.12,talks.demand??0)/50)*50;
     setTalks({...talks,rounds:talks.rounds+1,demand,log:[`Menajer haftalık ${money(demand)} ve imza parası istiyor (istek ${Math.round(interest)}/100).`,...talks.log]});
   }else{
     setTalks({...talks,stage:"done",agreedFee:undefined,log:[`${target.name} teklifi reddetti; kulübün projesi ilgisini çekmiyor (istek ${Math.round(interest)}/100).`,...talks.log]});
   }
 }
 function complete(){
   if(!talks||!target)return;
   const fee=talks.loan?talks.agreedFee??talks.asking:talks.agreedFee??0;
   apply(()=>{
     const quoted=target.clubId<0?c:configure(c,{transferQuotes:{...m.transferQuotes,[target.id]:{fee,expires:(m.financeWeek??0)+2}}});
     const seller=target.clubId;
     const bought=buy(quoted,target.id,fee,talks.wage,talks.years,talks.loan,transferTerms({installments:talks.installments,signing:talks.signing,
       release:talks.release,goalBonus:talks.goalBonus,agentFee:talks.agentFee,buyObligation:talks.loan?talks.obligation:0}));
     // Ek maddeler: takas, sonraki satıştan pay, bonuslar ve forma süresi sözü (takip edilir).
     return applyExtras(bought,target.id,seller,{sellOn:talks.loan?0:talks.sellOn,swapId:talks.loan?undefined:talks.swapId,
       appearanceBonus:talks.appearanceBonus,successBonus:talks.successBonus,playingTime:talks.playingTime});
   });
   setTalks(undefined);
 }
 const agreedPlayer=talks?.stage==="done"&&talks.log[0]?.includes("kabul etti");
 const head=(key:SortKey,label:string)=><th aria-sort={sort.key===key?(sort.dir===1?"ascending":"descending"):"none"}>
   <button className="text-button" onClick={()=>{setSort({key,dir:sort.key===key?-sort.dir:key==="name"||key==="position"||key==="age"?1:-1});setOffset(0);}}>{label}{sort.key===key?(sort.dir===1?" ↑":" ↓"):""}</button></th>;
 const host=typeof document!=="undefined"?document.querySelector(".stadium-shell")??document.body:undefined;

 return <div className="transfer-centre">
   <div className="tc-head">
     <div><small>KULLANILABİLİR BÜTÇE</small><b>{money(budget)}</b></div>
     <div><small>TRANSFER DÖNEMİ</small><b className={transferWindow(c)?"good-text":"bad-text"}>{transferWindow(c)?"Açık":"Kapalı"}</b></div>
     <div><small>İZLEME LİSTESİ</small><b>{shortlist.length}</b></div>
     <div><small>BULUNAN</small><b>{rows.length.toLocaleString("tr-TR")}</b></div>
   </div>
   <div className="tc-filters">
     <label>Oyuncu ara<input value={query} onChange={e=>{setQuery(e.target.value);setOffset(0);}} placeholder="Ad"/></label>
     <label>Mevki<select value={position} onChange={e=>{setPosition(e.target.value);setOffset(0);}}><option value="">Tümü</option>
       {[["KL","Kaleci"],["DF","Defans"],["OS","Orta saha"],["FV","Forvet"]].map(([v,l])=><option key={v} value={v}>{l}</option>)}</select></label>
     <label>Lig<select value={league} onChange={e=>{setLeague(e.target.value);setClub("");setOffset(0);}}><option value="">Tüm ligler</option>
       {[...new Set((c.leagues??[]).map(l=>l.tier))].sort((a,b)=>a-b).map(tier=><optgroup key={tier} label={`${tier}. kademe`}>
         {(c.leagues??[]).filter(l=>l.tier===tier).map(l=><option key={l.id} value={l.id}>{l.name}</option>)}</optgroup>)}</select></label>
     <label>Kulüp<select value={club} onChange={e=>{setClub(e.target.value);setOffset(0);}}><option value="">Tümü</option>
       {c.clubs.filter(x=>x.id!==c.clubId&&(!league||x.leagueId===league)).sort((a,b)=>a.name.localeCompare(b.name,"tr")).map(x=><option key={x.id} value={x.id}>{x.name}</option>)}</select></label>
     <label>Yaş {minAge}–{maxAge}<span className="tc-range"><input type="number" min="15" max="45" value={minAge} onChange={e=>{setMinAge(+e.target.value);setOffset(0);}}/>
       <input type="number" min="15" max="45" value={maxAge} onChange={e=>{setMaxAge(+e.target.value);setOffset(0);}}/></span></label>
     <label>En fazla değer<select value={maxValue} onChange={e=>{setMaxValue(+e.target.value);setOffset(0);}}><option value={0}>Sınırsız</option>
       {[100000,500000,1000000,5000000,10000000,25000000,50000000].map(v=><option key={v} value={v}>{money(v)}</option>)}</select></label>
     <label>Durum<select value={status} onChange={e=>{setStatus(e.target.value);setOffset(0);}}><option value="">Tümü</option><option value="free">Serbest oyuncular</option><option value="short">İzleme listem</option></select></label>
   </div>
   <div className="tablewrap"><table className="tc-table"><thead><tr>
     {head("name","Oyuncu")}{head("age","Yaş")}{head("position","Mvk")}<th>Kulüp</th>{head("ability","Yetenek")}{head("potential","Potansiyel")}{head("value","Değer")}{head("interest","İlgi")}<th>İşlem</th>
   </tr></thead><tbody>{rows.slice(offset,offset+40).map(p=>{
     const interest=Math.round(transferInterest(c,m,p,wageDemand(c,p)));const pot=potential(p);
     return <tr key={p.id}>
       <td><button className="text-button" onClick={()=>onPlayer(p.id)}>{p.name}</button>{p.nationality?<small> {p.nationality}</small>:null}</td>
       <td>{p.age||"—"}</td><td><span className={`pos pos-${p.position==="?"?"X":p.position}`}>{p.position}</span></td>
       <td>{p.clubId<0?<i>Serbest</i>:<>{clubById.get(p.clubId)?.name}<small className="tc-league">{leagueName(p.clubId)}</small></>}</td>
       <td>{(()=>{const k=knowledgeOf(c,m,p);if(k>=60)return <RatingStars value={p.ability}/>;const r=estimate(p.ability,k,p.id+7);return <span title={`Bilgi düzeyi %${k} · tahmini aralık`}>{r.low}–{r.high}</span>;})()}</td><td>{pot!==undefined?<RatingStars value={pot}/>:<span className="muted" title="Gözlemci raporu gerekli">?</span>}</td>
       <td>{money(p.value)}</td>
       <td><span className={`tc-interest ${interest>=55?"good":interest>=40?"mid":"bad"}`} title="Oyuncunun kulübünüze ilgisi">{interest}</span></td>
       <td className="tc-actions">
         <button className="ghost" title="İzleme listesi" aria-pressed={shortlist.includes(p.id)} disabled={busy}
           onClick={()=>apply(()=>configure(c,{scoutShortlist:shortlist.includes(p.id)?shortlist.filter(x=>x!==p.id):[...shortlist,p.id]}))}>{shortlist.includes(p.id)?"★":"☆"}</button>
         <button className="ghost" onClick={()=>onScout(p.id)}>Gözle</button>
         <button disabled={busy||!transferWindow(c)} onClick={()=>open(p)}>{p.clubId<0?"Sözleşme":"Teklif"}</button>
         {p.clubId>=0&&<button className="ghost" disabled={busy||!transferWindow(c)} onClick={()=>open(p,true)}>Kirala</button>}
       </td></tr>;})}</tbody></table></div>
   <div className="pager"><button disabled={!offset} onClick={()=>setOffset(Math.max(0,offset-40))}>Önceki</button> {offset+1}–{Math.min(rows.length,offset+40)} / {rows.length.toLocaleString("tr-TR")}
     <button disabled={offset+40>=rows.length} onClick={()=>setOffset(offset+40)}>Sonraki</button></div>

   {talks&&target&&host&&createPortal(<div className="tc-modal" role="dialog" aria-modal="true" aria-label="Transfer görüşmesi">
     <div className="tc-dialog">
       <header><div><small>{talks.loan?"KİRALAMA GÖRÜŞMESİ":target.clubId<0?"SERBEST OYUNCU":"TRANSFER GÖRÜŞMESİ"}</small><h2>{target.name}</h2>
         <p className="muted">{target.position} · {target.age||"—"} yaş · {target.clubId<0?"Serbest":clubById.get(target.clubId)?.name} · Değer {money(target.value)}</p></div>
         <button className="ghost" onClick={()=>setTalks(undefined)} aria-label="Kapat">✕</button></header>
       <ol className="tc-steps">
         <li className={talks.stage==="club"?"active":target.clubId<0?"skip":"ok"}>1. Kulüple pazarlık</li>
         <li className={talks.stage==="player"?"active":agreedPlayer?"ok":""}>2. Kişisel şartlar</li>
         <li className={agreedPlayer?"active":""}>3. İmza</li>
       </ol>
       {talks.stage==="club"&&<div className="tc-form">
         <p>İstenen {talks.loan?"kiralık bedel":"bonservis"}: <b>{money(talks.asking)}</b> · Bütçe {money(budget)}</p>
         <label>{talks.loan?"Kiralık bedel":"Bonservis teklifi"}<input type="number" min="0" step="10000" value={talks.fee} onChange={e=>setTalks({...talks,fee:Math.max(0,+e.target.value)})}/></label>
         <div className="tc-quick">{[.8,.9,1,1.1].map(r=><button key={r} className="ghost" onClick={()=>setTalks({...talks,fee:Math.round(talks.asking*r/1000)*1000})}>%{Math.round(r*100)}</button>)}</div>
         {!talks.loan&&<label>Taksit sayısı<select value={talks.installments} onChange={e=>setTalks({...talks,installments:+e.target.value})}>{[1,2,3,4,6].map(n=><option key={n} value={n}>{n===1?"Peşin":`${n} taksit`}</option>)}</select></label>}
         {!talks.loan&&target.clubId>=0&&<>
           <label>Sonraki satıştan pay<select value={talks.sellOn} onChange={e=>setTalks({...talks,sellOn:+e.target.value})}>{[0,5,10,15,20,25,30].map(v=><option key={v} value={v}>{v?`%${v}`:"Yok"}</option>)}</select></label>
           <label>Takas oyuncusu<select value={talks.swapId??""} onChange={e=>setTalks({...talks,swapId:e.target.value===""?undefined:+e.target.value})}>
             <option value="">Takas yok</option>{c.players.filter(p=>p.clubId===c.clubId&&!m.loans?.[p.id]).sort((a,b)=>b.value-a.value).map(p=><option key={p.id} value={p.id}>{p.name} · {p.position} · {money(p.value)}</option>)}</select></label>
           {(talks.sellOn>0||talks.swapId!==undefined)&&<p className="muted">Satıcı için etkin değer: {money(Math.round(clubOfferValue(c,target,talks.fee,talks.installments,talks.sellOn,c.players.find(p=>p.id===talks.swapId))))}
             {talks.swapId!==undefined?` (takas ≈ ${money(swapValue(c,target.clubId,c.players.find(p=>p.id===talks.swapId)))})`:""}{talks.sellOn?` (satıştan pay ≈ ${money(sellOnValue(target,talks.sellOn))})`:""}</p>}
         </>}
         {talks.loan&&<label>Sezon sonu zorunlu alım bedeli<input type="number" min="0" step="10000" value={talks.obligation} onChange={e=>setTalks({...talks,obligation:Math.max(0,+e.target.value)})}/></label>}
         <button className="primary-action" onClick={offerClub}>Teklifi gönder</button>
       </div>}
       {talks.stage==="player"&&<div className="tc-form">
         <p>Menajerin beklentisi: <b>{money(talks.demand??0)}/hafta</b></p>
         <label>Haftalık maaş<input type="number" min="0" step="50" value={talks.wage} onChange={e=>setTalks({...talks,wage:Math.max(0,+e.target.value)})}/></label>
         <label>Sözleşme süresi<select value={talks.years} disabled={talks.loan} onChange={e=>setTalks({...talks,years:+e.target.value})}>{[1,2,3,4,5].map(y=><option key={y} value={y}>{y} yıl</option>)}</select></label>
         <label>İmza parası<input type="number" min="0" step="10000" value={talks.signing} onChange={e=>setTalks({...talks,signing:Math.max(0,+e.target.value)})}/></label>
         <label>Gol primi<input type="number" min="0" step="1000" value={talks.goalBonus} onChange={e=>setTalks({...talks,goalBonus:Math.max(0,+e.target.value)})}/></label>
         <label>Serbest kalma bedeli<input type="number" min="0" step="100000" value={talks.release} onChange={e=>setTalks({...talks,release:Math.max(0,+e.target.value)})}/></label>
         <label>Menajer komisyonu<input type="number" min="0" step="1000" value={talks.agentFee} onChange={e=>setTalks({...talks,agentFee:Math.max(0,+e.target.value)})}/></label>
         <label>Maç başı prim<input type="number" min="0" step="500" value={talks.appearanceBonus} onChange={e=>setTalks({...talks,appearanceBonus:Math.max(0,+e.target.value)})}/></label>
         <label>Başarı (sezon galibiyet) primi<input type="number" min="0" step="5000" value={talks.successBonus} onChange={e=>setTalks({...talks,successBonus:Math.max(0,+e.target.value)})}/></label>
         <label>Forma süresi beklentisi<select value={talks.playingTime} onChange={e=>setTalks({...talks,playingTime:e.target.value as SquadStatus})}>{playingTimeOptions.map(v=><option key={v}>{v}</option>)}</select></label>
         <small className="muted">Bu kadroda gerçekçi statüsü: {playingTimeEffect(c,target,talks.playingTime).realistic}. Verilen forma sözü kaydedilir ve takip edilir.</small>
         <button className="primary-action" onClick={offerPlayer}>Şartları sun</button>
       </div>}
       {talks.stage==="done"&&<div className="tc-form">
         {agreedPlayer?<><p>Toplam maliyet: <b>{money((talks.agreedFee??0)/(talks.installments||1)+talks.signing+talks.agentFee)}</b> peşin
           {talks.installments>1?` + ${talks.installments-1} taksit`:""} · {money(talks.wage)}/hafta, {talks.years} yıl</p>
           <button className="primary-action" disabled={busy} onClick={complete}>İmzayı at ve transferi tamamla</button></>
           :<button className="ghost" onClick={()=>setTalks(undefined)}>Kapat</button>}
       </div>}
       <ul className="tc-log">{talks.log.map((line,i)=><li key={i}>{line}</li>)}</ul>
     </div>
   </div>,host)}
 </div>;
}
