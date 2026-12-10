import {describe,it,expect} from 'vitest';
import {newCareer} from './engine';
import {advance,buy,configure,management} from './management';
describe('management',()=>{it('persists weekly finance and fitness without mutating input',()=>{const c=newCareer('Test',0);const n=advance(c,()=>.5);expect(n.week).toBe(1);expect(management(n).ledger).toHaveLength(5);expect(c.week).toBe(0);});it('rejects incomplete lineup',()=>{expect(()=>advance(configure(newCareer('Test',0),{lineup:[]}))).toThrow();});it('transfers ownership and balances budgets',()=>{const c=newCareer('Test',0),p=c.players.find(x=>x.clubId===1)!;const n=buy(c,p.id);expect(n.players.find(x=>x.id===p.id)?.clubId).toBe(0);expect(n.clubs.reduce((s,x)=>s+x.budget,0)).toBe(c.clubs.reduce((s,x)=>s+x.budget,0));});});

it('rejects low transfer offers and records accepted contract',()=>{const c=newCareer('Test',0),p=c.players.find(x=>x.clubId===1)!;expect(()=>buy(c,p.id,1)).toThrow();const n=buy(c,p.id,undefined,5000,3);expect(management(n).contracts?.[p.id]?.until).toBe(2029);});
