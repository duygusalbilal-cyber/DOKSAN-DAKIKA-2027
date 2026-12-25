import type {Career} from "./engine";

/** Aynı kulübü aynı kayıttan sırayla yöneten teknik direktörler. Kayıtla birlikte taşınır, bu yüzden dosyayla da paylaşılabilir. */
export interface CoopStat {name:string;p:number;w:number;d:number;l:number;gf:number;ga:number}
export interface Coop {id:string;turn:number;every:number;left:number;managers:CoopStat[];last?:{name:string;text:string};waiting?:boolean}
export type CoopCareer=Career&{coop?:Coop};
export const coopOf=(c:Career)=>(c as CoopCareer).coop;
export const points=(s:CoopStat)=>s.p?(s.w*3+s.d)/s.p:0;

export function startCoop(c:Career,names:string[],every=1,id=Math.random().toString(36).slice(2,12)):CoopCareer{
 const clean=names.map(n=>n.trim().slice(0,40)).filter(Boolean);
 if(clean.length<2)throw Error("En az iki ad yazın.");
 if(new Set(clean.map(n=>n.toLocaleLowerCase("tr"))).size!==clean.length)throw Error("Adlar birbirinden farklı olmalı.");
 const turns=Math.min(20,Math.max(1,Math.round(every)||1));
 return {...c,manager:clean[0],coop:{id,turn:0,every:turns,left:turns,managers:clean.map(name=>({name,p:0,w:0,d:0,l:0,gf:0,ga:0}))}};
}
export function stopCoop(c:Career):Career{const next={...c} as CoopCareer;delete next.coop;return next;}

/** Hafta ilerlediyse sonucu oynayan kişiye yazar ve gerekiyorsa sırayı devreder. Aynı haftada yapılan kayıtlara dokunmaz. */
export function passTurn(previous:Career|null,next:Career):Career{
 const old=previous&&coopOf(previous);
 if(!old||!previous)return next;
 const current=coopOf(next)??old;
 if(next.season===previous.season&&next.week<=previous.week)return next;
 if(next.season!==previous.season)return {...next,coop:current} as CoopCareer;
 const played=next.fixtures[previous.week]?.filter(m=>(m.home===previous.clubId||m.away===previous.clubId)&&m.hg!==undefined&&m.ag!==undefined)??[];
 if(!played.length)return {...next,coop:current} as CoopCareer;
 const managers=current.managers.map(m=>({...m})),me=managers[current.turn];
 let text="";
 for(const m of played){
   const home=m.home===previous.clubId,gf=(home?m.hg:m.ag)!,ga=(home?m.ag:m.hg)!,rival=next.clubs.find(x=>x.id===(home?m.away:m.home))?.name??"";
   me.p++;me.gf+=gf;me.ga+=ga;if(gf>ga)me.w++;else if(gf===ga)me.d++;else me.l++;
   text=`${rival} maçı ${gf}-${ga}`;
 }
 const left=current.left-1,change=left<=0,turn=change?(current.turn+1)%managers.length:current.turn;
 return {...next,manager:managers[turn].name,coop:{...current,managers,turn,left:change?current.every:left,last:{name:me.name,text},waiting:change||current.waiting}} as CoopCareer;
}
/** Sıradaki kişi "Başla" dediğinde perde kalkar. */
export function takeTurn(c:Career):Career{const coop=coopOf(c);return coop?{...c,coop:{...coop,waiting:false}} as CoopCareer:c;}
