import {it,expect} from "vitest";
import {states,actions} from "./contracts";
import {transition,authorized} from "./lifecycle";
const start={revision:1,generation:1,expiry:100,approved:null,state:"draft" as const};
it("enumerates the allowed state matrix including terminal archive",()=>{
  const matrix={draft:["edit","activate","archive"],active:["edit","pause","archive","cancel","retry","manual"],
    paused:["edit","resume","archive"],review:["edit","archive"],expired:["edit","archive"],archived:[]};
  for(const state of states.options)for(const action of actions.options)
    expect(!!transition({...start,state,approved:1},action,1)).toBe((matrix[state] as string[]).includes(action));
});
it("fences prior generations and never inherits approval",()=>{
  const active=transition(start,"activate",10)!;
  expect(authorized(active,99)).toBe(true);
  expect(authorized(active,100)).toBe(false);
  expect(transition(active,"edit",11)).toMatchObject({revision:2,approved:null,state:"draft",generation:3});
  expect(transition(active,"pause",11)?.approved).toBeNull();
  expect(transition(start,"activate",100)).toBeNull();
});
