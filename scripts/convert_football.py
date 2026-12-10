import json, hashlib, datetime
from pathlib import Path
from collections import defaultdict
import pyarrow.parquet as pq
root=Path(__file__).resolve().parents[1]; data=root/'football-data'
meta=json.loads((data/'source.json').read_text())
def rows(k):
 p=data/(k+'.parquet'); assert hashlib.sha256(p.read_bytes()).hexdigest()==meta['files'][k]['sha256']; return pq.read_table(p).to_pylist()
def s(v): return str(v or '').strip()
def key(*v): return hashlib.sha256('|'.join(v).encode()).hexdigest()[:24]
clubs={s(x['wikipedia_title']):x for x in rows('club')}; comps={x['code']:x for x in rows('competition')}; countries={x['code']:x for x in rows('country')}; births={x['player_qid']:s(x['birth_date']) for x in rows('birth') if x['precision']==11}; groups=defaultdict(dict); squads=defaultdict(dict)
for x in rows('club_season'): groups[x['competition']][x['club']]=x
for x in rows('squad'):
 if x['stint']=='left_mid' or not s(x['player']): continue
 k=(x['competition'],x['club']); pid=s(x['player_qid']) or s(x['player']); squads[k][pid]=x
out=dict(version=1,season='2026/2027',updatedAt=meta['generated_at'],countries=[],leagues=[],clubs=[],players=[],transfers=[]); report=[]
for code,teams in sorted(groups.items()):
 c=comps.get(code,{}); country=c.get('country_code'); level=c.get('level'); missing=[n for n in teams if len(squads[code,n])<11]; playable=bool(country in countries and level in (1,2,3,4) and len(teams)>=2 and not missing)
 report.append(dict(league=code,clubs=len(teams),missing=missing,playable=playable))
 if not playable: continue
 if not any(x['id']==country for x in out['countries']): out['countries'].append(dict(id=country,name=s(countries[country]['name_en']) or country))
 out['leagues'].append(dict(id=code,countryId=country,name=s(c['name_en']) or code,tier=level))
 for name in sorted(teams):
  x=clubs.get(name,{}); cid=key(code,name); out['clubs'].append(dict(id=cid,leagueId=code,name=s(x.get('name_local')) or s(x.get('name_en')) or name,city=s(x.get('city')),stadium=s(x.get('stadium')),source='OpenFootballBase / Wikidata',**({'stadiumCapacity':x['stadium_capacity']} if x.get('stadium_capacity') else {})))
  for pid,p in squads[code,name].items():
   b=births.get(p['player_qid'],'')
   try: datetime.date.fromisoformat(b)
   except ValueError: b=''
   out['players'].append(dict(id=key(cid,pid),clubId=cid,name=s(p['player']),birthDate=b,nationality=s(p['nationality']),position={'GK':'KL','DF':'DF','MF':'OS','FW':'FV'}.get(p['position'],'?'),source=f"OpenFootballBase / https://{s(p['source_lang']) or 'en'}.wikipedia.org/w/index.php?oldid={p['source_revid']}"))
assert out['leagues'], 'No playable leagues'
(root/'src'/'bundledFootball.ts').write_text('const data: unknown = '+json.dumps(out,ensure_ascii=False)+'; export default data;\n',encoding='utf-8'); (root/'public').mkdir(exist_ok=True); (root/'public'/'football-coverage.json').write_text(json.dumps(report,ensure_ascii=False,indent=2),encoding='utf-8'); print({k:len(out[k]) for k in ['countries','leagues','clubs','players']})
