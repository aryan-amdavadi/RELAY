import Link from "next/link";
import { privatePage } from "@/features/workspaces/Shell";
import { Center } from "@/features/discovery/Center";
import { library } from "@/server/services/library";
import { resource } from "@/server/services/authorization";
import { confirmed } from "@/server/matching/sources";
import { demand } from "@/server/matching/map";
import { discovery } from "@/server/discovery/service";
import { objective } from "@/domain/discovery/contracts";
import { writer } from "@/domain/workspaces/policy";

export default async function Page({searchParams}:{searchParams:Promise<{brief?:string;page?:string}>}) {
  const {brief,page} = await searchParams;
  return privatePage("Autonomous discovery", async (c,scope)=>{
    if(!brief){
      const number = Number(page ?? 1);
      const list = await library(c,{type:"list",query:"",category:"",status:"CONFIRMED",sort:"updated",page:number});
      return <section className="panel block-pad"><h2>Choose a confirmed requirement</h2>
        <p>Investigate local supplier evidence and fulfillment options in a private, one-time run.</p>
        {list.items.map(item=><a className="entry" key={item.id} href={"/discovery?brief="+item.id}>{item.title} · {item.quantity}</a>)}
        {!list.items.length && <Link href="/requirements">Confirm a requirement to begin</Link>}
        {number>1 && <a href={"/discovery?page="+(number-1)}>Previous requirements</a>}
        {list.more && <a href={"/discovery?page="+(number+1)}>More requirements</a>}
      </section>;
    }
    const r=await resource(c,brief);
    const {intent}=await confirmed(c,brief,r.revision,r.version,false);
    const buyer=demand(intent);
    const initial=objective.parse({id:crypto.randomUUID(),revision:1,inquiryId:brief,
      categories:["supplier"],quantity:buyer.quantity,unit:buyer.unit,
      permittedSources:["inquiry","authorized-suppliers","published-capabilities","coalitions"],
      permittedCapabilities:["supplier.search","supplier.evaluate","capacity.evaluate","capability.search","coalition.discover","evidence.gaps","clarification.recommend","finding.rank"],
      budget:{maxCandidates:400,maxGraphNodes:160}});
    const opened=await discovery(c,{operation:"open",objective:initial});
    return <Center key={scope.actor+scope.org+brief+r.revision} scope={scope} initial={initial} writable={writer(c.role)}
      saved={opened.objectives??[]} summary={[buyer.product,buyer.quantity+" "+buyer.unit,buyer.destination,
        buyer.arriveBy?(buyer.strictDeadline?"Before ":"By ")+buyer.arriveBy:"Deadline unknown",
        buyer.totalCeilingMinor===null?"Total limit unknown":(buyer.ceilingOperator==="LT"?"Under ":"Up to ")+buyer.totalCeilingMinor+" minor units ("+buyer.currency+")"].join(" · ")} />;
  });
}
