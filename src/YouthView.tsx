import {useState} from "react";
import {academyIntake,configure,hireYouthCoach,invest,loanOutYouth,management,promoteAcademy,transferWindow} from "./management";
import type {ManagedCareer} from "./management";
import {curveHint,mentorCandidates} from "./youth";
import {attributeGroups} from "./training";
import {estimate} from "./scouting";
import {personalityLabel,personalityOf} from "./personality";

const money=(v:number)=>v.toLocaleString("tr-TR")+" €";

/** Altyapı: seçmeler, tesis ve antrenör, genç takım maçları, gelişim planı, mentorluk, kiralık gönderme, A takıma yükseltme. */
export default function YouthView({c,busy,apply}:{c:ManagedCareer;busy:boolean;apply:(action:()=>ManagedCareer)=>void}){
  const m=management(c), seniors=c.players.filter(p=>p.clubId===c.clubId&&!p.retired);
  const academy=m.academy??[];
  const knowledge=50+(m.youthCoach??0)*15;
  const mentors=mentorCandidates(seniors);
  const own=c.clubs.find(x=>x.id===c.clubId);
  const loanClubs=c.clubs.filter(x=>x.id!==c.clubId&&x.strength<(own?.strength??60)).sort((a,b)=>b.strength-a.strength).slice(0,30);
  const [loanClub,setLoanClub]=useState<Record<number,number>>({});
  const loaned=Object.entries(m.youthLoans??{});
  return <>
    <div className="training-meters"><span>Tesis <b>{m.facilities??1}/5</b></span><span>Altyapı antrenörü <b>{m.youthCoach??0}/3</b></span><span>Altyapı oyuncusu <b>{academy.length}</b></span><span>Kiralıkta <b>{loaned.length}</b></span></div>
    <div className="deal-grid">
      <button disabled={busy||(m.facilities??1)>=5} onClick={()=>apply(()=>invest(c))}>Tesisi geliştir · {money((m.facilities??1)*350000)}</button>
      <button disabled={busy||(m.youthCoach??0)>=3} onClick={()=>apply(()=>hireYouthCoach(c))}>Altyapı antrenörü seviyesini artır · {money(((m.youthCoach??0)+1)*90000)}</button>
      <button disabled={busy||m.intakeSeason===c.season} onClick={()=>apply(()=>academyIntake(c))}>Sezon seçmelerini yap</button>
    </div>
    <p className="muted">Bu ekrandaki gençler oyun tarafından üretilir. Potansiyel kesin değildir: altyapı antrenörünün tahmini aralık olarak gösterilir. Gelişim; yaş, gelişim eğrisi, kişilik, antrenör ve tesis, genç takım maçlarında aldığı süre ve mentorluğa bağlıdır. Süre almayan veya profesyonelliği düşük gençlerin potansiyeli aşınabilir.</p>
    {!!m.youthResults?.length&&<details><summary>Genç takım maçları ({m.youthResults.length})</summary>{m.youthResults.map((r,i)=><p key={i}>{r}</p>)}</details>}
    <div className="tablewrap"><table><thead><tr><th>Oyuncu</th><th>Yaş</th><th>Mevki</th><th>Yetenek</th><th>Tahmini potansiyel</th><th>Gelişim</th><th>Kişilik</th><th>Gelişim planı</th><th>Mentor</th><th/></tr></thead>
      <tbody>{academy.length===0&&<tr><td colSpan={10} className="muted">Altyapıda oyuncu yok. Yeni gençler sezon seçmeleriyle gelir.</td></tr>}{academy.map(p=>{const pot=estimate(p.potential,knowledge,p.id);return <tr key={p.id}>
        <td>{p.name}</td><td>{p.age}</td><td>{p.position}</td><td>{p.ability}</td><td>{pot.low}–{pot.high}</td><td>{curveHint(p,knowledge)}</td>
        <td>{knowledge>=65?personalityLabel(personalityOf(p)):"—"}</td>
        <td><select disabled={busy} aria-label={`${p.name} gelişim planı`} value={m.youthPlans?.[p.id]??""} onChange={e=>{const next={...m.youthPlans};if(e.target.value)next[p.id]=e.target.value;else delete next[p.id];apply(()=>configure(c,{youthPlans:next}));}}>
          <option value="">Genel</option>{Object.keys(attributeGroups).map(g=><option key={g}>{g}</option>)}</select></td>
        <td><select disabled={busy} aria-label={`${p.name} mentoru`} value={m.mentors?.[p.id]??""} onChange={e=>{const next={...m.mentors};if(e.target.value)next[p.id]=+e.target.value;else delete next[p.id];apply(()=>configure(c,{mentors:next}));}}>
          <option value="">Yok</option>{mentors.map(s=><option key={s.id} value={s.id}>{s.name} ({personalityLabel(personalityOf(s))})</option>)}</select></td>
        <td><button disabled={busy} onClick={()=>apply(()=>promoteAcademy(c,p.id))}>A takıma al</button></td></tr>;})}</tbody></table></div>
    <h2>Genç oyuncuları kiralık gönder</h2>
    <p className="muted">21 yaş ve altı A takım oyuncuları süre alması için alt seviyedeki bir kulübe sezon sonuna kadar gönderilebilir; oynadığı kulüpteki sırasına göre gelişir.</p>
    {seniors.filter(p=>p.age>0&&p.age<=21).map(p=><div className="loan-row" key={p.id}><span>{p.name} · {p.age} yaş · {p.position} · {p.ability}</span>
      <select aria-label={`${p.name} kiralık kulüp`} value={loanClub[p.id]??""} onChange={e=>setLoanClub({...loanClub,[p.id]:+e.target.value})}><option value="">Kulüp seç</option>{loanClubs.map(x=><option key={x.id} value={x.id}>{x.name} ({x.strength})</option>)}</select>
      <button disabled={busy||loanClub[p.id]===undefined||!transferWindow(c)} onClick={()=>apply(()=>loanOutYouth(c,p.id,loanClub[p.id]))}>Kiralık gönder</button></div>)}
    {loaned.length>0&&<><h3>Kiralıktakiler</h3>{loaned.map(([id,l])=>{const p=c.players.find(x=>x.id===+id);return p?<p key={id}>{p.name} · {c.clubs.find(x=>x.id===l.club)?.name} · Yetenek {p.ability} · sezon sonunda döner</p>:null;})}</>}
  </>;
}
