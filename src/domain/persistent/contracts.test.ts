import {expect,it} from "vitest";
import {command,definition} from "./contracts";
const id=crypto.randomUUID();
const goal={id,revision:1,inquiryId:crypto.randomUUID(),categories:["supplier"],quantity:10000,unit:"components",
  permittedSources:["inquiry","published-capabilities","authorized-suppliers"],permittedCapabilities:["supplier.search"]};
const fixture={version:1,goal,certificate:"ISO 9001",policy:"refresh-publications-pin-commercial-v1",
  schedule:{version:1,start:"2027-01-01T00:00:00Z",expiry:"2027-02-01T00:00:00Z",zone:"Asia/Kolkata",cadence:{kind:"daily",time:"09:00"}}};
it("binds a finite versioned schedule to a structured Phase 13 objective",()=>{
  expect(definition.parse(fixture).goal.quantity).toBe(10000);
  expect(command.parse({action:"create",id,revision:0,generation:0,request:crypto.randomUUID(),definition:fixture}).definition?.certificate).toBe("ISO 9001");
});
it("rejects forged identity, missing grants and untyped executable input",()=>{
  for(const change of [{owner:id},{url:"invalid"},{version:2},{goal:{...goal,permittedSources:["inquiry"]}},
    {schedule:{...fixture.schedule,cadence:{kind:"shell"}}},{goal:{...goal,requiredApprovals:["manager-review"]}}])
    expect(definition.safeParse({...fixture,...change}).success).toBe(false);
});
