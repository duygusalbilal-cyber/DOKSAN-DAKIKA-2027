import {useState} from "react";
import {configure,management,renew} from "./management";
import type {ManagedCareer} from "./management";
import {expectedMinutes,individualTalks,squadLeaders,squadStatus,talkToPlayer} from "./relations";
import type {IndividualTalk,RelationsState} from "./relations";
import {personalityLabel,personalityOf,traitLabels} from "./personality";
import type {Personality} from "./personality";
import {weeklyWage} from "./playerRatings";
import {moraleLabel} from "./management";

/** Oyuncu ilişkileri: moral, statü ve oynama süresi, kişilik, talepler, verilen sözler ve bireysel görüşmeler. */
export default function RelationsView({c,busy,apply,onPlayer}:{c:ManagedCareer;busy:boolean;apply:(action:()=>ManagedCareer)=>void;onPlayer:(id:number)=>void}){
  const m=management(c), squad=c.players.filter(p=>p.clubId===c.clubId&&!p.retired);
  const week=m.financeWeek??0;
  const [who,setWho]=useState<number>();
  const [result,setResult]=useState("");
  const state:RelationsState={playerMorale:m.playerMorale,relationship:m.relationship,recentMinutes:m.recentMinutes,promises:m.promises,requests:m.requests,requestCooldown:m.requestCooldown,talkWeek:m.talkWeek};
  const talk=(id:number,kind:IndividualTalk)=>{
    const p=squad.find(x=>x.id===id)!;
    try{
      const rating=p.formHistory?.at(-1);
      const r=talkToPlayer(state,p,kind,{week,rating,teamMorale:m.morale});
      setResult(r.text);
      apply(()=>configure(c,{...r.state,news:[`Görüşme · ${r.text}`,...m.news].slice(0,100)}));
    }catch(e){setResult(e instanceof Error?e.message:String(e));}
  };
  const reject=(reqId:number,playerId:number)=>{
    const morale={...m.playerMorale,[playerId]:Math.max(5,(m.playerMorale?.[playerId]??m.morale)-4)};
    apply(()=>configure(c,{requests:(m.requests??[]).filter(r=>r.id!==reqId),playerMorale:morale,relationship:{...m.relationship,[playerId]:Math.max(-10,(m.relationship?.[playerId]??0)-2)}}));
  };
  const captain=squad.find(p=>p.id===m.captain);
  const leaders=squadLeaders(squad);
  const selected=squad.find(p=>p.id===who);
  return <section className="relations">
    <div className="training-meters"><span>Takım morali <b>{m.morale}/100 · {moraleLabel(m.morale)}</b></span><span>Takım uyumu <b>{Math.round(m.cohesion??60)}/100</b></span>
      <span>Kaptan <b>{captain?.name??"Seçilmedi (Taktik ekranından seçilir)"}</b></span><span>Liderler <b>{leaders.map(p=>p.name.split(" ").slice(-1)[0]).join(", ")||"—"}</b></span></div>
    <p className="muted">Kişilik özellikleri kaynak verilerde bulunmadığından oyuncunun özelliklerinden türetilmiş gözlemlerdir. Kaptan ve liderler kötü sonuçlarda takım moralini korur; yeni transferler takım uyumunu geçici olarak düşürür.</p>
    {!!m.requests?.length&&<><h2>Talepler</h2>{m.requests.map(r=><div className="match request" key={r.id}><span>{r.text}</span>
      {r.kind==="forma"&&<><button disabled={busy} onClick={()=>talk(r.player,"forma")}>Forma sözü ver</button><button disabled={busy} onClick={()=>talk(r.player,"sabır")}>Sabırlı olmasını iste</button></>}
      {r.kind==="görüşme"&&<button disabled={busy} onClick={()=>setWho(r.player)}>Görüşmeyi aç</button>}
      {r.kind==="sözleşme"&&<button disabled={busy} onClick={()=>{const p=squad.find(x=>x.id===r.player)!;
        apply(()=>configure(renew(c,p.id,Math.round((m.contracts?.[p.id]?.wage??weeklyWage(p))*1.1),3),{requests:(m.requests??[]).filter(x=>x.id!==r.id)}));}}>3 yıllık uzatma teklif et</button>}
      <button disabled={busy} onClick={()=>reject(r.id,r.player)}>Reddet</button></div>)}</>}
    {!!m.promises?.length&&<details open><summary>Verilen sözler ({m.promises.filter(p=>p.status==="açık").length} açık)</summary>
      {m.promises.slice(-12).reverse().map(pr=><div className="match" key={pr.id}><span>{pr.text}</span><b className={pr.status==="tutuldu"?"good-text":pr.status==="bozuldu"?"bad-text":""}>{pr.status}{pr.status==="açık"?` · ${Math.max(0,pr.due-week)} hafta`:""}</b></div>)}</details>}
    <h2>Bireysel görüşme</h2>
    <div className="deal-grid"><label>Oyuncu<select value={who??""} onChange={e=>setWho(e.target.value===""?undefined:+e.target.value)}><option value="">Seç</option>{squad.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select></label>
      {individualTalks.map(t=><button key={t.id} disabled={busy||who===undefined||m.talkWeek?.[who]===week} onClick={()=>who!==undefined&&talk(who,t.id)}>{t.label}</button>)}</div>
    {selected&&<p className="muted">{selected.name}: {personalityLabel(personalityOf(selected))} · {(Object.keys(traitLabels) as (keyof Personality)[]).map(k=>`${traitLabels[k]} ${personalityOf(selected)[k]}`).join(" · ")}</p>}
    {result&&<p role="status">{result}</p>}
    <h2>Kadro</h2>
    <div className="tablewrap"><table><thead><tr><th>Oyuncu</th><th>Statü</th><th>Moral</th><th>Son 4 hafta (dk/maç)</th><th>Beklenti</th><th>Kişilik</th><th>İlişki</th></tr></thead>
      <tbody>{squad.map(p=>{const st=squadStatus(squad,p), log=m.recentMinutes?.[p.id]??[], avg=log.length?Math.round(log.reduce((a,b)=>a+b,0)/log.length):undefined, mor=m.playerMorale?.[p.id]??m.morale, rel=m.relationship?.[p.id]??0;
        return <tr key={p.id}><td><button className="text-button" onClick={()=>onPlayer(p.id)}>{p.name}</button></td><td>{st}</td>
          <td className={mor<40?"bad-text":mor>=70?"good-text":""}>{mor} · {moraleLabel(mor)}</td><td>{avg??"—"}</td><td>{expectedMinutes[st]} dk</td>
          <td>{personalityLabel(personalityOf(p))}</td><td className={rel<-2?"bad-text":rel>2?"good-text":""}>{rel>0?"+":""}{rel}</td></tr>;})}</tbody></table></div>
  </section>;
}
