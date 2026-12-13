import {plans,duties} from "./matchTactics";
import type {Plan,Duty} from "./matchTactics";
import {useState} from 'react';
import {management,configure,formations,unavailable,selectLineup,positionForSlot,rotations,rotateLineup,rotationNote} from './management';
import type {Rotation} from './management';
import type {ManagedCareer} from './management';
export default function CyberTactics({c,commit,busy,onMatch}:{c:ManagedCareer;commit:(c:ManagedCareer)=>Promise<void>;busy:boolean;onMatch:()=>void}){
 const m=management(c), squad=c.players.filter(p=>p.clubId===c.clubId),[slot,setSlot]=useState(0),[error,setError]=useState('');
 const shapes=formations;
 const rows=shapes[m.formation]??shapes['4-4-2'];const roles=Array.from({length:11},(_,i)=>positionForSlot(m.formation,i));
 const change=(patch:Parameters<typeof configure>[1])=>commit(configure(c,patch));
 const assign=(id:number,index:number)=>{if(busy)return;const p=squad.find(p=>p.id===id);if(!p||unavailable(m,id)){setError('Oyuncu müsait değil.');return;}if((index===0)!==(p.position==='KL')){setError('Kaleci yalnızca kaleci yuvasına atanabilir.');return;}const a=Array.from({length:11},(_,i)=>m.lineup[i]??-1);const old=a.indexOf(id);if(old>=0)a[old]=a[index];a[index]=id;setError('');void change({lineup:a});};
 const auto=()=>{
  const lineup=selectLineup(c,m);
  if(lineup.includes(-1)){setError("İlk 11 için yeterli sağlıklı ve cezasız oyuncu yok.");return;}
  setError("");void change({lineup});
 };
 const rotation=m.rotation??'Yok';
 const rotateNow=()=>{const r=rotateLineup(c,m);if(!r.changes.length){setError('Dinlendirilecek yorgun oyuncu yok ya da yerine uygun dinç yedek bulunamadı.');return;}setError(rotationNote(r.changes));void change({lineup:r.lineup});};
 const positions=[{x:50,y:91},...rows.flatMap((n,i)=>Array.from({length:n},(_,j)=>({x:100*(j+1)/(n+1),y:72-i*58/Math.max(1,rows.length-1)})))];
 return <section className="panel cyber-tactics"><h1>Takım dizilişi</h1><div className="cyber-split"><div className="cyber-field"><svg className="tactics-lines" viewBox="0 0 440 520" preserveAspectRatio="none" aria-hidden="true">
   <g fill="none" stroke="currentColor" strokeWidth="2">
     <rect x="16" y="16" width="408" height="488" rx="3"/>
     <path d="M16 260h408M96 16v84h248V16M164 16v34h112V16M96 504v-84h248v84M164 504v-34h112v34"/>
     <circle cx="220" cy="260" r="48"/><circle cx="220" cy="260" r="2" fill="currentColor"/>
   </g></svg>{positions.map((pos,i)=>{const p=squad.find(p=>p.id===m.lineup[i]);return <button key={i} className={'cyber-player '+(slot===i?'chosen':'')} style={{left:pos.x+'%',top:pos.y+'%'}} onClick={()=>setSlot(i)} onDragOver={e=>e.preventDefault()} onDrop={e=>{e.preventDefault();assign(Number(e.dataTransfer.getData('text/plain')),i);}}><svg viewBox="0 0 40 35" width="34"><path d="M12 3 3 8 0 18 9 22 12 16 12 34 28 34 28 16 31 22 40 18 37 8 28 3 24 7 16 7Z" className="tactics-shirt" fill="var(--club-accent,#d5b65e)" stroke="#101923"/><text x="20" y="23" textAnchor="middle" fontSize="12" fill="#101923">{i+1}</text></svg><span className="tactics-name" title={p?.name}>{p?.name??roles[i]}</span><small>{p?Math.round(m.fitness[p.id]??100)+'%':''}</small></button>})}</div><div><p>Oyuncuyu sahaya sürükle veya yuva seçip oyuncuya tıkla.</p><div className="tablewrap cyber-roster"><table><thead><tr><th>Mevki</th><th>Oyuncu</th><th>Güç</th><th>Kondisyon</th></tr></thead><tbody>{squad.map(p=><tr key={p.id} draggable={!busy} onDragStart={e=>e.dataTransfer.setData('text/plain',String(p.id))} className={m.lineup.includes(p.id)?'selected':''} onClick={()=>assign(p.id,slot)}><td>{p.position}</td><td><button disabled={busy} onClick={e=>{e.stopPropagation();assign(p.id,slot)}}>{p.name}</button>{(m.injuries?.[p.id]??0)>0?' ✚':''}</td><td>{p.ability}</td><td><progress max={100} value={m.fitness[p.id]??100}/></td></tr>)}</tbody></table></div></div></div><div className="cyber-controls"><label>Diziliş<select value={m.formation} disabled={busy} onChange={e=>change({formation:e.target.value})}>{Object.keys(shapes).map(x=><option key={x}>{x}</option>)}</select></label><label>Tempo {m.tempo}<input type="range" value={m.tempo} disabled={busy} onChange={e=>change({tempo:+e.target.value})}/></label><label>Pres {m.press}<input type="range" value={m.press} disabled={busy} onChange={e=>change({press:+e.target.value})}/></label><div className="rotation-control"><span>Rotasyon</span><div className="rotation-options" role="radiogroup" aria-label="Rotasyon">{(Object.keys(rotations) as Rotation[]).map(r=><button key={r} type="button" role="radio" aria-checked={rotation===r} className={rotation===r?'active':''} disabled={busy} onClick={()=>void change({rotation:r})}>{rotations[r].label}</button>)}</div><small>{rotations[rotation].hint} Maç öncesi yardımcı antrenör uygular.</small>{rotation!=='Yok'&&<button type="button" className="rotation-apply" disabled={busy} onClick={rotateNow}>Rotasyonu şimdi uygula</button>}</div><button disabled={busy} onClick={auto}>Otomatik ilk 11</button><button disabled={busy||m.lineup.length!==11||new Set(m.lineup).size!==11||m.lineup.some(id=>!squad.some(p=>p.id===id)||unavailable(m,id))} onClick={onMatch}>Maç merkezi →</button></div><div className="deal-grid">
    <label>Oyun planı<select disabled={busy} value={m.plan??"Dengeli"} onChange={e=>void change({plan:e.target.value as Plan})}>
      {plans.map(plan=><option key={plan}>{plan}</option>)}</select></label>
    {([["width","Oyun genişliği",50],["line","Savunma çizgisi",50],["timeWasting","Zaman geçirme",0]] as const).map(([field,label,fallback])=>
      <label key={field}>{label} {m[field]??fallback}<input type="range" min="0" max="100" value={m[field]??fallback} disabled={busy} onChange={e=>void change({[field]:+e.target.value})}/></label>)}
    <label>Markaj<select disabled={busy} value={m.marking??"Alan"} onChange={e=>void change({marking:e.target.value as "Alan"|"Adam adama"})}>
      <option>Alan</option><option>Adam adama</option></select></label>
    <label>Seçili oyuncunun görevi<select disabled={busy} value={m.duties?.[slot]??"Destek"} onChange={e=>void change({duties:{...m.duties,[slot]:e.target.value as Duty}})}>
      {duties.map(duty=><option key={duty}>{duty}</option>)}</select></label>
    {([["captain","Kaptan"],["penalty","Penaltı"],["freeKick","Frikik"],["corner","Korner"]] as const).map(([field,label])=>
      <label key={field}>{label}<select disabled={busy} value={m[field]??""} onChange={e=>void change({[field]:e.target.value===""?undefined:Number(e.target.value)})}>
        <option value="">Otomatik</option>{squad.filter(p=>m.lineup.includes(p.id)).map(p=><option key={p.id} value={p.id}>{p.name}</option>)}
      </select></label>)}
    <label>Oyun anlayışı<select disabled={busy} value={m.attitude??"Dengeli"} onChange={e=>void change({attitude:e.target.value})}>{["Dengeli","Hücum","Savunma"].map(x=><option key={x}>{x}</option>)}</select></label>
    <label>Pas tercihi<select disabled={busy} value={m.passing??"Karma"} onChange={e=>void change({passing:e.target.value})}>{["Karma","Kısa","Direkt"].map(x=><option key={x}>{x}</option>)}</select></label>
    <label>Seçili yuva rolü<select disabled={busy} value={m.roles?.[slot]??"Standart"} onChange={e=>void change({roles:{...m.roles,[slot]:e.target.value}})}>{["Standart","Oyun kurucu","Bitirici","Markajcı"].map(x=><option key={x}>{x}</option>)}</select></label>
  </div><details><summary>Yedek kulübesi ({(m.bench??[]).filter(id=>!m.lineup.includes(id)).length}/9)</summary>
    {squad.filter(p=>!m.lineup.includes(p.id)).map(p=><label className="pick" key={p.id}>
      <input type="checkbox" checked={m.bench?.includes(p.id)??false} disabled={busy||unavailable(m,p.id)||(!m.bench?.includes(p.id)&&(m.bench?.filter(id=>!m.lineup.includes(id)).length??0)>=9)}
        onChange={e=>{const bench=(m.bench??[]).filter(id=>id!==p.id&&!m.lineup.includes(id));void change({bench:e.target.checked?[...bench,p.id]:bench});}}/>{p.name}
    </label>)}</details><p role="alert">{error}</p></section>
}
