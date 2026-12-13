import json, unicodedata, re, pyarrow.parquet as pq, sys
import os,glob
ROOT=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OFB=sys.argv[1] if len(sys.argv)>1 else '/tmp/ofb'
m=json.load(open(os.path.join(OFB,'manifest.json')))
T=lambda k:pq.read_table(os.path.join(OFB,m['tables'][k]['path'])).to_pandas()
rating=T('player_rating'); birth=T('birth'); value=T('player_value')
print(value.columns.tolist(), file=sys.stderr)
def norm(s): s=unicodedata.normalize('NFKD',s.replace('ı','i').replace('İ','I')).encode('ascii','ignore').decode().lower(); return re.sub(r'[^a-z ]','',s).strip()
by=dict()
for r in rating.itertuples():
    by.setdefault(norm(r.player),[]).append(r)
births={r.player_qid:str(r.birth_date) for r in birth.itertuples() if r.precision==11}
vals={}
vcol='value_eur' if 'value_eur' in value.columns else [c for c in value.columns if 'eur' in c or 'value' in c][-1]
for r in value.itertuples():
    q=r.player_qid; s=getattr(r,'season','') ; v=getattr(r,vcol)
    if v==v and (q not in vals or s>vals[q][0]): vals[q]=(s,v)
clubs={};order=[]
cur=None
for path in sorted(glob.glob(os.path.join(ROOT,'data','research','*-squads-*.txt'))):
  for line in open(path,encoding='utf-8'):
    line=line.strip()
    if not line or line.startswith('#'): continue
    if line.startswith('@'):
        parts=line[1:].split('|'); cur=parts[0]; clubs[cur]={'asOf':parts[1],'source':parts[2] if len(parts)>2 else 'Wikipedia','players':[]}; continue
    num,pos,nat,name=line.split('|'); clubs[cur]['players'].append([None if num=='-' else int(num),pos,nat,name])
# dedupe: newest list wins
seen={}
for club,d in sorted(clubs.items(),key=lambda kv:kv[1]['asOf'],reverse=True):
    keep=[]
    for p in d['players']:
        k=norm(p[3])
        if k in seen: continue
        seen[k]=club; keep.append(p)
    d['players']=keep
matched=0;out={}
for club,d in clubs.items():
    rows=[]
    for num,pos,nat,name in d['players']:
        cand=by.get(norm(name),[])
        r=cand[0] if len(cand)==1 else None
        rate=int(r.rating) if r is not None else None
        b=births.get(r.player_qid,'') if r is not None else ''
        v=int(vals[r.player_qid][1]) if r is not None and r.player_qid in vals else None
        if r is not None: matched+=1
        rows.append([num,{'GK':'KL','DF':'DF','MF':'OS','FW':'FV'}[pos],nat,name,b,rate,v])
    out[club]={'asOf':d['asOf'],'source':d['source'],'players':rows}
total=sum(len(d['players']) for d in out.values())
print('players',total,'matched',matched,file=sys.stderr)
ts='/** TFF 1. ve 2. Lig 2026/27 gerçek kadroları (scripts/build_real_squads.py ile üretilir): Wikipedia kulüp sayfaları / TFF A takım listeleri; yetenek/doğum/değer OpenFootballBase oyuncu kartlarından (eşleşenler). */\n'
ts+='export type RealRow=[number|null,string,string,string,string,number|null,number|null];\n'
ts+='export const realSquads:Record<string,{asOf:string;source:string;players:RealRow[]}>='+json.dumps(out,ensure_ascii=False)+';\n'
open(os.path.join(ROOT,'src','turkishRealSquads.ts'),'w',encoding='utf-8').write(ts)
