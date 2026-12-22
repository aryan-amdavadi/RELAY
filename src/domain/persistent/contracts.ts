import { z } from "zod";
import { objective } from "../discovery/contracts";

export const schedule=z.strictObject({
  version:z.literal(1),
  start:z.iso.datetime(), expiry:z.iso.datetime(),
  zone:z.string().trim().max(80).refine(v=>{
    if(!/^[A-Za-z_]+(?:\/[A-Za-z_+-]+)*$/.test(v))return false;
    try{new Intl.DateTimeFormat("en",{timeZone:v});return true;}catch{return false;}
  }),
  cadence:z.discriminatedUnion("kind",[
    z.strictObject({kind:z.literal("once")}),
    z.strictObject({kind:z.literal("interval"),minutes:z.int().min(60).max(10080)}),
    z.strictObject({kind:z.literal("daily"),time:z.iso.time({precision:-1})}),
    z.strictObject({kind:z.literal("weekly"),time:z.iso.time({precision:-1}),weekday:z.int().min(0).max(6)})
  ])
}).refine(x=>Date.parse(x.start)<Date.parse(x.expiry)&&Date.parse(x.expiry)-Date.parse(x.start)<=366*86400000);
export const definition=z.strictObject({
  version:z.literal(1),goal:objective,schedule,
  certificate:z.enum(["none","ISO 9001"]).default("none"),
  policy:z.literal("refresh-publications-pin-commercial-v1"),
}).refine(x=>x.goal.permittedSources.includes("inquiry")&&!x.goal.requiredApprovals.length&&
  (x.certificate==="none"||x.goal.permittedCapabilities.includes("supplier.search")&&
    x.goal.permittedSources.includes("published-capabilities")&&x.goal.permittedSources.includes("authorized-suppliers")));
export type Definition=z.infer<typeof definition>;
export type Schedule=z.infer<typeof schedule>;
export const states=z.enum(["draft","active","paused","review","expired","archived"]);
export type State=z.infer<typeof states>;
export const actions=z.enum(["create","edit","activate","pause","resume","archive","manual","retry","cancel","ack"]);
export const command=z.strictObject({
  action:actions,request:z.uuid(),id:z.uuid(),revision:z.int().min(0),generation:z.int().min(0),
  definition:definition.optional(),occurrence:z.uuid().optional()
}).refine(x=>(["create","edit"].includes(x.action)===!!x.definition)&&
    (["retry","cancel","ack"].includes(x.action)===!!x.occurrence)&&
    (x.action==="create"?x.generation===0&&x.revision===0:x.generation>0&&x.revision>0));
export type Command=z.infer<typeof command>;
