import type {AssistantMode,AssistantSettings} from "./assistant";
import type {Alert} from "./assistant";

const modes:[AssistantMode,string,string][]=[
  ["manuel","Manuel","Bütün kararları sen verirsin; yardımcı antrenör yalnızca uyarır."],
  ["oneri","Öneri","Yardımcı antrenör öneri sunar, sen onaylarsın."],
  ["otomatik","Tam otomatik","İzin verdiğin kararları yardımcı antrenör kendisi uygular ve gerekçesini anlatıma yazar."]
];
const options:[keyof AssistantSettings,string][]=[
  ["subTired","Yorgun oyuncuları değiştir"],["subInjured","Sakatlanan oyuncuları değiştir"],["subInjuryRisk","Sakatlık riski yüksek oyuncuları değiştir"],
  ["subSecondYellow","İkinci sarı kart riski yüksek oyuncuları değiştir"],["subLowRating","Düşük performans gösteren oyuncuları değiştir"],
  ["subByScore","Skora göre oyuncu değiştir"],["youth","Genç oyunculara süre ver"],["restStars","Yıldız oyuncuları önemli maçlar için dinlendir"],
  ["keepKeeper","Kaleciyi zorunlu olmadıkça değiştirme"],["confirmSubs","Değişiklik öncesinde benden onay iste"]
];

/** Yardımcı antrenör ayarları: çalışma modu, otomasyon izinleri ve değişiklik kuralları (kariyer bazında saklanır). */
export function AssistantSettingsPanel({value,onChange,disabled}:{value:AssistantSettings;onChange:(next:AssistantSettings)=>void;disabled?:boolean}){
  const set=(patch:Partial<AssistantSettings>)=>onChange({...value,...patch});
  return <div className="assistant-settings">
    <div className="assistant-modes" role="radiogroup" aria-label="Yardımcı antrenör modu">
      {modes.map(([mode,label,hint])=><button key={mode} type="button" role="radio" aria-checked={value.mode===mode} className={value.mode===mode?"active":""}
        disabled={disabled} title={hint} onClick={()=>set({mode})}>{label}</button>)}
    </div>
    <small className="muted">{modes.find(m=>m[0]===value.mode)?.[2]}</small>
    <fieldset disabled={disabled}><legend>Otomasyon izinleri</legend>
      <label className="check"><input type="checkbox" checked={value.allowSubs} onChange={e=>set({allowSubs:e.target.checked})}/> Oyuncu değişiklikleri</label>
      <label className="check"><input type="checkbox" checked={value.allowTactics} onChange={e=>set({allowTactics:e.target.checked})}/> Taktik değişiklikleri</label>
      <label className="check"><input type="checkbox" checked={value.allowRotation} onChange={e=>set({allowRotation:e.target.checked})}/> Maç öncesi rotasyon</label>
      <label className="check"><input type="checkbox" checked={value.notifications} onChange={e=>set({notifications:e.target.checked})}/> Yardımcı antrenör bildirimleri</label>
    </fieldset>
    <fieldset disabled={disabled}><legend>Otomatik oyuncu değişikliği</legend>
      {options.map(([key,label])=><label key={key} className="check"><input type="checkbox" checked={!!value[key]} onChange={e=>set({[key]:e.target.checked} as Partial<AssistantSettings>)}/> {label}</label>)}
      <label>Kondisyon sınırı %{value.conditionLimit}<input type="range" min="40" max="85" value={value.conditionLimit} onChange={e=>set({conditionLimit:+e.target.value})}/></label>
      <label>Performans puanı sınırı {value.ratingLimit.toFixed(1)}<input type="range" min="4" max="7.5" step="0.1" value={value.ratingLimit} onChange={e=>set({ratingLimit:+e.target.value})}/></label>
      <label>Başlangıç dakikası {value.startMinute}′<input type="range" min="0" max="85" step="1" value={value.startMinute} onChange={e=>set({startMinute:+e.target.value})}/></label>
      <small className="muted">Sakatlık gibi acil durumlar başlangıç dakikasından bağımsız değerlendirilir.</small>
    </fieldset>
  </div>;
}

const levelClass:Record<string,string>={kritik:"lvl-critical",yüksek:"lvl-high",orta:"lvl-mid",düşük:"lvl-low"};
/** Canlı maç bildirim paneli: önem sırasına göre öneriler; Uygula / Reddet / Daha sonra hatırlat. */
export function AssistantAlerts({alerts,onApply,onDismiss,onSnooze}:{alerts:Alert[];onApply:(a:Alert)=>void;onDismiss:(a:Alert)=>void;onSnooze:(a:Alert)=>void}){
  if(!alerts.length)return null;
  return <section className="assistant-alerts" aria-label="Yardımcı antrenör bildirimleri" aria-live="polite">
    <h3>Yardımcı antrenör</h3>
    <ul>{alerts.slice(0,4).map(a=><li key={a.key} className={levelClass[a.level]}>
      <span className="alert-text"><b className="alert-level">{a.level}</b> {a.minute}′ {a.text}</span>
      <span className="alert-actions">
        {(a.sub||a.tactic)&&<button type="button" className="primary-action" onClick={()=>onApply(a)}>Uygula</button>}
        <button type="button" onClick={()=>onDismiss(a)}>Reddet</button>
        {a.level!=="kritik"&&<button type="button" onClick={()=>onSnooze(a)}>Daha sonra hatırlat</button>}
      </span>
    </li>)}</ul>
    {alerts.length>4&&<small className="muted">+{alerts.length-4} bildirim daha</small>}
  </section>;
}
