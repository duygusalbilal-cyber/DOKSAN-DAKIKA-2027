import {expect,it} from "vitest";
import {newCareer} from "./engine";
import {assignScout,scoutReport} from "./clubOperations";
import {configure,management} from "./management";
import {displayMinute,matchOver,startLive,tick} from "./liveMatch";
import {normalWeek,trainingLoad} from "./development";

it("repeats an entire seeded fixture with the same decisions",()=>{
 const c=newCareer("Test",0),match=c.fixtures[0][0];
 const run=()=>{
   let result=startLive(38);
   while(!matchOver(result))result=tick(result,c,match,50,50);
   return result;
 };
 const first=run();
 expect(run()).toEqual(first);
 expect(first.halfEnd).toBeGreaterThan(45);
 expect(displayMinute({...first,minute:46})).toBe("45+1");
});
it("resolves a drawn cup after extra time and penalties",()=>{
 const c=newCareer("Test",0),match={...c.fixtures[0][0],competition:"cup:example"};
 let result=startLive();
 while(!matchOver(result))result=tick(result,c,match,50,50,()=>.99);
 expect(result.extraTime).toBe(true);
 expect(result.minute).toBeGreaterThan(120);
 expect(result.score).toEqual([0,0]);
 expect(result.shootout?.[0]).not.toBe(result.shootout?.[1]);
});
it("charges scouting and improves confidence only after the observation period",()=>{
 const base=newCareer("Test",0),c=configure(base,{staff:{scout:2}});
 const p=c.players.find(p=>p.clubId===1)!;
 const assigned=assignScout(c,management(c),p.id,3);
 expect(assigned.clubs[0].budget).toBe(c.clubs[0].budget-15000);
 expect(scoutReport(management(assigned),p)?.ready).toBe(false);
 const ready=scoutReport({...management(assigned),financeWeek:3},p)!;
 expect(ready.ready).toBe(true);
 expect(ready.low).toBeLessThanOrEqual(p.potential);
 expect(ready.high).toBeGreaterThanOrEqual(p.potential);
 expect(trainingLoad({trainingDays:normalWeek,personalTraining:{[p.id]:"Rehabilitasyon"}},p).recovery)
   .toBeGreaterThan(trainingLoad({},p).recovery);
});
