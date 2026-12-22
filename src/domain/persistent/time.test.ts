import {it,expect} from "vitest";
import {schedule} from "./contracts";
import {slots,next} from "./time";
const s=schedule.parse({version:1,zone:"Asia/Kolkata",start:"2027-01-31T03:30:00Z",expiry:"2027-12-30T00:00:00Z",cadence:{kind:"daily",time:"09:00"}});
const start=Date.parse(s.start);
it("keeps start inclusive, end exclusive and minutes anchored",()=>{
 expect(next(s,0)).toBe(start);
 expect(slots(s,start).upcoming[0].local).toContain("GMT+05:30");
 expect(next(s,Date.parse(s.expiry))).toBeNull();
 expect(next({...s,cadence:{kind:"interval",minutes:60}},start+3699999)).toBe(start+7200000);
 expect(next({...s,cadence:{kind:"once"}},start+1)).toBeNull();
 expect(slots({...s,cadence:{kind:"weekly",time:"09:00",weekday:0}},start).upcoming[1].utc).toBe("2027-02-07T03:30:00.000Z");
});
it("skips spring gaps and admits the first autumn fold only",()=>{
 const spring=slots({...s,zone:"America/New_York",cadence:{kind:"daily",time:"02:30"}},Date.parse("2027-03-14"));
 expect(spring.skipped[0]).toContain("nonexistent");
 expect(spring.upcoming[0].utc).toBe("2027-03-15T06:30:00.000Z");
 const fall=slots({...s,zone:"America/New_York",cadence:{kind:"daily",time:"01:30"}},Date.parse("2027-11-07"));
 expect(fall.upcoming.slice(0,2).map(x=>x.utc)).toEqual(["2027-11-07T05:30:00.000Z","2027-11-08T06:30:00.000Z"]);
});
it("rejects malformed or excessive schedules",()=>{
 for(const x of [{zone:"wrong"},{expiry:s.start},{cadence:{kind:"interval",minutes:59}},{cadence:{kind:"daily",time:"25:00"}}])
 expect(schedule.safeParse({...s,...x}).success).toBe(false);
});
