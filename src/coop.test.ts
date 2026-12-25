import {describe,expect,it} from "vitest";
import {newCareer} from "./engine";
import type {Career} from "./engine";
import {advance,settleSeason,reviewSeason} from "./management";
import {nextSeason} from "./engine";
import {validateCareer} from "./storage";
import {coopOf,passTurn,startCoop,stopCoop,takeTurn} from "./coop";

const step=(c:Career)=>passTurn(c,advance(c as never));
describe("Sırayla oynama",()=>{
 it("sonucu oynayan kişiye yazar ve sırayı devreder",()=>{
  let c:Career=startCoop(newCareer("Bilal",0),["Bilal","Engin"],1,"x");
  const own=()=>c.fixtures[c.week].some(m=>m.home===c.clubId||m.away===c.clubId);
  while(!own())c=step(c);
  const before=c;c=step(c);
  const coop=coopOf(c)!;
  expect(coop.managers[0].p).toBe(1);expect(coop.managers[1].p).toBe(0);
  expect(coop.turn).toBe(1);expect(c.manager).toBe("Engin");expect(coop.waiting).toBe(true);
  const m=c.fixtures[before.week].find(x=>x.home===c.clubId||x.away===c.clubId)!;
  expect(coop.managers[0].gf).toBe(m.home===c.clubId?m.hg:m.ag);
  expect(coopOf(takeTurn(c))!.waiting).toBe(false);
 });
 it("aynı haftadaki kayıtta sıra değişmez, üç maçlık sırada üçüncü maçta değişir",()=>{
  let c:Career=startCoop(newCareer("A",0),["A","B"],3);
  expect(passTurn(c,{...c})).toEqual(c);
  let guard=0;while(coopOf(c)!.managers[0].p<2&&guard++<20)c=step(c);
  expect(coopOf(c)!.turn).toBe(0);
  while(coopOf(c)!.managers[0].p<3&&guard++<20)c=step(c);
  expect(coopOf(c)!.turn).toBe(1);
 });
 it("dosyaya yazılıp okununca ve sezon değişince korunur",()=>{
  let c:Career=startCoop(newCareer("A",0),["A","B","C"],1);
  c=validateCareer(JSON.parse(JSON.stringify(step(c))));
  expect(coopOf(c)!.managers).toHaveLength(3);
  let guard=0;while(c.week<c.fixtures.length&&guard++<80)c=step(c);
  const next=passTurn(c,settleSeason(nextSeason(reviewSeason(c as never)) as never));
  expect(next.season).toBe(c.season+1);expect(coopOf(next)!.managers.reduce((s,m)=>s+m.p,0)).toBeGreaterThan(10);
  expect(coopOf(stopCoop(next))).toBeUndefined();
 },60000);
 it("geçersiz adları reddeder",()=>{
  const c=newCareer("A",0);
  expect(()=>startCoop(c,["A"])).toThrow();expect(()=>startCoop(c,["Ali","ali"])).toThrow();
 });
});
