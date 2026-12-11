import {describe,it,expect} from 'vitest';
import {newCareer} from './engine';
import {startLive,tick,matchOver} from './liveMatch';
import {advance} from './management';
describe('live match',()=>{it('generates events over time and persists final score',()=>{const c=newCareer('Test',0);const m=c.fixtures[0].find(x=>x.home===0||x.away===0)!;let s=startLive();for(let i=0;i<90;i++)s=tick(s,c,m,50,50,()=>.1);expect(s.minute).toBe(90);expect(s.possession[0]+s.possession[1]).toBe(90);expect(s.score[0]).toBeGreaterThan(0);while(!matchOver(s))s=tick(s,c,m,50,50,()=>.1);expect(s.minute).toBeGreaterThan(90);expect(tick(s,c,m,50,50)).toBe(s);const next=advance(c,()=>.5,s.score);expect(next.fixtures[0].find(x=>x.home===0||x.away===0)?.hg).toBe(s.score[0]);expect(c.week).toBe(0);})});
