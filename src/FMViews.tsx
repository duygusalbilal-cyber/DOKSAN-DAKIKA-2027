import {formatDate,formatShort,matchDate,contractEnd} from "./calendar";
import {standings} from "./engine";
import type {Career,Match} from "./engine";
import {management,moraleLabel,seasonObjective,transferWindow} from "./management";
import {weeklyWage} from "./playerRatings";
import {clubTheme} from "./stadiumTheme";

const money=(v:number)=>new Intl.NumberFormat("tr-TR",{style:"currency",currency:"EUR",notation:Math.abs(v)>=1e6?"compact":"standard",maximumFractionDigits:Math.abs(v)>=1e6?1:0}).format(v);

/** Bir kulübün son maç sonuçları (G/B/M), en yeniden eskiye. */
export function clubForm(c:Career,clubId:number,count=5){
  const form:("G"|"B"|"M")[]=[];
  for(let week=Math.min(c.week,c.fixtures.length)-1;week>=0&&form.length<count;week--){
    const m=c.fixtures[week]?.find(x=>(x.home===clubId||x.away===clubId)&&x.hg!==undefined);
    if(!m)continue;
    const own=m.home===clubId?m.hg!-m.ag!:m.ag!-m.hg!;
    form.push(own>0?"G":own<0?"M":m.winner===undefined?"B":m.winner===clubId?"G":"M");
  }
  return form;
}

export function FormChips({form}:{form:("G"|"B"|"M")[]}){
  if(!form.length)return <span className="muted">—</span>;
  return <span className="form-chips" aria-label={`Form: ${form.join(" ")}`}>
    {form.slice().reverse().map((r,i)=><b key={i} className={`chip chip-${r}`}>{r}</b>)}
  </span>;
}

function Meter({value,label}:{value:number;label:string}){
  const tone=value>=70?"good":value>=40?"mid":"bad";
  return <div className="meter"><div className="meter-head"><span>{label}</span><b>{value}/100</b></div>
    <div className={`meter-bar ${tone}`}><span style={{width:`${Math.max(2,Math.min(100,value))}%`}}/></div></div>;
}

function competitionName(c:Career,m:Match){
  if(!m.competition||!m.competition.startsWith("cup:"))return c.leagues?.find(l=>l.id===m.competition)?.name??"Lig maçı";
  return c.tournaments?.find(t=>t.id===m.competition)?.name??"Kupa";
}

export function Dashboard({c,leagueTitle,onPage,onClub,onPlayer}:{c:Career;leagueTitle:string;onPage:(page:string)=>void;onClub:(id:number)=>void;onPlayer:(id:number)=>void}){
  const m=management(c);
  const club=c.clubs.find(x=>x.id===c.clubId)!;
  const name=(id:number)=>c.clubs.find(x=>x.id===id)?.name??"—";
  const table=standings(c);
  const position=table.findIndex(x=>x.id===c.clubId)+1;
  const objective=m.objective?.season===c.season?m.objective:seasonObjective(c);
  const squad=c.players.filter(p=>p.clubId===c.clubId&&!p.retired);
  const next=c.fixtures[c.week]?.find(x=>x.home===c.clubId||x.away===c.clubId);
  const opponent=next?(next.home===c.clubId?next.away:next.home):undefined;
  const opponentRow=opponent!==undefined?table.findIndex(x=>x.id===opponent)+1:0;
  const upcoming=c.fixtures.map((round,week)=>({week,match:round.find(x=>x.home===c.clubId||x.away===c.clubId)}))
    .filter(x=>x.week>c.week&&x.match).slice(0,5);
  const injured=squad.filter(p=>(m.injuries?.[p.id]??0)>0);
  const banned=squad.filter(p=>(m.suspensions?.[p.id]??0)>0);
  const tired=squad.filter(p=>(m.fitness[p.id]??100)<75&&!injured.includes(p));
  const expiring=squad.filter(p=>(m.contracts?.[p.id]?.until??99999)<=c.season+1);
  const wages=squad.reduce((sum,p)=>sum+(m.contracts?.[p.id]?.wage??weeklyWage(p)),0);
  const value=squad.reduce((sum,p)=>sum+p.value,0);
  const start=Math.max(0,Math.min(position-4,table.length-7));
  const mini=table.length<=8?table:[...(start>0?[table[0]]:[]),...table.slice(start,start+7)];
  const onTrack=position>0&&position<=objective.target;
  const date=matchDate(c.season,Math.min(c.week,c.fixtures.length),c.fixtures.length);

  return <div className="fm-dashboard">
    <section className="fm-hero stadium-hero" style={clubTheme(club.name,club.color,club.color2)}>
      <div>
        <small>{formatDate(date)} · {leagueTitle}</small>
        <h1>{club.name}</h1>
        <p>{c.manager} · Teknik direktör · {transferWindow(c)?"Transfer dönemi açık":"Transfer dönemi kapalı"}</p>
      </div>
      <div className="fm-hero-rank"><small>LİG SIRASI</small><b>{position||"—"}.</b><FormChips form={clubForm(c,c.clubId)}/></div>
    </section>

    <div className="fm-grid">
      <section className="panel fm-card fm-next">
        <h2>Sıradaki maç</h2>
        {next&&opponent!==undefined?<>
          <p className="muted">{formatDate(date)} · {competitionName(c,next)} · {next.home===c.clubId?"İç saha":"Deplasman"}</p>
          <div className="fm-versus">
            <button className="text-button" onClick={()=>onClub(next.home)}>{name(next.home)}</button>
            <span>v</span>
            <button className="text-button" onClick={()=>onClub(next.away)}>{name(next.away)}</button>
          </div>
          <dl className="fm-facts">
            <dt>Rakip sırası</dt><dd>{opponentRow?`${opponentRow}.`:"—"}</dd>
            <dt>Rakip formu</dt><dd><FormChips form={clubForm(c,opponent)}/></dd>
            <dt>Rakip oyun planı</dt><dd>{c.clubs.find(x=>x.id===opponent)?.coachPlan??"Dengeli"}</dd>
          </dl>
          <div className="fm-actions">
            <button onClick={()=>onPage("Maç Merkezi")}>Maça hazırlan</button>
            <button className="ghost" onClick={()=>onPage("Taktik")}>Taktiği düzenle</button>
          </div>
        </>:<p>{c.week>=c.fixtures.length?"Sezon tamamlandı. Üst menüden yeni sezona geçin.":"Bu hafta maç yok."}</p>}
      </section>

      <section className="panel fm-card">
        <h2>Yönetim ve taraftar</h2>
        <p className="fm-objective"><small>SEZON HEDEFİ</small><b>{objective.label}</b>
          <span className={onTrack?"good-text":"bad-text"}>{position?`Şu an ${position}. · hedef ${objective.target}. veya üstü`:""}</span></p>
        <Meter label="Yönetim güveni" value={m.board??65}/>
        <Meter label="Taraftar memnuniyeti" value={m.fans??65}/>
        <Meter label={`Takım morali · ${moraleLabel(m.morale)}`} value={m.morale}/>
      </section>

      <section className="panel fm-card">
        <h2>Lig tablosu</h2>
        <table className="fm-mini"><thead><tr><th>#</th><th>Takım</th><th>O</th><th>AV</th><th>P</th></tr></thead>
          <tbody>{mini.map(row=>{const rank=table.indexOf(row)+1;return <tr key={row.id} className={row.id===c.clubId?"selected":""}>
            <td>{rank}</td><td><button className="text-button" onClick={()=>onClub(row.id)}>{row.name}</button></td>
            <td>{row.p}</td><td>{row.gf-row.ga}</td><td><b>{row.pts}</b></td></tr>;})}</tbody></table>
        <button className="ghost" onClick={()=>onPage("Puan Durumu")}>Tam tablo</button>
      </section>

      <section className="panel fm-card">
        <h2>Gelen kutusu</h2>
        {m.news.length?<ul className="fm-inbox">{m.news.slice(0,6).map((item,i)=><li key={i}>{item}</li>)}</ul>:<p className="muted">Yeni mesaj yok.</p>}
        <button className="ghost" onClick={()=>onPage("Haberler")}>Tüm mesajlar</button>
      </section>

      <section className="panel fm-card">
        <h2>Kadro durumu</h2>
        <ul className="fm-alerts">
          <li><b className="badge bad">✚ {injured.length}</b> Sakat {injured.slice(0,3).map(p=><button key={p.id} className="text-button" onClick={()=>onPlayer(p.id)}>{p.name}</button>)}</li>
          <li><b className="badge warn">■ {banned.length}</b> Cezalı {banned.slice(0,3).map(p=><button key={p.id} className="text-button" onClick={()=>onPlayer(p.id)}>{p.name}</button>)}</li>
          <li><b className="badge mid">♥ {tired.length}</b> Kondisyonu düşük</li>
          <li><b className="badge info">✎ {expiring.length}</b> Sözleşmesi bu sezon bitiyor {expiring.slice(0,3).map(p=><button key={p.id} className="text-button" onClick={()=>onPlayer(p.id)}>{p.name}</button>)}</li>
        </ul>
        <button className="ghost" onClick={()=>onPage("Kadro")}>Kadroya git</button>
      </section>

      <section className="panel fm-card">
        <h2>Fikstür</h2>
        {upcoming.length?upcoming.map(({week,match})=><div className="fm-fixture" key={week}>
          <small>{formatShort(matchDate(c.season,week,c.fixtures.length))}</small>
          <span>{match!.home===c.clubId?"İç saha":"Deplasman"}</span>
          <b>{name(match!.home===c.clubId?match!.away:match!.home)}</b>
        </div>):<p className="muted">Planlanmış maç yok.</p>}
        <button className="ghost" onClick={()=>onPage("Takvim")}>Tüm fikstür</button>
      </section>
    </div>

    <div className="stats fm-money">
      {[["Transfer bütçesi",money(club.budget)],["Haftalık maaş",money(wages)],["Kadro değeri",money(value)],["Kadro",`${squad.length} oyuncu`]]
        .map(([label,v])=><div className="panel" key={label}><small>{label}</small><h2>{v}</h2></div>)}
    </div>
    {expiring.length>0&&<p className="muted">Sözleşme bitişi: {expiring.slice(0,6).map(p=>`${p.name} (${contractEnd(m.contracts![p.id].until)})`).join(", ")}</p>}
  </div>;
}
