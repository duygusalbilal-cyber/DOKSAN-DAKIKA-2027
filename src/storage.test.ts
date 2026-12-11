import {management} from "./management";
import {describe,expect,it} from "vitest";
import {newCareer,playWeek} from "./engine";
import {validateCareer} from "./storage";

describe("career compatibility",()=>{
  it("preserves legacy and optional extension data",()=>{
    const legacy=playWeek(newCareer("Test",0),()=>.5);
    const extended={...legacy,management:{...management(legacy),customField:"preserved"}};
    expect(validateCareer(legacy)).toEqual(legacy);
    expect(validateCareer(extended)).toBe(extended);
  });
  it("rejects invalid club references and incomplete played weeks",()=>{
    const career=newCareer("Test",0);
    expect(()=>validateCareer({...career,clubId:9000})).toThrow();
    expect(()=>validateCareer({...career,week:1})).toThrow();
  });
});
