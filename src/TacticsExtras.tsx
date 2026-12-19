import {useState} from "react";
import type {Player} from "./engine";
import type {Management,CustomFormation} from "./management";
import {formationRows,loadTactic,parseFormation,saveTactic,slotFit} from "./management";
import {attributesFor} from "./playerRatings";
import {detailedList,detailedPositions,slotPosition} from "./positions";
import type {DetailedPosition} from "./positions";
import {rolesFor,roleSuitability,slotRole,suitabilityStars} from "./roles";
import type {Duty} from "./roles";
import {planHints,planLabels,plans,transitionsOnLose,transitionsOnWin} from "./matchTactics";
import type {OnLose,OnWin,Plan} from "./matchTactics";
import {cornerRoutines,freeKickRoutines,setPieceDefences} from "./setPieces";
import type {SetPieceOrders} from "./setPieces";

interface Props {m:Management;squad:Player[];slot:number;busy:boolean;change:(patch:Partial<Management>)=>Promise<unknown>|void;onError:(text:string)=>void}

/** Seçili yuvanın rolü ve görevi: rol uygunluğu yıldızla gösterilir; görev seçenekleri role göre sınırlıdır. */
export function RoleControls({m,squad,slot,busy,change}:Props){
  const position=slotPosition(m.formation,slot,formationRows(m.formation));
  const role=slotRole(m.roles?.[slot],position);
  const player=squad.find(p=>p.id===m.lineup[slot]);
  const suit=player?roleSuitability(attributesFor(player),role):undefined;
  const duty=m.duties?.[slot]&&role.duties.includes(m.duties[slot] as Duty)?m.duties[slot]:role.duties.includes("Destek")?"Destek":role.duties[0];
  return <fieldset className="role-controls" disabled={busy}>
    <legend>{slot+1}. yuva · {detailedPositions[position].label}{player?` · ${player.name}`:""}</legend>
    <label>Rol<select value={role.id} onChange={e=>{const next=rolesFor(position).find(r=>r.id===e.target.value)!;
      const d=next.duties.includes(duty as Duty)?duty:next.duties.includes("Destek")?"Destek":next.duties[0];
      void change({roles:{...m.roles,[slot]:next.id},duties:{...m.duties,[slot]:d}});}}>
      {rolesFor(position).map(r=><option key={r.id} value={r.id}>{r.label}{player?` ${suitabilityStars(roleSuitability(attributesFor(player),r))}`:""}{r.positions.includes(position)?"":" (farklı mevki)"}</option>)}
    </select></label>
    <label>Görev<select value={duty} onChange={e=>void change({duties:{...m.duties,[slot]:e.target.value as Duty}})}>
      {role.duties.map(d=><option key={d}>{d}</option>)}</select></label>
    <small className="muted">{role.hint}{suit!==undefined?` · Uygunluk ${suitabilityStars(suit)}`:""}</small>
  </fieldset>;
}

/** Oyun planı, geçişler ve topa sahipken/değilken konum. */
export function PlanControls({m,busy,change}:Props){
  return <fieldset className="plan-controls" disabled={busy}><legend>Oyun planı ve geçişler</legend>
    <label>Taktik profili<select value={m.plan??"Dengeli"} onChange={e=>void change({plan:e.target.value as Plan,onWin:undefined,onLose:undefined})}>
      {plans.map(p=><option key={p} value={p}>{planLabels[p]}</option>)}</select></label>
    <small className="muted">{planHints[m.plan??"Dengeli"]}</small>
    <label>Top kazanınca<select value={m.onWin??""} onChange={e=>void change({onWin:(e.target.value||undefined) as OnWin|undefined})}>
      <option value="">Plan varsayılanı</option>{transitionsOnWin.map(x=><option key={x}>{x}</option>)}</select></label>
    <label>Top kaybedince<select value={m.onLose??""} onChange={e=>void change({onLose:(e.target.value||undefined) as OnLose|undefined})}>
      <option value="">Plan varsayılanı</option>{transitionsOnLose.map(x=><option key={x}>{x}</option>)}</select></label>
    <label>Topa sahipken önde konumlanma {m.push??50}<input type="range" min="0" max="100" value={m.push??50} onChange={e=>void change({push:+e.target.value})}/></label>
    <small className="muted">Savunma çizgisi rakip topa sahipken, önde konumlanma takım topa sahipken uygulanır.</small>
  </fieldset>;
}

/** Duran top organizasyonları ve VAR ayarı. */
export function SetPieceControls({m,squad,busy,change}:Props){
  const sp:SetPieceOrders=m.setPieces??{};
  const set=(patch:Partial<SetPieceOrders>)=>void change({setPieces:{...sp,...patch}});
  const pick=(label:string,value:number|undefined,on:(id:number|undefined)=>void,score:(p:Player)=>number)=><label key={label}>{label}
    <select value={value??""} onChange={e=>on(e.target.value===""?undefined:Number(e.target.value))}>
      <option value="">Otomatik (en uygun)</option>
      {squad.filter(p=>p.position!=="KL").sort((a,b)=>score(b)-score(a)).map(p=><option key={p.id} value={p.id}>{p.name} ({Math.round(score(p))}){m.lineup.includes(p.id)?"":" · yedek"}</option>)}
    </select></label>;
  const order=sp.penaltyOrder??[];
  const a=(p:Player)=>attributesFor(p);
  return <details className="set-pieces"><summary>Duran toplar</summary><fieldset disabled={busy}>
    {[0,1,2].map(i=>pick(`Penaltı ${i+1}. sırada`,order[i],id=>{const next=[...order];next[i]=id as number;set({penaltyOrder:next.filter((x,j)=>x!==undefined&&next.indexOf(x)===j)});},p=>a(p).penalties*.75+a(p).composure*.25))}
    {pick("Sol korner",sp.cornerLeft,id=>set({cornerLeft:id}),p=>a(p).corners)}
    {pick("Sağ korner",sp.cornerRight,id=>set({cornerRight:id}),p=>a(p).corners)}
    {pick("Yakın mesafe frikik",sp.freeKickNear,id=>set({freeKickNear:id}),p=>a(p).freeKicks)}
    {pick("Uzak mesafe frikik (orta)",sp.freeKickFar,id=>set({freeKickFar:id}),p=>a(p).corners*.6+a(p).passing*.4)}
    <label>Korner organizasyonu<select value={sp.corner??"Karışık"} onChange={e=>set({corner:e.target.value as SetPieceOrders["corner"]})}>{cornerRoutines.map(x=><option key={x}>{x}</option>)}</select></label>
    <label>Frikik organizasyonu<select value={sp.freeKick??"Karışık"} onChange={e=>set({freeKick:e.target.value as SetPieceOrders["freeKick"]})}>{freeKickRoutines.map(x=><option key={x}>{x}</option>)}</select></label>
    <label>Duran top savunması<select value={sp.defence??"Karma"} onChange={e=>set({defence:e.target.value as SetPieceOrders["defence"]})}>{setPieceDefences.map(x=><option key={x}>{x}</option>)}</select></label>
    <small className="muted">Atanan oyuncu sahada değilse en uygun alternatif otomatik seçilir. Ön direk: kısa mesafe kafa; arka direk: hava gücü yüksek takımlar için; kısa korner: ceza sahası dışından şut.</small>
    <label className="check"><input type="checkbox" checked={m.var!==false} onChange={e=>void change({var:e.target.checked})}/> VAR sistemi</label>
  </fieldset></details>;
}

/** Taktikleri isimle kaydetme/yükleme ve özel diziliş oluşturma. */
export function TacticLibrary({m,busy,change,onError}:Props){
  const [name,setName]=useState("");
  const [rows,setRows]=useState("4-1-2-1-2");
  const parsed=parseFormation(rows);
  const [slots,setSlots]=useState<DetailedPosition[]|undefined>();
  const draft=parsed?Array.from({length:11},(_,i)=>slots?.[i]??slotPosition(rows,i,parsed)):[];
  return <details className="tactic-library"><summary>Taktik kütüphanesi ve özel diziliş</summary><fieldset disabled={busy}>
    <div className="row"><input placeholder="Taktik adı (ör. Deplasman planı)" value={name} onChange={e=>setName(e.target.value)} maxLength={40}/>
      <button type="button" disabled={!name.trim()} onClick={()=>{void change({savedTactics:saveTactic(m,name).savedTactics});onError(`“${name.trim()}” kaydedildi.`);setName("");}}>Taktiği kaydet</button></div>
    {(m.savedTactics??[]).length?<ul className="saved-tactics">{m.savedTactics!.map(t=><li key={t.name}><b>{t.name}</b> · {t.formation} · {planLabels[t.plan??"Dengeli"]}
      <button type="button" onClick={()=>{void change(loadTactic(m,t.name));onError(`“${t.name}” yüklendi; ilk 11 korundu.`);}}>Yükle</button>
      <button type="button" onClick={()=>{if(confirm(`“${t.name}” taktiği silinsin mi?`))void change({savedTactics:m.savedTactics!.filter(x=>x.name!==t.name)});}}>Sil</button></li>)}</ul>:
      <p className="muted">Kayıtlı taktik yok. Kaydedilen taktik diziliş, plan, geçişler, roller ve görevleri içerir.</p>}
    <h4>Özel diziliş</h4>
    <label>Satırlar (savunmadan hücuma, toplam 10)<input value={rows} onChange={e=>{setRows(e.target.value.replace(/[^0-9-]/g,""));setSlots(undefined);}} placeholder="4-1-2-1-2"/></label>
    {!parsed&&<small className="muted">Geçerli değil: 2–5 satır ve toplam 10 saha oyuncusu olmalı.</small>}
    {parsed&&<div className="custom-slots">{draft.map((pos,i)=>i===0?null:<label key={i}>{i}.<select value={pos} onChange={e=>{const next=[...draft];next[i]=e.target.value as DetailedPosition;setSlots(next);}}>
      {detailedList.filter(x=>x!=="KL").map(x=><option key={x}>{x}</option>)}</select></label>)}</div>}
    <button type="button" disabled={!parsed} onClick={()=>{
      const entry:CustomFormation={name:rows,rows:parsed!,slots:draft};
      void change({customFormations:[...(m.customFormations??[]).filter(f=>f.name!==rows),entry],formation:rows});
      onError(`${rows} dizilişi kaydedildi ve seçildi.`);
    }}>Dizilişi kaydet ve kullan</button>
  </fieldset></details>;
}
export {slotFit};
