import {describe,expect,it} from "vitest";
import {newCareer} from "./engine";
import {configure,management,rotateLineup,selectLineup} from "./management";

describe("rotasyon",()=>{
  const base=newCareer("Test",0);
  const m=management(base);
  const lineup=selectLineup(base,m);
  const tired=Object.fromEntries(lineup.map(id=>[id,60]));
  it("rotasyon yokken ilk 11'e dokunmaz",()=>{
    const c=configure(base,{lineup,fitness:tired,rotation:"Yok"});
    expect(rotateLineup(c).changes).toHaveLength(0);
  });
  it("tam rotasyon yorgunları dinç yedeklerle değiştirir, az rotasyon daha azını",()=>{
    const full=rotateLineup(configure(base,{lineup,fitness:{...tired,[lineup[1]]:80},rotation:"Tam"}));
    const light=rotateLineup(configure(base,{lineup,fitness:{...tired,[lineup[1]]:80},rotation:"Az"}));
    expect(full.changes.length).toBeGreaterThan(0);
    expect(light.changes.length).toBeLessThanOrEqual(full.changes.length);
    expect(new Set(full.lineup).size).toBe(11);
    expect(light.lineup[1]).toBe(lineup[1]);
  });
});
