import {describe,expect,it} from "vitest";
import {newCareer,nextSeason,playWeek} from "./engine";
import {clubAction,collectPayments,reserves,transferTerms} from "./clubOperations";
import {acceptJob,advance,buy,configure,management,selectLineup} from "./management";
import {matchOver,startLive,tick} from "./liveMatch";
import {formationPoints,moveFrame} from "./pitchEngine";
import {tactics} from "./matchTactics";
import {validateCareer} from "./storage";

describe("Ultra Realism",()=>{
 it("reserves natural strikers before filling an earlier midfield vacancy",()=>{
   const c=newCareer("A",0);
   const m=management(c);
   const ids=c.players.filter(p=>p.clubId===0&&p.position==="OS").slice(2).map(p=>p.id);
   const lineup=selectLineup(c,{...m,injuries:Object.fromEntries(ids.map(id=>[id,2]))});
   expect(c.players.find(p=>p.id===lineup[9])?.position).toBe("FV");
   expect(c.players.find(p=>p.id===lineup[10])?.position).toBe("FV");
 });
 it("moves independent positions and links a pass target to the ball",()=>{
   const c=newCareer("A",0);
   const a=c.players.filter(p=>p.clubId===0).slice(0,11).map((player,slot)=>({player,slot}));
   const b=c.players.filter(p=>p.clubId===1).slice(0,11).map((player,slot)=>({player,slot}));
   const shapes:[ReturnType<typeof formationPoints>,ReturnType<typeof formationPoints>]=[formationPoints([4,4,2],0),formationPoints([4,4,2],1)];
   const plans=[tactics({plan:"Tiki-taka"}),tactics({plan:"Kanat oyunu",marking:"Adam adama"})] as const;
   const first=moveFrame(undefined,[a,b],shapes,[...plans],0,()=>.4);
   const second=moveFrame(first,[a,b],shapes,[...plans],0,()=>.35);
   expect(second.players).toHaveLength(22);
   expect(second.players.map(p=>p.point)).not.toEqual(first.players.map(p=>p.point));
   expect(second.ball).toEqual(second.to);
   expect(second.players.find(p=>p.id===second.target)?.point).toEqual(second.ball);
   expect(tactics({plan:"Gegenpress"}).press).toBeGreaterThan(tactics().press);
   expect(tactics({plan:"Uzun top"}).direct).toBeGreaterThan(tactics({plan:"Tiki-taka"}).direct);
 });
 it("plays a full match with tactical adjustments and stoppage time",()=>{
   const c=newCareer("A",0), match=c.fixtures[0].find(m=>m.home===0||m.away===0)!;
   let live=startLive(), seed=1234;
   const rng=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
   while(!matchOver(live))live=tick(live,configure(c,{plan:live.minute>=45?"Kontratak":"Tiki-taka",width:74}),match,50,50,rng);
   expect(live.minute).toBeGreaterThan(90);
   expect(live.possession[0]+live.possession[1]).toBe(live.minute);
   expect(live.pitch?.players.length).toBeGreaterThan(10);
   const finished=advance(c,rng,live.score,live.minutes);
   expect(validateCareer(JSON.parse(JSON.stringify(finished))).week).toBe(1);
 });
 it("charges signing money up front and collects exactly one installment when due",()=>{
   const c=newCareer("A",0),p=c.players.find(p=>p.clubId===1&&p.position==="DF")!;
   const next=buy(c,p.id,undefined,undefined,3,false,{signing:90000,installments:3,goalBonus:1000,release:8000000});
   const m=management(next), due=m.debts![0];
   expect(next.clubs[0].budget).toBe(c.clubs[0].budget-90000-(p.value-due.amount*2));
   expect(reserves(m,0)).toBe(due.amount*2);
   expect(collectPayments(next,{...m,financeWeek:2}).ledger).toHaveLength(0);
   expect(collectPayments(next,{...m,financeWeek:3}).balance.get(0)).toBe(-due.amount);
   expect(m.releaseClauses?.[p.id]).toBe(8000000);
   expect(()=>transferTerms({installments:0})).toThrow();
 });
 it("funds club upgrades and limits team talks without losing season history",()=>{
   const c=newCareer("A",0);
   const upgraded=clubAction(c,management(c),"stadyum");
   expect(upgraded.clubs[0].budget).toBeLessThan(c.clubs[0].budget);
   const talk=clubAction(upgraded,management(upgraded),"konuşma");
   expect(management(talk).morale).toBeGreaterThan(management(upgraded).morale);
   expect(()=>clubAction(talk,management(talk),"basın")).toThrow();
   let closed=talk;
   while(closed.week<closed.fixtures.length)closed=playWeek(closed,()=>.5);
   const newSeason=nextSeason(closed);
   expect(newSeason.season).toBe(c.season+1);
   expect(newSeason.seasonArchive?.[0].fixtures).toHaveLength(c.fixtures.length);
 });
 it("replaces an injured AI starter without allowing a dismissed player back",()=>{
   const c=newCareer("A",0),match=c.fixtures[0].find(m=>m.home===0)!;
   const first=tick(startLive(),c,match,50,50,()=>.99);
   const away=first.pitch!.players.filter(p=>p.side===1);
   const state={...first,players:{...first.players,
     [away[1].id]:{goals:0,assists:0,yellow:0,red:false,injured:true},
     [away[2].id]:{goals:0,assists:0,yellow:2,red:true,injured:false}}};
   const next=tick(state,c,match,50,50,()=>.99);
   // Rakip teknik direktör sakatın yerine yedek alır; kırmızı kart gören oyuncu oyuna geri dönemez.
   expect(next.ai?.[1]?.lineup[away[1].slot]).not.toBe(away[1].id);
   expect(next.ai?.[1]?.used).toContain(away[1].id);
   expect(next.ai?.[1]?.lineup.filter(id=>id===away[2].id).length).toBeLessThanOrEqual(1);
   expect(next.pitch?.players.some(p=>p.id===away[2].id)).toBe(false);
   expect(next.events.some(event=>event.includes("Oyuncu değişikliği"))).toBe(true);
 });
 it("retains dated installments and scouting when the manager changes job",()=>{
   const c=newCareer("A",0),p=c.players.find(p=>p.clubId===1&&p.position==="DF")!;
   const purchased=buy(c,p.id,undefined,undefined,3,false,{installments:2});
   const moved=acceptJob(configure(purchased,{unemployed:true,jobOffers:[2],financeWeek:3,scoutShortlist:[p.id]}),2);
   expect(management(moved).scoutShortlist).toEqual([p.id]);
   expect(collectPayments(moved,management(moved)).balance.get(0)).toBeLessThan(0);
 });
});
