import type {Player} from "./engine";
import {configure,management} from "./management";
import type {ManagedCareer} from "./management";
import {attributeGroups,dayNames,intensities,scheduleLoad,sessionTypes,weekSchedule} from "./training";
import type {Intensity,Program,ProgramKind,Session,SessionType} from "./training";
import {focuses} from "./development";
import type {Focus} from "./development";
import {detailedList,detailedPositions,naturalPosition} from "./positions";
import {roles} from "./roles";
import {developmentFactor,personalityOf} from "./personality";

/** Antrenman: haftalık takvim, yoğunluk, bireysel gelişim programları ve haftalık rapor. */
export default function TrainingView({c,busy,apply,onPlayer}:{c:ManagedCareer;busy:boolean;apply:(action:()=>ManagedCareer)=>void;onPlayer:(id:number)=>void}){
  const m=management(c), squad=c.players.filter(p=>p.clubId===c.clubId&&!p.retired);
  const schedule=weekSchedule(m), load=scheduleLoad(schedule);
  const setDay=(i:number,patch:Partial<Session>)=>{const next=[...schedule];next[i]={...next[i],...patch};apply(()=>configure(c,{schedule:next,trainingDays:undefined}));};
  const setProgram=(p:Player,program?:Program)=>{const next={...(m.programs??{})};if(program)next[p.id]=program;else delete next[p.id];apply(()=>configure(c,{programs:next}));};
  const fam=m.familiarity?.value??50;
  return <>
    <div className="training-meters">
      <span>Haftalık yük <b className={load.intensity>8?"bad-text":load.intensity<2.5?"muted":""}>{load.intensity.toFixed(1)}</b></span>
      <span>Dinlenme <b>{load.recovery.toFixed(1)} gün</b></span>
      <span>Takım uyumu <b>{Math.round(m.cohesion??60)}/100</b></span>
      <span>Taktik alışkanlık <b>{Math.round(fam)}/100</b></span>
      <span>Maç hazırlığı <b>{m.matchPrep??0}/2</b></span>
      <span>Takım morali <b>{m.morale}/100</b></span>
    </div>
    <p className="muted">Yük 8'in üstündeyse sakatlık riski ve yorgunluk artar. Takım uyumu ve taktik alışkanlık maç motorunda pas oyununu ve savunma düzenini etkiler; diziliş veya oyun planı değişince alışkanlık yarıya iner.</p>
    <div className="week-grid">{schedule.map((s,i)=><fieldset key={i} disabled={busy}><legend>{dayNames[i]}</legend>
      <select aria-label={`${dayNames[i]} antrenman türü`} value={s.type} onChange={e=>setDay(i,{type:e.target.value as SessionType})}>{sessionTypes.map(t=><option key={t}>{t}</option>)}</select>
      <select aria-label={`${dayNames[i]} yoğunluk`} value={s.intensity} disabled={s.type==="Dinlenme"} onChange={e=>setDay(i,{intensity:e.target.value as Intensity})}>{intensities.map(t=><option key={t}>{t}</option>)}</select>
    </fieldset>)}</div>
    {m.trainingReport&&<section className="training-report"><h2>Haftalık antrenman raporu · Hafta {m.trainingReport.week}</h2><ul>{m.trainingReport.lines.map((l,i)=><li key={i}>{l}</li>)}</ul></section>}
    <h2>Bireysel gelişim programları</h2>
    <p className="muted">Özellik programı ilgili özellikleri yavaşça geliştirir. Mevki ve rol programları ilerleme %100 olunca tamamlanır; oyuncu yeni mevkiyi alternatif mevki olarak, yeni rolü daha yüksek uygunlukla oynar. Gelişim hızı yaş, kişilik, antrenör ve tesise bağlıdır.</p>
    <div className="tablewrap"><table><thead><tr><th>Oyuncu</th><th>Yaş</th><th>Mevki</th><th>Gelişim hızı</th><th>Program</th><th>Hedef</th><th>İlerleme</th><th>Takımla çalışma</th></tr></thead>
      <tbody>{squad.map(p=>{const prog=m.programs?.[p.id];const speed=developmentFactor(personalityOf(p))*((p.age||25)<=21?1.3:p.age<=24?1.1:p.age<=28?.85:.55);
        return <tr key={p.id}><td><button className="text-button" onClick={()=>onPlayer(p.id)}>{p.name}</button></td><td>{p.age||"—"}</td>
        <td title={(p.altPositions??[]).length?`Öğrenilen: ${p.altPositions!.join(", ")}`:undefined}>{naturalPosition(p)}{(p.altPositions??[]).length?` +${p.altPositions!.length}`:""}</td>
        <td>{speed>=1.15?"Hızlı":speed>=.85?"Normal":"Yavaş"}</td>
        <td><select disabled={busy} aria-label={`${p.name} program türü`} value={prog?.kind??""} onChange={e=>{const kind=e.target.value as ProgramKind|"";
          if(!kind)setProgram(p);else setProgram(p,{kind,target:kind==="özellik"?Object.keys(attributeGroups)[0]:kind==="mevki"?detailedList.find(x=>x!==naturalPosition(p)&&x!=="KL")!:roles.find(r=>r.group===p.position)?.id??roles[0].id,progress:0});}}>
          <option value="">Yok</option><option value="özellik">Özellik geliştirme</option><option value="mevki">Yeni mevki</option><option value="rol">Yeni rol</option></select></td>
        <td>{prog&&<select disabled={busy} aria-label={`${p.name} program hedefi`} value={prog.target} onChange={e=>setProgram(p,{...prog,target:e.target.value,progress:0})}>
          {prog.kind==="özellik"?Object.keys(attributeGroups).map(g=><option key={g}>{g}</option>):
           prog.kind==="mevki"?detailedList.filter(x=>x!==naturalPosition(p)&&(p.position==="KL")===(x==="KL")).map(x=><option key={x} value={x}>{detailedPositions[x].label}</option>):
           roles.filter(r=>(r.group==="KL")===(p.position==="KL")).map(r=><option key={r.id} value={r.id}>{r.label}</option>)}</select>}</td>
        <td>{prog&&prog.kind!=="özellik"?<progress max={100} value={prog.progress??0} title={`%${Math.round(prog.progress??0)}`}/>:prog?"Sürekli":"—"}</td>
        <td><select aria-label={p.name+" bireysel çalışma"} value={m.personalTraining?.[p.id]??""} disabled={busy} onChange={e=>{
          const individual={...m.personalTraining};if(e.target.value)individual[p.id]=e.target.value as Focus;else delete individual[p.id];
          apply(()=>configure(c,{personalTraining:individual}));}}><option value="">Takımla birlikte</option>{focuses.map(o=><option key={o}>{o}</option>)}</select></td>
      </tr>;})}</tbody></table></div>
  </>;
}
