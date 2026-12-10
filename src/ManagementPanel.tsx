import {useState} from 'react';
import {management,configure,buy} from './management';
import type {ManagedCareer} from './management';
export default function ManagementPanel({c,page,commit,busy}:{c:ManagedCareer;page:string;commit:(c:ManagedCareer)=>Promise<void>;busy:boolean}){
 const m=management(c), squad=c.players.filter(p=>p.clubId===c.clubId), [error,setError]=useState(''),[query,setQuery]=useState('');
 const change=(patch:Parameters<typeof configure>[1])=>commit(configure(c,patch));
 const money=(v:number)=>v.toLocaleString('tr-TR')+' €';
 return <section className="panel"><h1>{page}</h1><p className="muted">Oyun içi simülasyon değerleri</p>
 {page==='Taktik'&&<><label>Diziliş tercihi</label><select disabled={busy} value={m.formation} onChange={e=>change({formation:e.target.value})}>{['4-4-2','4-3-3','4-2-3-1','3-5-2'].map(x=><option key={x}>{x}</option>)}</select><label>Tempo: {m.tempo}</label><input type="range" disabled={busy} value={m.tempo} onChange={e=>change({tempo:+e.target.value})}/><label>Pres: {m.press}</label><input type="range" disabled={busy} value={m.press} onChange={e=>change({press:+e.target.value})}/><h2>İlk 11 ({m.lineup.length}/11)</h2><div className="pitch">{m.lineup.map((id,i)=><span key={id}>{i+1} · {squad.find(p=>p.id===id)?.name}</span>)}</div>{squad.map(p=><label className="pick" key={p.id}><input type="checkbox" disabled={busy||(!m.lineup.includes(p.id)&&m.lineup.length>=11)} checked={m.lineup.includes(p.id)} onChange={e=>change({lineup:e.target.checked?[...m.lineup,p.id]:m.lineup.filter(x=>x!==p.id)})}/>{p.name} · {p.position} · {p.ability}</label>)}</>}
 {page==='Antrenman'&&<><select disabled={busy} value={m.training} onChange={e=>change({training:e.target.value})}>{['Dengeli','Dinlenme'].map(x=><option key={x}>{x}</option>)}</select><p>Moral: {m.morale}/100</p>{squad.map(p=><p key={p.id}>{p.name} · Kondisyon {Math.round(m.fitness[p.id]??100)}%</p>)}</>}
 {page==='Transfer'&&<><input placeholder="Futbolcu ara" value={query} onChange={e=>setQuery(e.target.value)}/>{c.players.filter(p=>p.clubId!==c.clubId&&p.name.toLocaleLowerCase('tr').includes(query.toLocaleLowerCase('tr'))).slice(0,100).map(p=><div className="match" key={p.id}><span>{p.name} · {p.position} · {money(Math.max(10000,p.value||p.ability*10000))}</span><button disabled={busy} onClick={()=>{try{setError('');void commit(buy(c,p.id));}catch(e){setError(String(e));}}}>Satın al</button></div>)}</>}
 {page==='Finans'&&<><h2>{money(c.clubs.find(x=>x.id===c.clubId)!.budget)}</h2>{m.ledger.map((x,i)=><p key={i}>{x.label}: {money(x.amount)}</p>)}</>}
 {page==='Haberler'&&<>{m.news.length?m.news.map((x,i)=><p key={i}>{x}</p>):<p>Henüz haber yok.</p>}</>}
 <p role="alert">{error}</p></section>;
}
