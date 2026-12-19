import {configure,management,unavailable} from "./management";
import type {ManagedCareer} from "./management";
import {injuryRisk,readiness} from "./fitness";
import {restAdvice} from "./health";
import {trainingLoad} from "./development";

/** Sağlık merkezi: sakatlar, sakatlık türü, iyileşme, risk, yorgunluk, yük, dinlenme önerisi, maça hazırlık. */
export default function HealthCentre({c,busy,apply,onPlayer}:{c:ManagedCareer;busy:boolean;apply:(action:()=>ManagedCareer)=>void;onPlayer:(id:number)=>void}){
  const m=management(c), squad=c.players.filter(p=>p.clubId===c.clubId&&!p.retired);
  const physio=m.staff?.physio??0;
  const rows=squad.map(p=>{
    const cond=m.fitness[p.id]??100, fat=m.fatigue?.[p.id]??0, load=trainingLoad(m,p).intensity;
    const risk=injuryRisk(cond,fat,load,p.age||25);
    return {p,cond,fat,load,risk,weeks:m.injuries?.[p.id]??0,info:m.injuryInfo?.[p.id],ready:readiness(cond,m.sharpness?.[p.id],fat),advice:restAdvice(cond,fat,p.age||25)};
  }).sort((a,b)=>b.weeks-a.weeks||b.risk-a.risk);
  const injured=rows.filter(r=>r.weeks>0);
  const rest=(id:number,on:boolean)=>{const next={...m.personalTraining};if(on)next[id]="Dinlenme";else delete next[id];apply(()=>configure(c,{personalTraining:next}));};
  const early=(id:number,on:boolean)=>apply(()=>configure(c,{earlyReturn:on?[...(m.earlyReturn??[]),id]:(m.earlyReturn??[]).filter(x=>x!==id)}));
  return <section className="health-centre">
    <div className="training-meters"><span>Sakat <b>{injured.length}</b></span><span>Yüksek risk <b>{rows.filter(r=>r.risk>=.03&&!r.weeks).length}</b></span>
      <span>Fizyoterapist <b>{physio}/3</b></span><span>Ortalama kondisyon <b>{Math.round(rows.reduce((s,r)=>s+r.cond,0)/Math.max(1,rows.length))}%</b></span></div>
    <p className="muted">Fizyoterapist seviyesi sakatlık süresini kısaltır ve iyileşmeyi hızlandırır. Son haftasındaki sakat oyuncu “erken dönüş” ile oynatılabilir; sakatlığın nüksetme olasılığı vardır ama kesin değildir.</p>
    {injured.length>0&&<><h2>Sakat oyuncular</h2><div className="tablewrap"><table><thead><tr><th>Oyuncu</th><th>Sakatlık</th><th>Tahmini iyileşme</th><th>Toplam</th><th>Erken dönüş</th></tr></thead>
      <tbody>{injured.map(r=><tr key={r.p.id}><td><button className="text-button" onClick={()=>onPlayer(r.p.id)}>{r.p.name}</button></td>
        <td>{r.info?.type??"Sakatlık"}{r.info?.aggravated?" (nüksetti)":""}</td><td>{r.weeks} hafta</td><td>{r.info?.total??r.weeks} hafta</td>
        <td>{r.weeks===1?<label className="check"><input type="checkbox" disabled={busy} checked={(m.earlyReturn??[]).includes(r.p.id)} onChange={e=>early(r.p.id,e.target.checked)}/> Oynatılabilir (risk)</label>:"—"}</td></tr>)}</tbody></table></div></>}
    <h2>Kadro sağlık durumu</h2>
    <div className="tablewrap"><table><thead><tr><th>Oyuncu</th><th>Hazırlık</th><th>Kondisyon</th><th>Birikmiş yorgunluk</th><th>Antrenman yükü</th><th>Sakatlık riski</th><th>Öneri</th><th>Bireysel dinlenme</th></tr></thead>
      <tbody>{rows.map(r=><tr key={r.p.id} className={r.weeks?"muted":""}><td><button className="text-button" onClick={()=>onPlayer(r.p.id)}>{r.p.name}</button></td>
        <td>{unavailable(m,r.p.id)?"Oynayamaz":r.ready}</td><td><progress max={100} value={r.cond}/> {Math.round(r.cond)}%</td><td>{Math.round(r.fat)}</td><td>{r.load.toFixed(1)}</td>
        <td className={r.risk>=.035?"bad-text":r.risk>=.02?"":"good-text"}>{r.risk>=.035?"Yüksek":r.risk>=.02?"Orta":"Düşük"} (%{(r.risk*100).toFixed(1)}/maç)</td>
        <td>{r.weeks?"Tedavide":r.advice}</td>
        <td><label className="check"><input type="checkbox" disabled={busy||r.weeks>0} checked={m.personalTraining?.[r.p.id]==="Dinlenme"} onChange={e=>rest(r.p.id,e.target.checked)}/> Bu hafta dinlensin</label></td></tr>)}</tbody></table></div>
  </section>;
}
