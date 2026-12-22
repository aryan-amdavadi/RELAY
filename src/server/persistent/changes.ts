import "server-only";
import {result,type Result} from "../../domain/discovery/contracts";
import {compare,complete} from "../../domain/persistent/compare";
import type {Watch} from "./store";
import type {Context} from "../services/access";
import {fingerprint} from "../intelligence/dna";
import {currentEvidence} from "../discovery/review";

// Only keep old supplier observations with a still-authorized identity in the validated new scan.
// Non-supplier derived data requires an exact repeat of its source proof.
export async function differences(c:Context,w:Watch,body:Result){
 const {rows:[last]}=await c.db.query(`select r.job,r.body,r.digest,j.revision from occurrence j join watch_result r on r.job=j.id
   where j.intent=$1 and r.comparable order by r.at desc,j.admitted desc,j.id desc limit 1`,[w.id]);
 let previous:Result|undefined;
 if(last?.revision===w.revision&&last.body&&fingerprint(last.body)===last.digest&&complete(body)){
   const old=result.parse(last.body);
   const ids=new Set(body.findings.filter(f=>f.kind==="supplier").map(f=>f.id));
   if(old.engine===body.engine){
     const suppliers=old.findings.filter(f=>f.kind==="supplier"&&ids.has(f.id));
     const rest=old.findings.filter(f=>f.kind!=="supplier");
     if(rest.some(f=>["coalition","capacity","capability"].includes(String(f.kind)))){
       try{await currentEvidence(c,w.definition.goal,old);previous=old;}
       catch{previous={...old,findings:suppliers};}
     }else previous={...old,findings:[...suppliers,...rest]};
   }
 }
 const changes=compare(body,previous,!!last);
 return {baseline:previous?last.job:null,changes,notice:changes.items.length>0};
}
