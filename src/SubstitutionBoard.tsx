import {useEffect,useMemo,useRef,useState} from "react";
import {createPortal} from "react-dom";
import type {PointerEvent as ReactPointerEvent} from "react";
import type {Player} from "./engine";
import {formations,positionForSlot,unavailable,slotFit} from "./management";
import {slotPosition} from "./positions";
import type {Management} from "./management";
import {formationPoints} from "./pitchEngine";
import {liveRating} from "./liveMatch";
import type {Live} from "./liveMatch";
import {attributesFor,roleFit} from "./playerRatings";

export interface Change {out:number;in:number}

interface Props {
 squad:Player[];
 lineup:number[];
 formation:string;
 used:number[];
 maxSubs:number;
 windowsLeft:number;
 freeWindow:boolean;
 live:Live;
 mg:Management;
 own:0|1;
 kit:{primary:string;secondary:string};
 onConfirm:(lineup:number[],changes:Change[],formation:string)=>void;
 onClose:()=>void;
 /** Maç başında belirlenen kulübe (verilmezse eski davranış). */
 benchIds?:number[];
}

type Drag={id:number;x:number;y:number;startX:number;startY:number;active:boolean;pointer:string};

/** Maç içi kondisyon tahmini: başlangıç kondisyonu ve dayanıklılığa göre dakika başına düşüş. */
export function condition(p:Player,mg:Management,live:Live){
 // Maç motorunun gerçek kondisyon değeri; motor henüz hesaplamadıysa (yedekler) maç öncesi kondisyon.
 const tracked=live.condition?.[p.id];
 if(tracked!==undefined)return Math.max(5,Math.round(tracked));
 const minutes=live.minutes[p.id]??0;
 const stamina=attributesFor(p).stamina;
 return Math.max(5,Math.round((mg.fitness[p.id]??100)-minutes*(.1+(100-stamina)/260)));
}
const tone=(v?:number)=>v===undefined?"":v>=7.5?"rate-great":v>=6.8?"rate-good":v>=6?"rate-ok":"rate-bad";
const shortName=(name:string)=>{const parts=name.split(" ");return parts.length>1?`${parts[0][0]}. ${parts.slice(-1)[0]}`:name;};

export default function SubstitutionBoard({squad,lineup,formation,used,maxSubs,windowsLeft,freeWindow,live,mg,own,kit,onConfirm,onClose,benchIds:fixedBench}:Props){
 const [draft,setDraft]=useState<number[]>(lineup);
 const [shape,setShape]=useState(formation);
 const [changes,setChanges]=useState<Change[]>([]);
 const [selected,setSelected]=useState<number>();
 const [drag,setDrag]=useState<Drag>();
 const [message,setMessage]=useState("Yedek oyuncuyu sahadaki oyuncunun üstüne sürükle ya da önce birine, sonra diğerine dokun.");
 const dragRef=useRef<Drag|undefined>(undefined);
 const pointerKind=useRef("mouse");
 const byId=useMemo(()=>new Map(squad.map(p=>[p.id,p])),[squad]);
 const original=useMemo(()=>new Set(lineup),[lineup]);
 const remaining=maxSubs-used.length-changes.length;
 const noWindow=!freeWindow&&windowsLeft<=0;

 // Yedek kulübesi: Taktik ekranında seçilen yedekler; seçilmediyse en iyi kaleci + en iyi 8 oyuncu (FM gibi 9 kişilik kulübe).
 const benchIds=useMemo(()=>{
   if(fixedBench?.length)return new Set(fixedBench);
   if(mg.bench?.length)return new Set(mg.bench);
   const pool=squad.filter(p=>!lineup.includes(p.id)&&!unavailable(mg,p.id)).sort((a,b)=>b.ability-a.ability);
   const keeper=pool.find(p=>p.position==="KL");
   return new Set([...(keeper?[keeper.id]:[]),...pool.filter(p=>p!==keeper).slice(0,keeper?8:9).map(p=>p.id)]);
 },[mg,squad,lineup,fixedBench]);
 const bench=squad.filter(p=>!draft.includes(p.id)&&!used.includes(p.id)&&!unavailable(mg,p.id)&&
   !live.players[p.id]?.red&&!live.players[p.id]?.injured&&(benchIds.has(p.id)||changes.some(c=>c.out===p.id)))
   .sort((a,b)=>["KL","DF","OS","FV","?"].indexOf(a.position)-["KL","DF","OS","FV","?"].indexOf(b.position)||b.ability-a.ability);
 const onField=(id:number)=>draft.includes(id);

 function swapSlots(a:number,b:number){
   const ia=draft.indexOf(a),ib=draft.indexOf(b);
   if(ia<0||ib<0)return;
   const pa=byId.get(a),pb=byId.get(b);
   if((ia===0&&pb?.position!=="KL")||(ib===0&&pa?.position!=="KL")){setMessage("Kaleci yuvasına yalnızca kaleci geçebilir.");return;}
   const next=[...draft];next[ia]=b;next[ib]=a;setDraft(next);
   setMessage(`${pa?.name} ve ${pb?.name} yer değiştirdi.`);
 }
 function substitute(benchId:number,fieldId:number){
   const slot=draft.indexOf(fieldId);
   const incoming=byId.get(benchId),outgoing=byId.get(fieldId);
   if(slot<0||!incoming||!outgoing)return;
   if(live.players[fieldId]?.red){setMessage("Kırmızı kart gören oyuncu değiştirilemez.");return;}
   const benchKeeper=bench.some(p=>p.position==="KL");
   if(slot===0&&incoming.position!=="KL"&&benchKeeper){setMessage("Kaleci yuvasına yalnızca kaleci girebilir.");return;}
   if(slot!==0&&incoming.position==="KL"){setMessage("Kaleci yalnızca kaleci yuvasına girebilir.");return;}
   const pendingIn=changes.find(c=>c.in===fieldId);
   if(pendingIn&&pendingIn.out===benchId){undo(pendingIn);return;}
   if(!pendingIn&&remaining<=0){setMessage(`Değişiklik hakkın kalmadı (${maxSubs}/${maxSubs}).`);return;}
   if(!pendingIn&&noWindow){setMessage("Değişiklik pencerelerinin hepsini kullandın. Devre arasında değişiklik yapabilirsin.");return;}
   const next=[...draft];next[slot]=benchId;setDraft(next);
   if(pendingIn)setChanges(changes.map(c=>c===pendingIn?{...c,in:benchId}:c));
   else if(original.has(fieldId))setChanges([...changes,{out:fieldId,in:benchId}]);
   setMessage(`${outgoing.name} çıkıyor, ${incoming.name} giriyor.`);
 }
 function act(source:number,target:number){
   if(source===target)return;
   const sOn=onField(source),tOn=onField(target);
   if(sOn&&tOn)swapSlots(source,target);
   else if(!sOn&&tOn)substitute(source,target);
   else if(sOn&&!tOn)substitute(target,source);
   else setMessage("Bir yedeği sahadaki bir oyuncuyla eşleştir.");
 }
 function undo(change:Change){
   const slot=draft.indexOf(change.in);
   if(slot<0)return;
   const next=[...draft];next[slot]=change.out;setDraft(next);
   setChanges(changes.filter(c=>c!==change));
   setMessage("Değişiklik geri alındı.");
 }
 function tap(id:number){
   if(selected===undefined){setSelected(id);setMessage(`${byId.get(id)?.name} seçildi. Şimdi yer değiştireceği oyuncuya dokun.`);return;}
   if(selected===id){setSelected(undefined);return;}
   act(selected,id);setSelected(undefined);
 }

 /* İşaretçi tabanlı sürükle-bırak: fare, kalem ve dokunmatik ekranlarda çalışır. */
 function start(e:ReactPointerEvent,id:number,touchDrag:boolean){
   pointerKind.current=e.pointerType;
   if(e.button!==0)return;
   if(e.pointerType==="touch"&&!touchDrag)return;
   const d={id,x:e.clientX,y:e.clientY,startX:e.clientX,startY:e.clientY,active:false,pointer:e.pointerType};
   dragRef.current=d;setDrag(d);
 }
 useEffect(()=>{
   if(!drag)return;
   const move=(e:PointerEvent)=>{
     const d=dragRef.current;if(!d)return;
     const active=d.active||Math.hypot(e.clientX-d.startX,e.clientY-d.startY)>6;
     const next={...d,x:e.clientX,y:e.clientY,active};
     dragRef.current=next;setDrag(next);
     if(active)e.preventDefault();
   };
   const up=(e:PointerEvent)=>{
     const d=dragRef.current;dragRef.current=undefined;setDrag(undefined);
     if(!d)return;
     if(!d.active){tap(d.id);return;}
     const hit=document.elementFromPoint(e.clientX,e.clientY)?.closest("[data-drop-id]");
     const target=hit?Number(hit.getAttribute("data-drop-id")):NaN;
     if(Number.isFinite(target))act(d.id,target);
     setSelected(undefined);
   };
   window.addEventListener("pointermove",move,{passive:false});
   window.addEventListener("pointerup",up);
   window.addEventListener("pointercancel",up);
   return ()=>{window.removeEventListener("pointermove",move);window.removeEventListener("pointerup",up);window.removeEventListener("pointercancel",up);};
 });

 const rows=formations[shape]??formations["4-4-2"];
 const points=formationPoints(rows,0).map(([x,y])=>[8+(x-5)/54*84,y] as [number,number]);
 const over=drag?.active?document.elementFromPoint(drag.x,drag.y)?.closest("[data-drop-id]")?.getAttribute("data-drop-id"):undefined;

 const card=(p:Player,slot?:number)=>{
   const rating=liveRating(live,p,own);
   const fit=condition(p,mg,live);
   const role=slot!==undefined?positionForSlot(shape,slot):undefined;
   const misplaced=role!==undefined&&slot!==undefined&&slotFit(p,shape,slot)<.9;
   const pending=changes.some(c=>c.in===p.id||c.out===p.id);
   const stats=live.players[p.id];
   return <div key={p.id} data-drop-id={p.id} className={`sub-card ${selected===p.id?"picked":""} ${String(p.id)===over?"drop-over":""} ${pending?"pending":""} ${drag?.active&&drag.id===p.id?"dragging":""}`}
     onPointerDown={e=>start(e,p.id,false)} onClick={()=>{if(pointerKind.current==="touch")tap(p.id);}} onKeyDown={e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();tap(p.id);}}}
     role="button" tabIndex={0} aria-pressed={selected===p.id} aria-label={`${p.name}, ${p.position}`}>
     <span className={`pos pos-${p.position==="?"?"X":p.position}`}>{role??p.position}</span>
     <span className="sub-name">{p.name}
       <small>{misplaced&&<i title="Doğal mevkisinde oynamıyor">⚠ </i>}{p.position} · {p.age||"—"} yaş{stats?.goals?` · ${"⚽".repeat(stats.goals)}`:""}{stats?.yellow?" · 🟨":""}{stats?.injured?" · ✚ sakat":""}</small></span>
     <span className="sub-fit" title={`Kondisyon %${fit}`}><span style={{width:`${fit}%`}} className={fit>=75?"good":fit>=55?"mid":"bad"}/></span>
     <b className={tone(rating)}>{rating?.toFixed(1)??"—"}</b>
   </div>;
 };

 const host=typeof document!=="undefined"?document.querySelector(".stadium-shell")??document.body:undefined;
 const content=<div className="sub-board" role="dialog" aria-modal="true" aria-label="Oyuncu değişikliği">
   <header className="sub-head">
     <div><h2>Oyuncu değişikliği</h2><p className="muted">{message}</p></div>
     <div className="sub-counters">
       <span><b>{Math.max(0,remaining)}</b> değişiklik hakkı</span>
       <span><b>{freeWindow?"Serbest":windowsLeft}</b> {freeWindow?"(devre arası)":"pencere"}</span>
       <label>Diziliş<select value={shape} onChange={e=>setShape(e.target.value)}>{Object.keys(formations).map(f=><option key={f}>{f}</option>)}</select></label>
     </div>
   </header>
   <div className="sub-grid">
     <section className="sub-column"><h3>Sahada</h3>{draft.map((id,slot)=>{const p=byId.get(id);return p?card(p,slot):null;})}</section>
     <section className="sub-pitch">
       <svg viewBox="0 0 100 62" aria-label="Diziliş tahtası">
         <rect x="1" y="1" width="98" height="60" rx="1" fill="none" stroke="#e0f5e5" strokeWidth=".35"/>
         <path d="M50 1V61M1 16H14V46H1M99 16H86V46H99" fill="none" stroke="#e0f5e5" strokeWidth=".35"/>
         <circle cx="50" cy="31" r="7" fill="none" stroke="#e0f5e5" strokeWidth=".35"/>
         {draft.map((id,slot)=>{const p=byId.get(id);const pt=points[slot];if(!p||!pt)return null;
           const fit=condition(p,mg,live),injured=live.players[id]?.injured,red=live.players[id]?.red;
           const misplaced=slotFit(p,shape,slot)<.9;
           return <g key={id} data-drop-id={id} className={`board-player ${selected===id?"picked":""} ${String(id)===over?"drop-over":""}`}
             transform={`translate(${pt[0]} ${pt[1]*.6+1})`} onPointerDown={e=>start(e,id,true)} style={{touchAction:"none"}}>
             <circle r="3.8" fill={red?"#555":kit.primary} stroke={injured?"#ff5a4e":misplaced?"#ffcf4a":kit.secondary} strokeWidth={injured||misplaced?".9":".6"}/>
             <text y="1.3" textAnchor="middle" className="board-pos">{slotPosition(shape,slot,formations[shape])}</text>
             <text y="7.2" textAnchor="middle" className="board-name">{shortName(p.name)}</text>
             <rect x="-4" y="8.2" width="8" height=".9" fill="#ffffff33"/><rect x="-4" y="8.2" width={8*fit/100} height=".9" fill={fit>=75?"#3ccf7e":fit>=55?"#e9b949":"#e2574c"}/>
             {injured&&<text x="4.5" y="-3.5" className="board-flag">✚</text>}
           </g>;})}
       </svg>
     </section>
     <section className="sub-column"><h3>Yedekler ({bench.length})</h3>
       {bench.length?bench.map(p=>card(p)):<p className="muted">Uygun yedek yok.</p>}
       {!!changes.length&&<div className="sub-pending"><h3>Bekleyen değişiklikler</h3>{changes.map(change=><div key={change.out} className="sub-change">
         <span>⇄ {byId.get(change.out)?.name} <b>→</b> {byId.get(change.in)?.name}</span>
         <button className="ghost" onClick={()=>undo(change)}>Geri al</button></div>)}</div>}
     </section>
   </div>
   <footer className="sub-actions">
     <button className="ghost" onClick={onClose}>Vazgeç</button>
     <button className="primary-action" onClick={()=>onConfirm(draft,changes,shape)}>
       {changes.length?`${changes.length} değişikliği onayla`:"Kadroyu onayla"}</button>
   </footer>
   {drag?.active&&<div className="sub-ghost" style={{left:drag.x,top:drag.y}}>{byId.get(drag.id)?.name}</div>}
 </div>;
 // Paneller backdrop-filter kullandığı için tahta, sabit konumlanabilmesi adına kabuğa taşınır.
 return host?createPortal(content,host):content;
}
