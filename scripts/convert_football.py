import json, hashlib, datetime
from pathlib import Path
from collections import defaultdict
import pyarrow.parquet as pq
root=Path(__file__).resolve().parents[1]; data=root/'football-data'
meta=json.loads((data/'source.json').read_text())
def rows(k):
 p=data/(k+'.parquet')
 expected=meta['files'][k]
 if hashlib.sha256(p.read_bytes()).hexdigest()!=expected['sha256']:
  raise ValueError(f'Invalid checksum: {k}')
 table=pq.read_table(p)
 if table.num_rows!=expected['rows']:
  raise ValueError(f'Unexpected row count: {k}')
 return table.to_pylist()
def s(v): return str(v or '').strip()
def key(*v): return hashlib.sha256('|'.join(v).encode()).hexdigest()[:24]
clubs={s(x['wikipedia_title']):x for x in rows('club')}; comps={x['code']:x for x in rows('competition')}; countries={x['code']:x for x in rows('country')}; births={x['player_qid']:s(x['birth_date']) for x in rows('birth') if x['precision']==11}; groups=defaultdict(dict); squads=defaultdict(dict)
for x in rows('club_season'): groups[x['competition']][x['club']]=x
for x in rows('squad'):
 if x['stint']=='left_mid' or not s(x['player']): continue
 k=(x['competition'],x['club']); pid=s(x['player_qid']) or s(x['player']); squads[k][pid]=x
identity_clubs=defaultdict(set)
out=dict(version=1,season='2026/2027',updatedAt=meta['generated_at'],countries=[],leagues=[],clubs=[],players=[],transfers=[]); report=[]
for code,teams in sorted(groups.items()):
 c=comps.get(code,{}); country=c.get('country_code'); level=c.get('level')
 missing=[n for n in teams if len(squads[code,n])<11]
 no_keeper=[n for n in teams if not any(p['position']=='GK' for p in squads[code,n].values())]
 playable=bool(country in countries and level in (1,2,3,4) and len(teams)>=2 and not missing and not no_keeper)
 report.append(dict(league=code,name=s(c.get('name_en')) or code,country=country,tier=level,
                    clubs=len(teams),missing=missing,noGoalkeeper=no_keeper,playable=playable))
 if not playable: continue
 if not any(x['id']==country for x in out['countries']): out['countries'].append(dict(id=country,name=s(countries[country]['name_en']) or country))
 out['leagues'].append(dict(id=code,countryId=country,name=s(c['name_en']) or code,tier=level))
 for name in sorted(teams):
  x=clubs.get(name,{}); cid=key(code,name); out['clubs'].append(dict(id=cid,leagueId=code,name=s(x.get('name_local')) or s(x.get('name_en')) or name,city=s(x.get('city')),stadium=s(x.get('stadium')),source='OpenFootballBase / Wikidata',**({'stadiumCapacity':x['stadium_capacity']} if (x.get('stadium_capacity') or 0)>0 else {})))
  for pid,p in squads[code,name].items():
   qid=s(p['player_qid'])
   if qid: identity_clubs[qid].add(cid)
   b=births.get(p['player_qid'],'')
   try: datetime.date.fromisoformat(b)
   except ValueError: b=''
   out['players'].append(dict(id=key(cid,pid),clubId=cid,name=s(p['player']),birthDate=b,nationality=s(p['nationality']),position={'GK':'KL','DF':'DF','MF':'OS','FW':'FV'}.get(p['position'],'?'),sourceIdentity=qid,source=f"OpenFootballBase / https://{s(p['source_lang']) or 'en'}.wikipedia.org/w/index.php?oldid={p['source_revid']}"))
if not out['leagues']:
 raise ValueError('No playable leagues')
counts={key:len(out[key]) for key in ['countries','leagues','clubs','players']}
duplicate_players=sum(len(club_ids)>1 for club_ids in identity_clubs.values())
coverage=dict(snapshot=meta['generated_at'],counts=counts,duplicateSourceIdentities=duplicate_players,
              leaguesWithoutGoalkeeper=sum(bool(item['noGoalkeeper']) for item in report),
              leagues=report)
(root/'src'/'bundledFootball.ts').write_text(
 'const data: unknown = '+json.dumps(out,ensure_ascii=False)+'; export default data;\n'
 'export const footballCoverage = '+json.dumps({k:v for k,v in coverage.items() if k!='leagues'},ensure_ascii=False)+';\n',
 encoding='utf-8')
(root/'public'/'football-coverage.json').write_text(json.dumps(coverage,ensure_ascii=False,indent=2),encoding='utf-8')
print(json.dumps({k:v for k,v in coverage.items() if k!='leagues'},ensure_ascii=True))
