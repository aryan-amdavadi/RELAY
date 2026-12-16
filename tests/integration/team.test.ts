import {it,expect,afterAll} from "vitest";
import {fixture,run} from "./helpers";
import {close} from "../../src/server/db";
import {team} from "../../src/server/services/teams";
afterAll(close);
it("onboards once and transfers ownership without losing the last owner",async()=>{
  const a=await fixture(),b=await fixture();
  const home=await run(a,async c=>c.org);
  expect(await run(a,async c=>c.org)).toBe(home);
  const org=await run(a,c=>team(c,{type:"createOrg",name:"Test team"}));
  const id=await run(a,c=>team(c,{type:"invite",email:b.email,role:"MEMBER"}));
  await run(b,c=>team(c,{type:"accept",id}));
  await expect(run(a,c=>team(c,{type:"leave"}))).rejects.toThrow();
  await run(a,c=>team(c,{type:"transfer",id:b.uid}));
  expect(await run(b,async c=>[c.org,c.role])).toEqual([org,"OWNER"]);
  await run(a,c=>team(c,{type:"switch",id:home}));
  expect(await run(a,async c=>c.personal)).toBe(true);
});
