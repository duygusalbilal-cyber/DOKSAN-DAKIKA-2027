import {useState} from "react";
import {createPortal} from "react-dom";
import type {Career} from "./engine";
import {coopOf,points,startCoop,stopCoop,takeTurn} from "./coop";
import type {Coop} from "./coop";

function Table({coop}:{coop:Coop}){
 const rows=coop.managers.map((m,i)=>({...m,i})).sort((a,b)=>points(b)-points(a)||b.gf-b.ga-(a.gf-a.ga));
 return <div className="tablewrap"><table><thead><tr><th>Teknik direktör</th><th>O</th><th>G</th><th>B</th><th>M</th><th>AV</th><th>Maç başı puan</th></tr></thead>
  <tbody>{rows.map(m=><tr key={m.name} className={m.i===coop.turn?"selected":""}><td>{m.name}{m.i===coop.turn?" · sırada":""}</td><td>{m.p}</td><td>{m.w}</td><td>{m.d}</td><td>{m.l}</td><td>{m.gf-m.ga}</td><td><b>{points(m).toFixed(2).replace(".",",")}</b></td></tr>)}</tbody></table></div>;
}
/** Kaydı paylaşım menüsünden ya da dosya olarak gönderir. */
export async function sendTurn(c:Career){
 const coop=coopOf(c),name=coop?.managers[coop.turn]?.name??"";
 const file=new File([JSON.stringify(c)],`DD27-sira-${name.replace(/[^\p{L}\d]+/gu,"-")||"kariyer"}.json`,{type:"application/json"});
 if(navigator.canShare?.({files:[file]})){try{await navigator.share({files:[file],title:"Doksan Dakika 2027",text:`Sıra sende ${name}. Dosyayı oyunda Kariyer kayıtları → Kariyer içe aktar ile aç.`});return;}catch(e){if((e as Error).name==="AbortError")return;}}
 const url=URL.createObjectURL(file),a=document.createElement("a");a.href=url;a.download=file.name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
/** Sıra değişince ekranı kapatan perde. */
export function TurnGate({c,commit}:{c:Career;commit:(c:Career)=>Promise<void>}){
 const coop=coopOf(c);
 if(!coop?.waiting)return null;
 const next=coop.managers[coop.turn].name;
 return createPortal(<div className="turn-gate" role="dialog" aria-label="Sıra değişti"><div className="panel">
  <small>SIRA DEĞİŞTİ</small><h1>Sıra {next} adlı teknik direktörde</h1>
  {coop.last&&<p>{coop.last.name} yönetiminde {coop.last.text} bitti.</p>}
  <Table coop={coop}/>
  <p className="turn-actions"><button className="continue-button" onClick={()=>void commit(takeTurn(c))}>Ben {next}, başla</button><button onClick={()=>void sendTurn(c)}>Dosyayı {next} için gönder</button></p>
 </div></div>,document.body);
}
export default function CoopPage({c,commit}:{c:Career;commit:(c:Career)=>Promise<void>}){
 const coop=coopOf(c),[names,setNames]=useState([c.manager,"",""]),[every,setEvery]=useState(1),[error,setError]=useState("");
 return <section className="panel"><h1>Sırayla oyna</h1>
  {coop?<><p>{c.clubs.find(x=>x.id===c.clubId)?.name} takımını sırayla yönetiyorsunuz. Sıra her {coop.every===1?"maçtan":`${coop.every} maçtan`} sonra değişir; her maçın sonucu o maçı yönetene yazılır.</p><Table coop={coop}/>
   <p className="turn-actions"><button onClick={()=>void sendTurn(c)}>Kaydı dosya olarak gönder</button><button onClick={()=>{if(confirm("Sırayla oynama kapatılsın mı? Kariyer devam eder, kişisel tablo silinir."))void commit(stopCoop(c));}}>Sırayla oynamayı bitir</button></p></>:
  <><p>Aynı takımı arkadaşlarınla dönüşümlü yönet. Tek telefonu elden ele verebilir ya da kaydı dosya olarak gönderebilirsin. Kim maç başına daha çok puan toplarsa o kazanır.</p>
   {names.map((n,i)=><label key={i}>{i+1}. teknik direktör{i===2?" (isteğe bağlı)":""}<input value={n} maxLength={40} onChange={e=>setNames(names.map((x,j)=>j===i?e.target.value:x))}/></label>)}
   <label>Sıra kaç maçta bir değişsin?<select value={every} onChange={e=>setEvery(+e.target.value)}>{[1,2,3,5].map(n=><option key={n} value={n}>{n===1?"Her maç":`${n} maçta bir`}</option>)}</select></label>
   <button className="continue-button" onClick={()=>{try{setError("");void commit(startCoop(c,names,every));}catch(e){setError((e as Error).message);}}}>Başlat</button><p role="alert">{error}</p></>}
 </section>;
}
