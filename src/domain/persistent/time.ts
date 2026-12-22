import {schedule,type Schedule} from "./contracts";
const day=86400000;
export function slots(raw:Schedule,from:number,limit=5){
  const s=schedule.parse(raw), c=s.cadence;
  const start=Date.parse(s.start), end=Date.parse(s.expiry), cursor=Math.max(start,from);
  if(!Number.isSafeInteger(cursor)||!Number.isInteger(limit)||limit<1||limit>10)throw Error("Invalid preview");
  const instants:number[]=[],skipped:string[]=[];
  const fmt=new Intl.DateTimeFormat("en-CA",{timeZone:s.zone,year:"numeric",month:"2-digit",day:"2-digit",hour:"2-digit",minute:"2-digit",hourCycle:"h23",timeZoneName:"longOffset"});
  function parts(t:number){
    const o=Object.fromEntries(fmt.formatToParts(t).map(p=>[p.type,p.value]));
    return {epoch:Date.UTC(+o.year,+o.month-1,+o.day,+o.hour,+o.minute),label:o.year+"-"+o.month+"-"+o.day+" "+o.hour+":"+o.minute+" "+o.timeZoneName};
  }
  if(c.kind==="once"){
    if(cursor===start)instants.push(start);
  }else if(c.kind==="interval"){
    const step=c.minutes*60000;
    for(let t=start+Math.ceil((cursor-start)/step)*step;t<end&&instants.length<limit;t+=step)instants.push(t);
  }else if(cursor<end){
    const [h,m]=c.time.split(":").map(Number);
    const firstDay=Math.floor(parts(cursor).epoch/day)*day;
    for(let i=0;i<90&&instants.length<limit;i++){
      const local=firstDay+i*day+h*3600000+m*60000;
      if(local>end+day)break;
      if(c.kind==="weekly"&&new Date(local).getUTCDay()!==c.weekday)continue;
      // Round-trip both surrounding offsets. A fold has two matches, a gap has none.
      const candidates=[local-day,local,local+day].map(t=>local-(parts(t).epoch-t))
        .filter(t=>parts(t).epoch===local);
      if(!candidates.length){skipped.push(new Date(local).toISOString().slice(0,16)+" nonexistent local time");continue;}
      const at=Math.min(...candidates);
      if(at>=cursor&&at<end)instants.push(at);
    }
  }
  return {upcoming:instants.map(at=>({at,utc:new Date(at).toISOString(),local:parts(at).label})),skipped};
}
export const next=(s:Schedule,from:number)=>slots(s,from,1).upcoming[0]?.at??null;
