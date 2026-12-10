import {describe,expect,it} from "vitest";
import {newCareer} from "./engine";
import {attributesFor,evaluatePlayer,evidenceLevel,roleFit,weeklyWage} from "./playerRatings";
import {migrateCareerRatings} from "./realCareer";
import {emptyDatabase,sourceDatabase} from "./database";
import {startLive,tick} from "./liveMatch";

describe("Stadium Edition player ratings",()=>{
 it("rates every bundled player in bounds and keeps unknown evidence distinct",()=>{
   const db=sourceDatabase();
   let current=0,career=0;
   const tiers=new Map(db.leagues.map(l=>[l.id,l.tier]));
   const byClub=new Map(db.clubs.map(c=>[c.id,tiers.get(c.leagueId)??1]));
   for(const p of db.players){
     const evaluated=evaluatePlayer(25,p.position,byClub.get(p.clubId)??1,p.performance);
     if(evaluated.ability<1||evaluated.ability>99||evaluated.potential<evaluated.ability||evaluated.potential>99)throw Error(p.id);
     if(p.performance?.currentApps!==undefined)current++;
     if(p.performance?.careerApps!==undefined)career++;
   }
   expect(current).toBeGreaterThan(0);
   expect(career).toBeGreaterThan(current);
   expect(evidenceLevel()).toMatch(/Doğrulanmış bireysel performans yok/);
 });
 it("allows lower-tier prospects with output to outrank stronger contexts",()=>{
   const experienced=evaluatePlayer(20,"FV",3,{currentApps:28,currentGoals:22,currentAssists:9,marketEstimate:17000000});
   const unknown=evaluatePlayer(28,"FV",1);
   expect(experienced.ability).toBeGreaterThan(unknown.ability);
   expect(experienced.potential).toBeGreaterThan(experienced.ability);
   expect(weeklyWage(experienced)).toBeGreaterThan(weeklyWage(unknown));
 });
 it("evaluates keepers and outfield players differently",()=>{
   const base=newCareer("A",0).players[0];
   const keeper={...base,position:"KL"},striker={...base,position:"FV"};
   expect(attributesFor(keeper).reflexes).toBeGreaterThan(attributesFor(striker).reflexes);
   expect(attributesFor(striker).finishing).toBeGreaterThan(attributesFor(keeper).finishing);
   expect(roleFit(keeper,"FV")).toBeLessThan(roleFit(striker,"OS"));
 });
 it("lets goalkeeping influence a controlled match sequence",()=>{
   const c=newCareer("A",0),match=c.fixtures[0].find(m=>m.home===0)!;
   const defend=match.away;
   const weak={...c,players:c.players.map(p=>p.clubId===defend&&p.position==="KL"?{...p,ability:10}:p)};
   const strong={...c,players:c.players.map(p=>p.clubId===defend&&p.position==="KL"?{...p,ability:97}:p)};
   function play(career:typeof c,seed:number){
     let n=startLive();
     const rng=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
     while(n.minute<90)n=tick(n,career,match,66,50,rng);
     return n.score[0];
   }
   let weakTotal=0,strongTotal=0;
   for(let i=0;i<8;i++){
     weakTotal+=play(weak,51+i);strongTotal+=play(strong,51+i);
   }
   expect(weakTotal).toBeGreaterThan(strongTotal);
 });
 it("migrates old ratings without replacing budgets, fixture results or player ownership",()=>{
   const c=newCareer("A",0);
   const db=emptyDatabase();
   db.players=[{id:"source",clubId:"club",name:c.players[0].name,birthDate:"1998-01-01",nationality:"",position:"KL",source:"Test",performance:{careerApps:100}}];
   const legacy={...c,databaseMode:"real",sourcePlayerIds:["source"],players:c.players.map((p,i)=>i===0?{...p,clubId:2}:p)};
   const migrated=migrateCareerRatings(legacy,db);
   expect(migrated.clubs).toBe(legacy.clubs);
   expect(migrated.fixtures).toBe(legacy.fixtures);
   expect(migrated.players[0]).toMatchObject({clubId:2,ratingVersion:1,performance:{careerApps:100}});
   expect(migrateCareerRatings(migrated,db)).toBe(migrated);
 });
});
