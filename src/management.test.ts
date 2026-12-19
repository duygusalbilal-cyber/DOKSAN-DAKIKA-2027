import {canRelease} from './management';
import {describe,it,expect} from 'vitest';
import {newCareer} from './engine';
import {advance,buy,configure,management} from './management';
describe('management',()=>{it('persists weekly finance and fitness without mutating input',()=>{const c=newCareer('Test',0);const n=advance(c,()=>.5);expect(n.week).toBe(1);const labels=management(n).ledger.map(l=>l.label);expect(labels).toEqual(expect.arrayContaining(['Oyuncu maaşları','Forma ve ürün satışları','Stadyum giderleri (bakım, güvenlik, enerji)','Tesis giderleri','Teknik direktör maaşı']));expect(management(n).ledger.every(l=>l.season===2026||l.legacy)).toBe(true);expect(c.week).toBe(0);});it('lets the assistant complete an incomplete lineup',()=>{const n=advance(configure(newCareer('Test',0),{lineup:[]}),()=>.5);expect(n.week).toBe(1);expect(management(n).news.some(x=>x.includes('Yardımcı antrenör'))).toBe(true);});it('rejects a week without enough fit players',()=>{const c=newCareer('Test',0);const injuries=Object.fromEntries(c.players.filter(p=>p.clubId===0).map(p=>[p.id,3]));expect(()=>advance(configure(c,{lineup:[],injuries}))).toThrow();});it('transfers ownership and balances budgets',()=>{const c=newCareer('Test',0),p=c.players.find(x=>x.clubId===1)!;const n=buy(c,p.id);expect(n.players.find(x=>x.id===p.id)?.clubId).toBe(0);expect(n.clubs.reduce((s,x)=>s+x.budget,0)).toBe(c.clubs.reduce((s,x)=>s+x.budget,0));});});

it('rejects low transfer offers and records accepted contract',()=>{const c=newCareer('Test',0),p=c.players.find(x=>x.clubId===1)!;expect(()=>buy(c,p.id,1)).toThrow();const n=buy(c,p.id,undefined,5000,3);expect(management(n).contracts?.[p.id]?.until).toBe(2029);});


it("protects the seller's last goalkeeper",()=>{
 const c=newCareer("Test",0);
 const keeper=c.players.find(p=>p.clubId===1&&p.position==="KL")!;
 const reduced={...c,players:c.players.filter(p=>p.clubId!==1||p.position!=="KL"||p.id===keeper.id)};
 expect(canRelease(reduced,keeper.id)).toBe(false);
 expect(()=>buy(reduced,keeper.id)).toThrow();
});
