import {expect,it} from "vitest";
import {newCareer,nextSeason,playWeek,standings} from "./engine";
import {advance,configure,management,selectLineup,settleSeason} from "./management";
import {validateCareer} from "./storage";

it("round-trips a 50-season accelerated career with balanced squads",()=>{
 const start=performance.now();
 const heapBefore=process.memoryUsage().heapUsed;
 let c=newCareer("Dayanıklılık testi",0),seed=8273,maxBytes=0,lowestSquad=100,lowestKeepers=100;
 const rng=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
 for(let year=0;year<50;year++){
   const m=management(c);
   const prepared={...m,unemployed:false,board:Math.max(30,m.board??65),injuries:{},suspensions:{}};
   c=advance(configure(c,{...prepared,lineup:selectLineup(c,prepared)}),rng);
   while(c.week<c.fixtures.length)c=playWeek(c,rng);
   expect(standings(c).every(row=>row.p===34)).toBe(true);
   c=settleSeason(nextSeason(c));
   for(const club of c.clubs){
     const squad=c.players.filter(player=>player.clubId===club.id&&!player.retired);
     lowestSquad=Math.min(lowestSquad,squad.length);
     lowestKeepers=Math.min(lowestKeepers,squad.filter(player=>player.position==="KL").length);
     expect(Number.isFinite(club.budget)).toBe(true);
   }
   const payload=JSON.stringify(c);
   maxBytes=Math.max(maxBytes,Buffer.byteLength(payload));
   c=validateCareer(JSON.parse(payload));
 }
 expect(c.seasonArchive).toHaveLength(50);
 expect(lowestSquad).toBeGreaterThanOrEqual(11);
 expect(lowestKeepers).toBeGreaterThanOrEqual(1);
 expect(c.players.some(player=>player.retired)).toBe(true);
 expect(c.players.some(player=>player.simulated)).toBe(true);
 expect(new Set(c.players.map(player=>player.id)).size).toBe(c.players.length);
 expect(maxBytes).toBeLessThan(10000000);
 console.info("DD27-ENDURANCE "+JSON.stringify({seasons:50,clubs:c.clubs.length,players:c.players.length,
  retired:c.players.filter(p=>p.retired).length,lowestSquad,lowestKeepers,maxBytes,heapDelta:process.memoryUsage().heapUsed-heapBefore,
  elapsedMs:Math.round(performance.now()-start),managedWeeks:management(c).financeWeek,minimumBudget:Math.min(...c.clubs.map(club=>club.budget)),debts:management(c).debts?.length??0}));
},60000);
