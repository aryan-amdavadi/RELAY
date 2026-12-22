import {it,expect} from "vitest";
import {engine} from "../discovery/contracts";
import {compare} from "./compare";
const supplier=(status:string,id="s")=>({kind:"supplier",id,status});
const scan=(...findings:Record<string,unknown>[])=>({state:"completed" as const,engine,objectiveId:"A",findings});
const yes=supplier("COMPATIBLE"),no=supplier("CONFLICT"),other=supplier("NEEDS_CONFIRMATION","t");
it("61-62 ignores timestamps, publication churn and input permutations",()=>{
 expect(compare(scan(yes)).summary).toBe("First observation");
 for(let i=0;i<100;i++){
  const entries=[{...yes,at:i,attributes:{publicationRevision:i}},other];
  expect(compare(scan(...(i%2?entries:entries.reverse())),scan(yes,other)).summary).toBe("Unchanged");
 }
});
it("63,65-68 requires positive evidence for loss and resets incompatible baselines",()=>{
 expect(compare(scan(no),scan(yes)).items[0].kind).toBe("Confirmed loss of eligibility");
 expect(compare(scan(yes),scan(no)).items[0].kind).toBe("Newly supported opportunity");
 expect(compare(scan(),scan(yes)).summary).toContain("unknown");
 expect(compare({...scan(no),truncated:true},scan(yes)).items).toEqual([]);
 expect(compare(scan(yes),{...scan(no),objectiveId:"B"}).summary).toContain("New baseline");
 expect(compare(scan(yes),{...scan(no),state:"failed"}).items).toEqual([]);
});
