import json, hashlib, datetime
from pathlib import Path
from collections import defaultdict
import pyarrow.parquet as pq
root=Path(__file__).resolve().parents[1]; data=root/'football-data'
meta=json.loads((data/'source.json').read_text())
rating_meta=json.loads((data/'ratings-source.json').read_text())
def rows(k):
 p=data/(k+'.parquet')
 expected=(meta['files'] if k in meta['files'] else rating_meta['files'])[k]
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
def season_start(value):
 text=s(value)
 return int(text[:4]) if len(text)>=4 and text[:4].isdigit() else 0

def metrics():
 return dict(apps=None,goals=None,assists=None)

def total(target,r):
 for field in target:
  v=r.get(field)
  if isinstance(v,int) and not isinstance(v,bool) and v>=0:
   target[field]=(target[field] or 0)+v

wanted={s(p['player_qid']) for squad in squads.values() for p in squad.values()}-{''}
season_lines=defaultdict(metrics); histories=defaultdict(metrics); recent=defaultdict(metrics)
seen=set()
for r in rows('stat_club'):
 qid=s(r['player_qid']); year=season_start(r['season'])
 if qid not in wanted or r['competition_group']!='League' or not 1950<=year<=2026: continue
 # Exclude season totals and alternative rows for the same club.
 club=s(r.get('club_qid') or r.get('club_link') or r.get('club'))
 if not club or club.lower() in ('total','career total','total career','aggregate'): continue
 fields=(qid,year,club,r['apps'],r['goals'],r['assists'])
 if fields in seen: continue
 seen.add(fields)
 total(histories[qid],r)
 if year==2026: total(season_lines[qid],r)
 elif year>=2023: total(recent[qid],r)

lineups=defaultdict(dict); prior_lineups=defaultdict(dict); goals=defaultdict(int)
match_index={r['match_id']:(r['competition'],season_start(r['season'])) for r in rows('match')
             if 2024<=season_start(r['season'])<=2026 and r['ft_home'] is not None and r['ft_away'] is not None}
for r in rows('match_lineup'):
 qid=s(r['player_qid']); match_id=r['match_id']
 if qid not in wanted or match_id not in match_index or r['role'] not in ('start','sub'): continue
 minute=s(r['minute']).split('+')[0]
 minutes=max(0,min(90,int(minute))) if minute.isdigit() else None
 if r['role']=='sub': minutes=90-minutes if minutes is not None else None
 competition,year=match_index[match_id]
 record=(r['role'],minutes,r.get('captain') is True)
 if year==2026: lineups[qid,competition][match_id]=record
 else: prior_lineups[qid][match_id]=record
for r in rows('match_goal'):
 qid=s(r['player_qid']); match_id=r['match_id']
 if qid in wanted and match_id in match_index and match_index[match_id][1]==2026 and r['kind'] in ('goal','penalty'):
  goals[qid,match_index[match_id][0]]+=1
for r in rows('top_scorer'):
 qid=s(r['player_qid'])
 if qid in wanted and season_start(r['season'])==2026 and isinstance(r['goals'],int):
  scorer_key=(qid,r['competition']); goals[scorer_key]=max(goals[scorer_key],r['goals'])
sources=defaultdict(list)
for r in rows('stat_source'):
 qid=s(r['player_qid']); lang=s(r['source_lang']); revision=r['source_revid']
 if qid in wanted and lang.isalpha() and isinstance(revision,int) and revision>0 and (r.get('club_rows') or 0)>0:
  sources[qid].append(f'https://{lang}.wikipedia.org/w/index.php?oldid={revision}')
anchors={r['player_qid']:r for r in rows('player_rating') if r['player_qid'] in wanted}
values={}
for r in rows('player_value'):
 qid=r['player_qid']; year=season_start(r['season'])
 if qid in wanted and 2023<=year<=2026 and isinstance(r['value_eur'],(float,int)) and r['value_eur']>0:
  if year>=values.get(qid,(0,0))[0]: values[qid]=(year,round(r['value_eur']))

def player_evidence(qid,competition):
 if not qid: return {}
 fixture_data=list(lineups.get((qid,competition),{}).values())
 prior=list(prior_lineups.get(qid,{}).values())
 current=season_lines.get(qid,metrics())
 appearance_count=len(fixture_data)
 observed_goals=goals.get((qid,competition))
 result={'currentApps':max(appearance_count,current['apps'] or 0) if appearance_count else current['apps'],
         'currentGoals':max(observed_goals,current['goals'] or 0) if observed_goals is not None else current['goals'],
         'currentAssists':current['assists'],
         'coveredAppearances':appearance_count or None,
         'coveredStarts':sum(record[0]=='start' for record in fixture_data) if fixture_data else None,
         'coveredMinutes':sum(record[1] for record in fixture_data if record[1] is not None) if any(record[1] is not None for record in fixture_data) else None,
         'coveredCaptaincies':sum(record[2] for record in fixture_data) if fixture_data else None,
         'priorLineupApps':len(prior) or None,
         'priorLineupMinutes':sum(record[1] for record in prior if record[1] is not None) if any(record[1] is not None for record in prior) else None,
         'priorCaptaincies':sum(record[2] for record in prior) if prior else None,
         'careerApps':histories.get(qid,{}).get('apps'),
         'recentApps':recent.get(qid,{}).get('apps'),'recentGoals':recent.get(qid,{}).get('goals'),
         'recentAssists':recent.get(qid,{}).get('assists'),'seniorCaps':anchors.get(qid,{}).get('caps'),
         'careerRating':anchors.get(qid,{}).get('rating'),'marketEstimate':values.get(qid,(None,None))[1],
         'marketSeason':values.get(qid,(None,None))[0],'sources':sorted(set(sources.get(qid,[])))[:5] or None}
 return {field:value for field,value in result.items() if value is not None}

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
  x=clubs.get(name,{}); cid=key(code,name); out['clubs'].append(dict(id=cid,leagueId=code,name=s(x.get('name_local')) or s(x.get('name_en')) or name,city=s(x.get('city')),stadium=s(x.get('stadium')),source='OpenFootballBase / Wikidata',**({'colors':[c.strip() for c in s(x.get('colors_hex')).split('|') if c.strip()][:2]} if s(x.get('colors_hex')) else {}),**({'stadiumCapacity':x['stadium_capacity']} if (x.get('stadium_capacity') or 0)>0 else {})))
  for pid,p in squads[code,name].items():
   qid=s(p['player_qid'])
   if qid: identity_clubs[qid].add(cid)
   b=births.get(p['player_qid'],'')
   try: datetime.date.fromisoformat(b)
   except ValueError: b=''
   out['players'].append(dict(id=key(cid,pid),clubId=cid,name=s(p['player']),birthDate=b,nationality=s(p['nationality']),position={'GK':'KL','DF':'DF','MF':'OS','FW':'FV'}.get(p['position'],'?'),sourceIdentity=qid,**({'shirtNumber':p['shirt_number']} if isinstance(p.get('shirt_number'),int) and 0<=p['shirt_number']<=99 else {}),performance=player_evidence(qid,code),source=f"OpenFootballBase / https://{s(p['source_lang']) or 'en'}.wikipedia.org/w/index.php?oldid={p['source_revid']}"))
if not out['leagues']:
 raise ValueError('No playable leagues')
counts={key:len(out[key]) for key in ['countries','leagues','clubs','players']}
duplicate_players=sum(len(club_ids)>1 for club_ids in identity_clubs.values())
def coverage_count(*fields):
 return sum(any(k in player['performance'] for k in fields) for player in out['players'])
ratings_coverage=dict(snapshot=rating_meta['generated_at'],release=rating_meta['tag'],
 current=coverage_count('currentApps','currentGoals','currentAssists'),
 career=coverage_count('careerApps','seniorCaps','priorLineupApps'),
 currentLineups=coverage_count('coveredAppearances'),
 priorLineups=coverage_count('priorLineupApps'),
 market=coverage_count('marketEstimate'),
 noCurrentOrCareer=sum(not any(k in player['performance'] for k in ('currentApps','currentGoals','currentAssists','careerApps','seniorCaps','priorLineupApps'))
                       for player in out['players']))
coverage=dict(snapshot=meta['generated_at'],counts=counts,duplicateSourceIdentities=duplicate_players,ratings=ratings_coverage,shirtNumbers=sum('shirtNumber' in p for p in out['players']),
              leaguesWithoutGoalkeeper=sum(bool(item['noGoalkeeper']) for item in report),
              turkey=[{k:item[k] for k in ('league','name','clubs','playable')} for item in report if item['country']=='TUR'],
              leagues=report)
payload=json.dumps(out,ensure_ascii=False,separators=(',',':'),allow_nan=False)
(root/'src'/'bundledFootball.ts').write_text(
 'const data: unknown = JSON.parse('+json.dumps(payload,ensure_ascii=False)+'); export default data;\n'
 'export const footballCoverage = '+json.dumps({k:v for k,v in coverage.items() if k!='leagues'},ensure_ascii=False)+';\n',
 encoding='utf-8')
(root/'public'/'football-coverage.json').write_text(json.dumps(coverage,ensure_ascii=False,indent=2),encoding='utf-8')
print(json.dumps({k:v for k,v in coverage.items() if k!='leagues'},ensure_ascii=True))
