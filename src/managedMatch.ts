/**
 * Kullanıcı takımının yardımcı antrenörle yönetilen maçı. Canlı maç ekranı ve testler aynı yardımcıları kullanır.
 */
import type {Career,Match} from "./engine";
import {configure,management} from "./management";
import {matchOver,startLive,tick} from "./liveMatch";
import type {Live} from "./liveMatch";
import {assistantStep,autoBench,newCoachState} from "./assistant";
import type {AssistantSettings,CoachState,TeamContext} from "./assistant";

/** Kullanıcı takımı için yardımcı antrenör bağlamı. */
export function teamContext(c:Career,live:Live,match:Match,state:CoachState,settings:AssistantSettings):TeamContext{
  const mg=management(c);
  const side:0|1=match.away===c.clubId?1:0;
  const squad=c.players.filter(p=>p.clubId===c.clubId);
  const benchIds=state.bench??autoBench(squad,mg,state.lineup);
  const bench=squad.filter(p=>benchIds.includes(p.id));
  const strength=(id:number)=>{
    const list=c.players.filter(p=>p.clubId===id).sort((a,b)=>b.ability-a.ability);
    const top=[...list.filter(p=>p.position==="KL").slice(0,1),...list.filter(p=>p.position!=="KL").slice(0,10)];
    return top.length?top.reduce((s,p)=>s+p.ability,0)/top.length:50;
  };
  const opponent=side===0?match.away:match.home;
  return {career:c,live,side,state,squad,bench,settings,mg,strength:strength(c.clubId)/Math.max(1,strength(opponent))};
}

/** Koç durumunu motorun okuyacağı yönetim ayarlarına çevirir. */
export function careerFor(c:Career,state:CoachState){
  const t=state.tactic;
  return configure(c,{lineup:state.lineup,formation:state.formation,attitude:t.attitude,passing:t.passing,plan:t.plan,line:t.line,width:t.width,timeWasting:t.timeWasting});
}

export interface ManagedResult {live:Live;state:CoachState;log:string[];alerts:number}
/** Maçı yardımcı antrenör kararlarıyla baştan sona oynatır (testler ve hızlı simülasyon için). */
export function playManagedMatch(c:Career,match:Match,settings:AssistantSettings,seed=1,intervene?:(live:Live,state:CoachState)=>CoachState):ManagedResult{
  const mg=management(c);
  let state=newCoachState(mg,mg.lineup,mg.formation,autoBench(c.players.filter(p=>p.clubId===c.clubId),mg,mg.lineup));
  let live=startLive(seed);
  const log:string[]=[];let alerts=0;
  while(!matchOver(live)){
    live=tick(live,careerFor(c,state),match,state.tactic.tempo,state.tactic.press);
    if(intervene)state=intervene(live,state);
    const step=assistantStep(teamContext(c,live,match,state,settings));
    state=step.state;alerts+=step.alerts.length;
    log.push(...step.applied.map(line=>`${live.minute}′ ${line}`));
  }
  return {live,state,log,alerts};
}
