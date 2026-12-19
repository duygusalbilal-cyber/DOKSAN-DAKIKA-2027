import {formationPoints,moveFrame} from "./pitchEngine";
import type {PitchFrame} from "./pitchEngine";
import {tactics} from "./matchTactics";
import {attributesFor} from './playerRatings';
import type {Attribute,Attributes} from './playerRatings';
import {matchVenue} from './stadium';
import type {Career, Match} from './engine';
import {management,formations,formationRows,bestEleven,slotFit} from './management';
import {slotRole,dutyEffect,roleSuitability} from './roles';
import {emptyAnalysis,recordMinute} from './matchStats';
import {familiarityKey} from './training';
import type {Analysis} from './matchStats';
import {aerialEdge,chooseTaker,cornerPlan,defenceFactor,freeKickPlan} from './setPieces';
import {slotPosition} from './positions';
import {aiBaseTactic,aiBench,aiFormation,coachCharacter,opponentStep} from './opponentAI';
import type {CoachState} from './assistant';
import {assignReferee,finishingBaseline,finisherSkill,foulRate,judgeFoul,keeperSkill,resolveShot,shotSpot} from './matchModel';
import type {Referee,ShotKind,ShotRecord} from './matchModel';
export type {Referee,ShotRecord} from './matchModel';
export type Side=0|1;
export interface PlayerMatch { goals:number; assists:number; yellow:number; red:boolean; injured:boolean; fouls?:number; shots?:number; onTarget?:number; xg?:number; keyPasses?:number; saves?:number }
export interface Snapshot {minute:number;possession:[number,number];xg:[number,number];shots:[number,number];cond?:[number,number]}
export interface MatchEvent { minute:number; side:Side; player:number; assist?:number; kind:"goal"|"penalty"|"yellow"|"red"|"injury"|"offside"|"save"|"corner"|"freeKick"|"header"|"var" }
export type MatchSummary=Pick<Live,"players"|"minutes"|"timeline"|"fouls"|"xg"|"passes"|"shots"|"target"|"possession"|"shootout"|"blocked"|"corners"|"offsides"|"woodwork"|"bigChances"|"penaltiesAwarded"|"shotLog"|"referee"|"condition"|"analysis"|"snapshots"|"varReviews"|"disallowed">;

export interface Live {minute:number; lastFoul?:number; analysis?:Analysis; varReviews?:number; disallowed?:[number,number]; prevSide?:Side; snapshots?:Snapshot[]; ai?:[import('./assistant').CoachState|undefined,import('./assistant').CoachState|undefined]; finishBase?:number; dayForm?:[number,number]; referee?:Referee; setPiece?:{side:Side;kind:"corner"|"freeKick";direct?:boolean}; condition?:Record<number,number>; shotLog?:ShotRecord[]; blocked?:[number,number]; corners?:[number,number]; offsides?:[number,number]; woodwork?:[number,number]; bigChances?:[number,number]; penaltiesAwarded?:[number,number]; momentum?:number[]; halfEnd?:number; firstHalfStoppages?:number; extraTime?:boolean; seed?:number; shootout?:[number,number]; highlights?:{minute:number;frame:PitchFrame}[]; aiChanges?:[Record<number,number>,Record<number,number>]; endMinute?:number; stoppages?:number; pitch?:PitchFrame; opponentPlan?:string; minutes:Record<number,number>; timeline:MatchEvent[]; players:Record<number,PlayerMatch>; fouls:[number,number]; score:[number,number]; shots:[number,number]; target:[number,number]; possession:[number,number]; xg:[number,number]; passes:[number,number]; ball:[number,number]; side:Side; events:string[]}
export function matchOver(live:Live){return live.minute>=(live.endMinute??90);}
export function startLive(seed?:number):Live{return {minute:0,seed,endMinute:90,stoppages:0,minutes:{},timeline:[],players:{},fouls:[0,0],score:[0,0],shots:[0,0],target:[0,0],possession:[0,0],xg:[0,0],passes:[0,0],ball:[50,50],side:0,events:[]}}
export function displayMinute(live:Live){
 const added=(live.halfEnd??45)-45;
 if(live.minute>45&&live.minute<=(live.halfEnd??45))return `45+${live.minute-45}`;
 const minute=live.minute-added;
 return minute>90&&!live.extraTime?`90+${minute-90}`:Math.max(0,minute).toString();
}
export function penalties(probabilities:[number,number],random:()=>number):[number,number]{
 const score:[number,number]=[0,0];
 for(let round=0;round<20;round++){
   for(const side of [0,1] as const)if(random()<probabilities[side])score[side]++;
   if(round>=4&&score[0]!==score[1])return score;
 }
 score[random()<probabilities[0]/(probabilities[0]+probabilities[1])?0:1]++;
 return score;
}

const cardCache=new WeakMap<Career["players"][number],Attributes>();
function card(player:Career["players"][number]){
 let value=cardCache.get(player);
 if(!value){value=attributesFor(player);cardCache.set(player,value);}
 return value;
}

function average(attributes:Attributes,keys:Attribute[]){
 return keys.reduce((sum,key)=>sum+attributes[key],0)/keys.length;
}
const byRoster=new WeakMap<Career["players"],{clubs:Map<number,Career["players"]>;names:Map<number,string>;venues:Map<number,ReturnType<typeof matchVenue>>;elevens:Map<number,number[]>;strength:(id:number)=>number}>();
function roster(c:Career){
 let index=byRoster.get(c.players);
 if(!index){
   const clubs=new Map<number,Career["players"]>(), names=new Map<number,string>();
   for(const player of c.players){
     const list=clubs.get(player.clubId)??[];
     list.push(player);clubs.set(player.clubId,list);
     names.set(player.id,player.name);
   }
   clubs.forEach(list=>list.sort((a,b)=>b.ability-a.ability));
   const strengths=new Map<number,number>();
   // Kadro gücü: en iyi kaleci + en iyi 10 saha oyuncusunun ortalaması (squadStrength ile aynı tanım).
   const strength=(id:number)=>{
     let value=strengths.get(id);
     if(value===undefined){
       const squad=[...(clubs.get(id)??[])].sort((a,b)=>b.ability-a.ability);
       const top=[...squad.filter(p=>p.position==="KL").slice(0,1),...squad.filter(p=>p.position!=="KL").slice(0,10)];
       value=top.length?top.reduce((sum,p)=>sum+p.ability,0)/top.length:(c.clubs.find(x=>x.id===id)?.strength??50);
       strengths.set(id,value);
     }
     return value;
   };
   index={clubs,names,venues:new Map(),elevens:new Map(),strength};
   byRoster.set(c.players,index);
 }
 return index;
}
export function tick(s:Live,c:Career,m:Match,tempo:number,press:number,rng=Math.random):Live{
 if(matchOver(s))return s;
 const n:Live={...s,minute:s.minute+1,minutes:{...s.minutes},players:{...s.players},timeline:[...s.timeline],events:[...s.events],
   score:[...s.score],shots:[...s.shots],target:[...s.target],possession:[...s.possession],xg:[...s.xg],passes:[...s.passes],fouls:[...s.fouls]};
 if(s.seed!==undefined)rng=()=>{
   n.seed=(Math.imul(n.seed!,1664525)+1013904223)>>>0;
   return n.seed/4294967296;
 };
 const mg=management(c);
 const ids=[m.home,m.away];
 const own=m.home===c.clubId?0:m.away===c.clubId?1:-1;
 const playerStats=(id:number)=>n.players[id]=n.players[id]?{...n.players[id]}:{goals:0,assists:0,yellow:0,red:false,injured:false};
 const index=roster(c);
 // Rakip teknik direktör: karakter, kadro kalitesi ve gözlenen maç verisine göre karar verir.
 const aiStates:[CoachState|undefined,CoachState|undefined]=[s.ai?.[0],s.ai?.[1]];
 ids.forEach((id,side)=>{
   if(side===own)return;
   const players=index.clubs.get(id)??[];
   const club=c.clubs.find(x=>x.id===id);
   const strength=index.strength(id)/Math.max(1,index.strength(ids[1-side]));
   const character=coachCharacter(club??{id});
   let state=aiStates[side];
   if(!state){
     const formation=aiFormation(character,Math.max(.97,Math.min(1.03,strength)));
     const key=id*100+Object.keys(formations).indexOf(formation);
     let eleven=index.elevens.get(key);
     if(!eleven){eleven=bestEleven(players.filter(p=>!p.retired),formation);index.elevens.set(key,eleven);}
     const base=aiBaseTactic(club??{},character,strength);
     const lineup=[...eleven];
     // Eski (Aşama 1) kurtarma kayıtlarındaki rakip değişiklikleri korunur.
     Object.entries(s.aiChanges?.[side as Side]??{}).forEach(([slot,pid])=>{lineup[+slot]=pid;});
     state={lineup,formation,used:Object.keys(s.aiChanges?.[side as Side]??{}).map(slot=>eleven![+slot]),windowsUsed:0,tactic:{...base},base,
       bench:aiBench(players,eleven),profile:"baslangic"};
   }
   if(s.minute>=1&&!matchOver(s)){
     const step=opponentStep({career:c,live:s,side:side as Side,state,players,strength,character,club:club??{name:""}});
     state=step.state;
     if(own>=0){
       for(const message of step.messages){n.events.unshift(`${n.minute}′ ${message}`);n.stoppages=(n.stoppages??0)+4;}
       if(step.tacticLabel){n.opponentPlan=step.tacticLabel;n.events.unshift(`${n.minute}′ Rakip taktiğini değiştirdi: ${step.tacticLabel}.`);}
     }else n.stoppages=(n.stoppages??0)+4*step.messages.length;
   }
   aiStates[side]=state;
 });
 n.ai=aiStates;
 const strategy=ids.map((_,side)=>{
   const passing=side===own?mg.passing:aiStates[side]!.tactic.passing;
   const plan=side===own?tactics(mg,tempo,press):(()=>{const t=aiStates[side]!.tactic;return tactics({plan:t.plan,line:t.line,width:t.width,timeWasting:t.timeWasting},t.tempo,t.press);})();
   // Oyun planı varsayılanını kullanıcı geçiş ayarı ezer.
   if(passing==="Kısa")plan.direct=Math.max(.02,plan.direct-.13);
   if(passing==="Direkt")plan.direct=Math.min(.88,plan.direct+.19);
   return plan;
 }) as [ReturnType<typeof tactics>,ReturnType<typeof tactics>];
 const attitudes=ids.map((_,side)=>side===own?mg.attitude:aiStates[side]!.tactic.attitude);
 const formation=ids.map((_,side)=>side===own?mg.formation:aiStates[side]!.formation);
 const entries=ids.map((id,side)=>{
   const players=index.clubs.get(id)??[];
   const lineup=(side===own?mg.lineup:aiStates[side]!.lineup).map(pid=>players.find(p=>p.id===pid));
   return lineup.flatMap((p,slot)=>p&&!n.players[p.id]?.red&&!n.players[p.id]?.injured?[{player:p,slot}]:[]);
 }) as [{player:Career["players"][number];slot:number}[],{player:Career["players"][number];slot:number}[]];
 const squads=entries.map(team=>team.map(({player})=>player));
 for(const p of squads.flat())n.minutes[p.id]=(n.minutes[p.id]??0)+1;
 // Maç içi kondisyon: tempo, pres, dayanıklılık ve yaşa bağlı; kaleciler çok daha az yorulur.
 const condition:Record<number,number>={...(s.condition??{})};
 squads.forEach((list,team)=>{
   for(const p of list){
     const start=condition[p.id]??(team===own?(mg.fitness[p.id]??100):96);
     const a=card(p), keeper=p.position==="KL";
     const drain=keeper?.05:(.27+(strategy[team].tempo-50)/650+(strategy[team].press-50)/480)*(1.32-a.stamina/185)*(p.age>31?1.1:1);
     condition[p.id]=Math.max(25,+(start-drain).toFixed(2));
   }
 });
 n.condition=condition;
 // Roller ve görevler: ünite katkısı, şut/fırsat payı, pres ve saha konumu.
 const shotWeight=new Map<number,number>();
 const creation=[0,0], pressAdd=[0,0];
 const units=squads.map((list,side)=>{
   const keeper=list.find(p=>p.position==="KL");
   let control=0,attack=0,defense=0;
   const rows=formationRows(formation[side]);
   for(const {player:p,slot} of entries[side]){
     const position=slotPosition(formation[side],slot,rows);
     const role=slotRole(side===own?mg.roles?.[slot]:undefined,position);
     const instruction=strategy[side].duties[slot]??(side===own?undefined:"Destek");
     const duty=dutyEffect(instruction);
     const attributes=card(p);
     // Bireysel programla öğrenilen rolde uygunluk artar.
     const suit=Math.min(1.15,roleSuitability(attributes,role)+(p.trainedRoles?.includes(role.id)?.06:0));
     const eff=role.effect;
     strategy[side].offsets[slot]={in:[eff.inPossession[0]+duty.forward,eff.inPossession[1]],out:[eff.outPossession[0]+duty.forward/2,eff.outPossession[1]]};
     if(p===keeper)continue;
     shotWeight.set(p.id,eff.shots*duty.shots*(.85+.15*suit));
     creation[side]+=eff.creation*suit/10;
     pressAdd[side]+=eff.press*suit/10;
     // Yanlış mevkide oynayan oyuncunun katkısı mevki uyumuna göre azalır (her iki takım için).
     const fit=slotFit(p,formation[side],slot);
     const sharp=side===own?(mg.sharpness?.[p.id]??85):85;
     const fatigue=Math.max(.62,(.6+.4*(condition[p.id]??100)/100+(side===own?((mg.playerMorale?.[p.id]??70)-70)/500:0))*(.95+.05*sharp/100));
     const weight=fit*fatigue;
     control+=(average(attributes,["passing","longPassing","vision","control","technique","decisions","teamwork"])+eff.control*suit)*weight;
     attack+=(average(attributes,["pace","acceleration","agility","dribbling","shooting","creativity","finishing"])+(eff.attack+duty.attack)*suit)*weight;
     defense+=(average(attributes,["defending","marking","tackling","strength","heading","positioning"])+(eff.defense+duty.defense)*suit+(strategy[side].man?1.5:0))*weight;
   }
   strategy[side].press=Math.max(0,Math.min(100,strategy[side].press+pressAdd[side]));
   // Takım uyumu ve taktik alışkanlık (kullanıcı takımı; rakipler orta seviyede kabul edilir).
   if(side===own){
     const fam=mg.familiarity?.key===familiarityKey(mg.formation,mg.plan)?mg.familiarity.value:40;
     const bonus=Math.max(-2,Math.min(2,((mg.cohesion??60)-60)/20+(fam-55)/25));
     control+=bonus*10;defense+=bonus*5;
   }
   return {control:control/10,attack:attack/10,defense:defense/10,
     saves:keeper?average(card(keeper),["goalkeeping","reflexes","positioning","composure"]):22};
 });
 const ownEdge=own===0?1:own===1?-1:0;
 const captain=own>=0?squads[own].find(p=>p.id===mg.captain):undefined;
 const leadership=captain?(card(captain).leadership-40)/10:0;
 let venue=index.venues.get(m.home);
 if(!venue){venue=matchVenue(c,m,own===0?mg.fans:undefined);index.venues.set(m.home,venue);}
 const edge=Math.max(.2,Math.min(.8,.5+venue.homeEdge+(units[0].control-units[1].control+ownEdge*(leadership+(mg.morale-70)/7))/200+ownEdge*(press-50)/500));
 // Top kazanınca "Topu tut" topu daha uzun tutar; top kaybında "Karşı pres" topu hemen geri kazanmaya çalışır.
 const holder=s.side, keep=strategy[holder]?.onWin==="Topu tut"?.12:.08;
 let retention=s.pitch?.carrier!==undefined?(holder===0?keep:-keep):0;
 const justLost=s.prevSide!==undefined&&s.prevSide!==s.side?s.prevSide:undefined;
 if(justLost!==undefined&&strategy[justLost].onLose==="Karşı pres")retention+=justLost===0?.07:-.07;
 n.prevSide=s.side;
 const restart=s.setPiece?s.setPiece.side:s.pitch?.action==="Ofsayt"||s.pitch?.action==="Gol"?s.pitch.side:undefined;
 const side:Side=restart??(rng()<Math.max(.12,Math.min(.88,edge+retention+(strategy[0].press-strategy[1].press)/420))?0:1);
 const other:Side=side===0?1:0;
 const shape=[formationPoints(formationRows(formation[0]),0),formationPoints(formationRows(formation[1]),1)] as const;
 n.pitch=moveFrame(s.pitch,entries,[...shape],strategy,side,rng);
 n.ball=n.pitch.ball;n.side=side;n.possession[side]++;
 const action=n.pitch.action;
 // Bir hücum evresindeki pas sayısı tempoya bağlı (≈ maç başı takım başına 350–550 pas).
 const passCount=3+Math.round(strategy[side].tempo/8);
 if(n.pitch.target!==undefined&&action!=="Ofsayt")n.passes[side]+=passCount;
 {
   // Ayrıntılı istatistik: önceki dakika şut/faul/gol/duran topla durduysa top kaybı sayılmaz.
   const stopped=!!s.setPiece||s.pitch?.action==="Gol"||s.pitch?.action==="Ofsayt"||s.pitch?.action==="Şut"||s.pitch?.action==="Kafa vuruşu"||s.pitch?.action==="Kurtarış"||s.lastFoul===s.minute;
   const passer=squads[side].find(p=>p.id===n.pitch?.actor);
   const passSkill=passer?(card(passer).passing+card(passer).vision)/2:60;
   n.analysis=recordMinute(s.analysis??emptyAnalysis(),s.pitch,n.pitch,side,stopped,passCount,passSkill,strategy[other].press);
 }
 if(action&&n.pitch.actor!==undefined&&n.pitch.target!==undefined&&n.minute%3===0)
   n.events.unshift(`${n.minute}′ ${action} · ${index.names.get(n.pitch.actor)??""} → ${index.names.get(n.pitch.target)??""}`);
 function event(kind:MatchEvent["kind"],team:Side,id:number,assist?:number){
   n.timeline.push({minute:n.minute,side:team,player:id,assist,kind});
   const label={goal:"Gol",penalty:"Penaltı golü",yellow:"Sarı kart",red:"Kırmızı kart",injury:"Sakatlık",offside:"Ofsayt",save:"Kaleci kurtardı",corner:"Korner",freeKick:"Frikik",header:"Kafa vuruşu",var:"VAR"}[kind];
   n.events.unshift(`${n.minute}′ ${label} · ${index.names.get(id)??""}`);
 }
 const defend=squads[other];
 const referee=n.referee??=assignReferee(m.home,m.away,c.season);
 // VAR: kullanıcının ayarı (varsayılan açık); diğer maçlarda açık.
 const varOn=own>=0?mg.var!==false:true;
 const varReview=(team:Side,id:number,text:string)=>{
   n.timeline.push({minute:n.minute,side:team,player:id,kind:"var"});
   n.events.unshift(`${n.minute}′ VAR · ${text}`);n.stoppages=(n.stoppages??0)+6;
   n.varReviews=(n.varReviews??0)+1;
 };
 // Günlük form: aynı kadro her maç aynı performansı göstermez; sürpriz sonuçların doğal kaynağı.
 const dayForm=n.dayForm??=[.86+rng()*.28,.86+rng()*.28];
 const finishBase=n.finishBase??=+finishingBaseline(squads.map(list=>list.map(p=>({position:p.position,attributes:card(p)})))).toFixed(2);
 const progress=(side===0?n.ball[0]:100-n.ball[0])/100;
 const pending=s.setPiece&&s.setPiece.side===side?s.setPiece:undefined;
 n.setPiece=undefined;
 const tally=(key:"blocked"|"corners"|"offsides"|"woodwork"|"bigChances"|"penaltiesAwarded",team:Side)=>{
   const pair:[number,number]=[...(n[key]??[0,0])] as [number,number];pair[team]++;n[key]=pair;
 };
 const pickWeighted=<T,>(list:T[],weight:(item:T)=>number)=>{
   const weights=list.map(weight), total=weights.reduce((a,b)=>a+b,0);
   let roll=rng()*total;
   for(let i=0;i<list.length;i++){roll-=weights[i];if(roll<=0)return list[i];}
   return list[list.length-1];
 };
 // Faul: oran pres yoğunluğu ve hakemin toleransına bağlıdır; konum, şiddet ve gerginlik kartı belirler.
 const foul=!pending&&defend.length>0&&action!=="Ofsayt"&&rng()<foulRate(strategy[other].press,referee,n.minute);
 let penalty=false;
 if(foul){
   n.fouls[other]++; n.stoppages=(n.stoppages??0)+1; n.lastFoul=n.minute;
   const offender=pickWeighted(defend,p=>{
     const a=card(p), booked=(n.players[p.id]?.yellow??0)>0;
     return (p.position==="KL"?.04:p.position==="DF"?1.25:p.position==="OS"?1.1:.7)*(1.3-a.tackling/150)*(booked?.5:1);
   });
   const oa=card(offender);
   {const line=playerStats(offender.id);line.fouls=(line.fouls??0)+1;}
   const verdict=judgeFoul({progress,action,defending:(oa.tackling+oa.marking+oa.decisions)/3,press:strategy[other].press,
     minute:n.minute,scoreGap:n.score[0]-n.score[1],booked:(n.players[offender.id]?.yellow??0)>0,referee},rng);
   penalty=verdict.inBox;
   const offenderName=index.names.get(offender.id)??"";
   // VAR penaltı incelemesi: hafif temaslı penaltı iptal edilebilir; ceza sahası çizgisindeki kaçan penaltı verilebilir.
   if(penalty&&varOn&&verdict.severity<.35&&rng()<.4){
     penalty=false;varReview(side,offender.id,`İnceleme sonrası penaltı kararı iptal edildi; temas yetersiz bulundu.`);
   }else if(!penalty&&varOn&&progress>.8&&(action==="Top sürme"||action==="Orta")&&rng()<.025){
     penalty=true;varReview(side,offender.id,`Hakem monitöre gitti: ${offenderName} ceza sahası içinde faul yaptı, penaltı!`);
   }
   if(penalty){tally("penaltiesAwarded",side);n.stoppages=(n.stoppages??0)+6;n.events.unshift(`${n.minute}′ Penaltı! ${index.names.get(offender.id)??""} ceza sahasında faul yaptı.`);}
   if(verdict.card!=="none"){
     const data=playerStats(offender.id);
     n.stoppages=(n.stoppages??0)+4;
     // VAR doğrudan kırmızı kartı inceler: net gol fırsatı yoksa ve şiddet sınırdaysa sarıya düşürülebilir.
     if(verdict.card==="red"&&varOn&&!verdict.lastMan&&verdict.severity<1.35&&rng()<.35){
       verdict.card="yellow";varReview(other,offender.id,`Doğrudan kırmızı kart incelendi; ${offenderName} için karar sarı karta çevrildi.`);
     }
     // Yanlış oyuncuya kart: VAR açıkken düzeltilir, kapalıyken kart yanlış oyuncuda kalır.
     let carded=offender;
     if(verdict.card==="yellow"&&rng()<.012){
       const mistaken=defend.find(p=>p!==offender&&p.position===offender.position&&!(n.players[p.id]?.yellow));
       if(mistaken){
         if(varOn)varReview(other,offender.id,`Hakem kartı yanlış oyuncuya (${index.names.get(mistaken.id)??""}) gösterdi; VAR düzeltti, kart ${offenderName} için.`);
         else carded=mistaken;
       }
     }
     if(verdict.card==="yellow"&&carded!==offender){
       const wrong=playerStats(carded.id);wrong.yellow++;event("yellow",other,carded.id);
       if(wrong.yellow>=2){wrong.red=true;event("red",other,carded.id);}
     }else if(verdict.card==="yellow"){
       data.yellow++;event("yellow",other,offender.id);
       if(data.yellow>=2){data.red=true;event("red",other,offender.id);n.events.unshift(`${n.minute}′ İkinci sarı kart: ${index.names.get(offender.id)??""} oyun dışı.`);}
     }else{data.red=true;event("red",other,offender.id);n.events.unshift(`${n.minute}′ Doğrudan kırmızı kart${verdict.lastMan?" (net gol fırsatı engellendi)":""}.`);}
   }
   const victim=squads[side].find(p=>p.id===n.pitch?.carrier)??squads[side][Math.floor(rng()*squads[side].length)];
   if(victim&&n.minute>3&&rng()<.0035+verdict.severity*.011){playerStats(victim.id).injured=true;event("injury",side,victim.id);n.stoppages=(n.stoppages??0)+12;}
   if(!penalty&&progress>.66)n.setPiece={side,kind:"freeKick",direct:progress>.74&&rng()<.5};
 }
 // Temassız sakatlık: düşük kondisyon riski artırır.
 for(const team of [0,1] as const){
   const list=squads[team];
   if(!list.length||n.minute<5)continue;
   const tired=list.reduce((sum,p)=>sum+(100-(n.condition?.[p.id]??100)),0)/list.length;
   if(rng()<.0011*(1+tired/30)){
     const victim=pickWeighted(list,p=>1+(100-(n.condition?.[p.id]??100))/15);
     if(!n.players[victim.id]?.injured){playerStats(victim.id).injured=true;event("injury",team,victim.id);n.stoppages=(n.stoppages??0)+12;}
   }
 }
 const attackers=squads[side].filter(p=>p.position!=="KL");
 const attitude=attitudes[side]==="Hücum"?.035:attitudes[side]==="Savunma"?-.035:0;
 // Ofsayt: ara pası / uzun top / kontratakta savunma çizgisinin yüksekliğine bağlı.
 const offsideRisk=(action==="Ara pası"||action==="Uzun top"||action==="Kontratak")&&progress>.45?.15*(1+(strategy[other].line-50)/80):0;
 if((action==="Ofsayt"||rng()<offsideRisk)&&!pending&&!foul&&n.pitch.actor!==undefined){
   const flagged=n.pitch.target??n.pitch.actor;
   event("offside",side,flagged);tally("offsides",side);
   n.pitch={...n.pitch,action:"Ofsayt",side:other,carrier:undefined};
 }else{
   const openChance=Math.max(.06,Math.min(.5,(.175+progress*.15)*dayForm[side]+(side===0?venue.homeEdge*1.1:-venue.homeEdge*.35)+(units[side].attack-units[other].defense)/540+
     (strategy[side].tempo-50)/480+attitude-strategy[side].slow/900+(action==="Kontratak"?.07*(strategy[other].onLose==="Geri çekil"?.55:1)+Math.max(0,strategy[other].push-50)/600:0)+
     (strategy[side].push-50)/1000+(creation[side]-1)*.05+(side===own?Math.min(2,mg.matchPrep??0)*.004:0)));
   let kind:ShotKind|undefined;
   // Duran top organizasyonu (kullanıcı ayarı; rakip için karışık organizasyon ve karma savunma).
   const orders=side===own?mg.setPieces??{}:{};
   const defence=other===own?mg.setPieces?.defence:"Karma";
   let setQuality=1, headerRange:[number,number]|undefined, setTakerPick:typeof attackers[number]|undefined, setLabel="";
   if(penalty)kind="penalty";
   else if(pending?.kind==="corner"){
     const edgeAir=aerialEdge(attackers.map(card),defend.filter(p=>p.position!=="KL").map(card));
     const plan=cornerPlan(orders.corner,edgeAir,rng());
     const leftSide=rng()<.5;
     setTakerPick=chooseTaker(attackers,[leftSide?orders.cornerLeft:orders.cornerRight,side===own?mg.corner:undefined],p=>card(p).corners);
     // Duran top antrenmanı organizasyonun kalitesini artırır.
     const drilled=side===own?1+Math.min(3,mg.setPieceTraining??0)*.03:1;
     if(rng()<plan.shot*drilled){
       kind=rng()<plan.headerShare?"header":plan.label==="kısa korner"&&rng()<.5?"longShot":"open";
       setQuality=plan.xg*(kind==="header"?defenceFactor(defence,edgeAir):1);headerRange=plan.depth;
       setLabel=`${leftSide?"Sol":"Sağ"} korner ${plan.label}`;
     }
   }
   else if(pending?.kind==="freeKick"){
     const plan=freeKickPlan(orders.freeKick,!!pending.direct,rng());
     kind=plan.kind==="direct"?"freeKick":plan.kind==="cross"?"header":plan.kind==="layoff"?"longShot":undefined;
     setTakerPick=plan.kind==="direct"?chooseTaker(attackers,[orders.freeKickNear,side===own?mg.freeKick:undefined],p=>card(p).freeKicks):
       chooseTaker(attackers,[orders.freeKickFar,side===own?mg.corner:undefined],p=>card(p).corners*.6+card(p).passing*.4);
     if(kind)setLabel=`Frikik ${plan.label}`;
   }
   else if(!foul&&attackers.length&&rng()<openChance){
     kind=action==="Orta"?(rng()<.62?"header":"open"):
       (action==="Ara pası"||action==="Kontratak")&&rng()<.3?"oneOnOne":progress<.62&&rng()<.55?"longShot":"open";
   }
   if(!kind&&!foul&&!pending&&(action==="Orta"&&rng()<.45||rng()<.05+Math.max(0,progress-.5)*.34)){tally("corners",side);event("corner",side,n.pitch.actor??attackers[0]?.id??0);n.setPiece={side,kind:"corner"};}
   if(kind&&attackers.length){
     n.shots[side]++;
     const takerFor=(preferred:number|undefined,skill:(a:Attributes)=>number)=>
       attackers.find(p=>p.id===preferred)??attackers.slice().sort((a,b)=>skill(card(b))-skill(card(a)))[0];
     // Penaltı sırası: sahadaki ilk atanmış oyuncu; yoksa eski tekil atama; yoksa en iyi penaltıcı.
     const setTaker=kind==="penalty"?chooseTaker(attackers,[...(orders.penaltyOrder??[]),side===own?mg.penalty:undefined],p=>card(p).penalties*.75+card(p).composure*.25)!:
       setTakerPick??(pending?takerFor(undefined,a=>pending.kind==="corner"?a.corners:a.freeKicks):undefined);
     if(setLabel&&own>=0)n.events.unshift(`${n.minute}′ ${setLabel} · ${index.names.get(setTaker?.id??-1)??""}.`);
     const scorer=kind==="penalty"||kind==="freeKick"?setTaker!:
       kind==="header"?pickWeighted(attackers.filter(p=>p!==setTaker).length?attackers.filter(p=>p!==setTaker):attackers,p=>card(p).heading**2*(p.position==="FV"?1.5:p.position==="DF"?(pending?1.4:.4):1)):
       pickWeighted(attackers,p=>(p.id===n.pitch?.carrier?2.2:1)*(p.position==="FV"?4.2:p.position==="OS"?2.1:.55)*(.7+card(p).finishing/200)*(shotWeight.get(p.id)??1));
     const attributes=card(scorer);
     const passer=pending?setTaker:attackers.find(p=>p.id===n.pitch?.actor&&p.id!==scorer.id);
     const spot=shotSpot(kind,scorer.position,rng,kind==='header'?headerRange:undefined);
     if(kind==="open"&&spot.depth>21)kind="longShot";
     const cond=n.condition?.[scorer.id]??100;
     const keeper=defend.find(p=>p.position==="KL");
     const keeperMorale=other===own?mg.morale:70;
     const resolution=resolveShot({kind,depth:spot.depth,lateral:spot.lateral,
       assistQuality:passer&&kind!=="penalty"&&kind!=="freeKick"?(kind==="header"?card(passer).corners*.5+card(passer).passing*.5:(card(passer).passing+card(passer).vision)/2):undefined,
       pressure:units[side].attack-units[other].defense,transition:action==="Kontratak",quality:setQuality},
       finisherSkill(attributes,kind,cond),keeperSkill(keeper?card(keeper):undefined,kind,n.condition?.[keeper?.id??-1]??100,keeperMorale),rng,finishBase);
     // VAR gol incelemesi: atağın başındaki marjinal ofsayt veya elle oynama. VAR kapalıysa gol geçerli sayılır.
     if(resolution.outcome==="goal"&&varOn&&kind!=="penalty"&&kind!=="freeKick"){
       const offsideRisk=(action==="Ara pası"||action==="Uzun top"||action==="Kontratak")?.06:kind==="header"?.035:.012;
       if(rng()<offsideRisk+.006){
         const reason=rng()<.006/(offsideRisk+.006)?"elle oynama":"ofsayt";
         (resolution as {outcome:string}).outcome="disallowed";
         const pair:[number,number]=[...(n.disallowed??[0,0])] as [number,number];pair[side]++;n.disallowed=pair;
         varReview(side,scorer.id,`${index.names.get(scorer.id)??""} golü ${reason} nedeniyle iptal edildi. Skor değişmedi.`);
       }
     }
     n.xg[side]+=resolution.xg;
     if(resolution.xg>=.35)tally("bigChances",side);
     const sx=side===0?100-spot.depth/1.05:spot.depth/1.05, sy=Math.max(2,Math.min(98,50+spot.lateral/.68));
     const source:[number,number]=[sx,sy];
     n.ball=[side===0?99:1,Math.max(44,Math.min(56,50+spot.lateral/3))];
     n.pitch={...n.pitch,ball:n.ball,carrier:undefined,action:kind==="header"?"Kafa vuruşu":"Şut",actor:scorer.id,from:source,to:n.ball};
     if(pending?.kind==="freeKick")event("freeKick",side,scorer.id);
     if(kind==="header")event("header",side,scorer.id,passer?.id);
     {const line=playerStats(scorer.id);line.shots=(line.shots??0)+1;line.xg=+((line.xg??0)+resolution.xg).toFixed(3);
      if(resolution.outcome==="goal"||resolution.outcome==="saved")line.onTarget=(line.onTarget??0)+1;}
     if(passer&&passer.id!==scorer.id){const line=playerStats(passer.id);line.keyPasses=(line.keyPasses??0)+1;}
     if(resolution.outcome==="saved"&&keeper){const line=playerStats(keeper.id);line.saves=(line.saves??0)+1;}
     const log:ShotRecord={setPiece:!!pending||kind==="penalty"||undefined,creator:passer&&passer.id!==scorer.id?passer.id:undefined,minute:n.minute,side,player:scorer.id,x:+sx.toFixed(1),y:+sy.toFixed(1),xg:+resolution.xg.toFixed(3),kind,outcome:resolution.outcome};
     if(resolution.outcome==="goal"||resolution.outcome==="saved")n.target[side]++;
     if(resolution.outcome==="goal"){
       const assist=kind==="penalty"||kind==="freeKick"?undefined:passer?.id;
       log.assist=assist;
       playerStats(scorer.id).goals++;
       if(assist!==undefined)playerStats(assist).assists++;
       n.score[side]++;n.stoppages=(n.stoppages??0)+8;event(penalty?"penalty":"goal",side,scorer.id,assist);
       n.pitch={...n.pitch,action:"Gol",side:other};n.ball=[50,50];
     }else if(resolution.outcome==="saved"){
       if(keeper)event("save",other,keeper.id);
       if(kind==="penalty")n.events.unshift(`${n.minute}′ Penaltı kurtarıldı! ${index.names.get(keeper?.id??-1)??"Kaleci"} doğru köşeye uzandı.`);
       n.pitch={...n.pitch,action:"Kurtarış",target:keeper?.id,side:other};
       if(kind!=="penalty"&&rng()<.4){tally("corners",side);event("corner",side,scorer.id);n.setPiece={side,kind:"corner"};}
     }else if(resolution.outcome==="blocked"){
       tally("blocked",side);
       n.events.unshift(`${n.minute}′ ${index.names.get(scorer.id)??""} şut çekti, savunma blokladı.`);
       if(rng()<.55){tally("corners",side);event("corner",side,scorer.id);n.setPiece={side,kind:"corner"};}
     }else if(resolution.outcome==="post"){
       tally("woodwork",side);
       n.events.unshift(`${n.minute}′ Direk! ${index.names.get(scorer.id)??""} ${kind==="penalty"?"penaltıda direğe nişanladı":"şanssız"}.`);
     }else if(resolution.outcome==="disallowed"){n.pitch={...n.pitch,action:"Ofsayt",side:other};}
     else n.events.unshift(`${n.minute}′ ${kind==="penalty"?"Penaltı kaçtı! ":""}${index.names.get(scorer.id)??""} · Şut dışarıda.`);
     n.shotLog=[...(s.shotLog??[]),log];
   }
 }
 if(n.minute%5===0){
   const avgCond=(team:Side)=>{const list=squads[team].filter(p=>p.position!=="KL");return list.length?+(list.reduce((a,p)=>a+(n.condition?.[p.id]??100),0)/list.length).toFixed(1):100;};
   n.snapshots=[...(s.snapshots??[]),{minute:n.minute,possession:[...n.possession] as [number,number],xg:[+n.xg[0].toFixed(3),+n.xg[1].toFixed(3)],shots:[...n.shots] as [number,number],cond:[avgCond(0),avgCond(1)]}];
 }
 if(n.minute===44){
   n.firstHalfStoppages=n.stoppages??0;
   n.halfEnd=45+Math.min(5,Math.max(1,Math.round(n.firstHalfStoppages/12)));
   n.endMinute=90+n.halfEnd-45;
 }
 if(n.minute===89+(n.halfEnd??45)-45)n.endMinute=90+(n.halfEnd??45)-45+
   Math.min(8,Math.max(2,Math.round(((n.stoppages??0)-(n.firstHalfStoppages??0))/12)));
 if(n.pitch&&(n.pitch.action==="Gol"||n.pitch.action==="Kurtarış")){
   n.highlights=[...(n.highlights??[]),{minute:n.minute,frame:n.pitch}].slice(-10);
 }
 if(n.minute===n.endMinute&&m.competition?.startsWith("cup:")&&n.score[0]===n.score[1]){
   if(!n.extraTime){n.extraTime=true;n.endMinute+=30;n.events.unshift("Uzatma devreleri başladı.");}
   else{
     const probabilities=squads.map((list,side)=>Math.max(.56,Math.min(.89,.69+
       (list.reduce((sum,p)=>sum+card(p).penalties,0)/Math.max(1,list.length)-50)/270-(units[1-side].saves-50)/380)));
     n.shootout=penalties([probabilities[0],probabilities[1]],rng);
     n.events.unshift(`Seri penaltılar: ${n.shootout.join(" - ")}.`);
   }
 }
 return n;
}

/** Maç raporu. Ayrıntılı alanlar (şut haritası, kondisyon) yalnızca istenirse saklanır; kayıt boyutu küçük kalır. */
export function summary(live:Live,detailed=false):MatchSummary{
 const {players,minutes,timeline,fouls,xg,passes,shots,target,possession}=live;
 const base:MatchSummary={players,minutes,timeline,fouls,xg:[+xg[0].toFixed(2),+xg[1].toFixed(2)],passes,shots,target,possession,shootout:live.shootout,
   blocked:live.blocked,corners:live.corners,offsides:live.offsides,woodwork:live.woodwork,bigChances:live.bigChances,penaltiesAwarded:live.penaltiesAwarded};
 return detailed?{...base,shotLog:live.shotLog,referee:live.referee,condition:live.condition,analysis:live.analysis?{...live.analysis,pos:{},heat:live.analysis.heat}:undefined,snapshots:live.snapshots,varReviews:live.varReviews,disallowed:live.disallowed}:base;
}

export function performance(stats:PlayerMatch|undefined,minutes:number){
 return Math.max(1,Math.min(10,6+minutes/180+(stats?.goals??0)*1.25+
   (stats?.assists??0)*.7-(stats?.yellow??0)*.35-(stats?.red?2:0)));
}

/** Canlı oyuncu puanı: gol/asist/kart, şut kalitesi, kilit pas, kurtarış, faul, yenilen gol ve skor etkisi. */
export function liveRating(live:Live,player:Career["players"][number],side:0|1){
 const minutes=live.minutes[player.id]??0;
 if(!minutes)return undefined;
 const stats=live.players[player.id];
 const base=performance(stats,minutes);
 const saves=stats?.saves??live.timeline.filter(e=>e.kind==="save"&&e.player===player.id).length;
 const conceded=live.score[side===0?1:0], diff=live.score[side]-live.score[side===0?1:0];
 const exposure=Math.min(1,minutes/90);
 const defensive=player.position==="KL"?.32:player.position==="DF"?.14:0;
 // Şut kalitesi ve isabet: beklenen golden fazlası/eksiği ile kaçan fırsatlar dengelenir.
 const shooting=(stats?.onTarget??0)*.12+(stats?.xg??0)*.5-Math.max(0,(stats?.shots??0)-(stats?.onTarget??0)-1)*.08;
 const creation=(stats?.keyPasses??0)*.18;
 const discipline=-(stats?.fouls??0)*.06;
 // Takımın oyundaki etkinliği oyuncuya oynadığı süre oranında yansır.
 const teamShare=(live.xg[side]-live.xg[side===0?1:0])*.15*exposure;
 return Math.max(3,Math.min(10,base+saves*.3+shooting+creation+discipline+teamShare-conceded*defensive*exposure+Math.max(-2,Math.min(2,diff))*.12*exposure));
}
