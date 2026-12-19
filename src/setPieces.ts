/**
 * Duran top organizasyonları: penaltı sırası, sağ/sol korner kullanıcısı, yakın/uzak frikik kullanıcısı,
 * korner ve frikik organizasyonu, duran top savunması. Atanan oyuncu sahada değilse en uygun alternatif seçilir.
 */
import type {Attributes} from "./playerRatings";

export type CornerRoutine="Karışık"|"Ön direk"|"Arka direk"|"Kısa korner";
export type FreeKickRoutine="Karışık"|"Doğrudan şut"|"Orta"|"Ceza sahası dışı";
export type SetPieceDefence="Alan"|"Adam adama"|"Karma";
export const cornerRoutines:CornerRoutine[]=["Karışık","Ön direk","Arka direk","Kısa korner"];
export const freeKickRoutines:FreeKickRoutine[]=["Karışık","Doğrudan şut","Orta","Ceza sahası dışı"];
export const setPieceDefences:SetPieceDefence[]=["Alan","Adam adama","Karma"];
export interface SetPieceOrders {
  penaltyOrder?:number[];
  cornerLeft?:number; cornerRight?:number;
  freeKickNear?:number; freeKickFar?:number;
  corner?:CornerRoutine; freeKick?:FreeKickRoutine; defence?:SetPieceDefence;
}

/** Sıradaki uygun kullanıcı: atanan liste → eski tekil atama → en yetenekli saha oyuncusu. */
export function chooseTaker<T extends {id:number}>(onPitch:T[],preferred:(number|undefined)[],skill:(p:T)=>number):T|undefined{
  for(const id of preferred)if(id!==undefined){const hit=onPitch.find(p=>p.id===id);if(hit)return hit;}
  return onPitch.slice().sort((a,b)=>skill(b)-skill(a))[0];
}

export interface CornerPlan {shot:number;headerShare:number;depth:[number,number];xg:number;label:string}
/** Korner organizasyonu: şut bulma olasılığı, kafa vuruşu payı, vuruş mesafesi ve pozisyon kalitesi. */
export function cornerPlan(routine:CornerRoutine|undefined,aerialEdge:number,roll:number):CornerPlan{
  const r=routine==="Karışık"||!routine?(roll<.4?"Ön direk":roll<.8?"Arka direk":"Kısa korner"):routine;
  if(r==="Ön direk")return {shot:.32,headerShare:.78,depth:[3.5,7],xg:.9,label:"ön direğe"};
  if(r==="Arka direk")return {shot:.28,headerShare:.82,depth:[6,11],xg:aerialEdge>0?1.15:.92,label:"arka direğe"};
  return {shot:.27,headerShare:.25,depth:[11,20],xg:1,label:"kısa korner"};
}
/** Duran top savunması: alan savunması hava gücü farkını azaltır; adam adama markajda fark büyür. */
export function defenceFactor(defence:SetPieceDefence|undefined,aerialEdge:number){
  if(defence==="Alan")return .94+Math.max(0,aerialEdge)/250;
  if(defence==="Adam adama")return 1+aerialEdge/180;
  return .97+aerialEdge/300;
}
/** Hücum takımının en iyi 3 hava topu oyuncusu ile savunmanın en iyi 3'ü arasındaki fark. */
export function aerialEdge(attack:Attributes[],defence:Attributes[]){
  const top=(list:Attributes[],f:(a:Attributes)=>number)=>list.map(f).sort((a,b)=>b-a).slice(0,3).reduce((s,v)=>s+v,0)/3||50;
  return top(attack,a=>a.heading*.7+a.strength*.3)-top(defence,a=>a.heading*.5+a.marking*.3+a.strength*.2);
}
export interface FreeKickPlan {kind:"direct"|"cross"|"layoff"|"none";label:string}
/** Frikik organizasyonu: mesafeye ve seçime göre doğrudan şut, orta veya ceza sahası dışına pas. */
export function freeKickPlan(routine:FreeKickRoutine|undefined,direct:boolean,roll:number):FreeKickPlan{
  if(direct&&(routine==="Doğrudan şut"||(!routine||routine==="Karışık")&&roll<.72))return {kind:"direct",label:"doğrudan şut"};
  if(routine==="Ceza sahası dışı")return roll<.32?{kind:"layoff",label:"ceza sahası dışına"}:{kind:"none",label:""};
  return roll<(routine==="Orta"?.3:.24)?{kind:"cross",label:"ceza sahasına orta"}:{kind:"none",label:""};
}
