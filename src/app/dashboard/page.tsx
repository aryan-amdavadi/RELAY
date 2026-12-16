import {headers} from "next/headers";
import {redirect} from "next/navigation";
import {identity} from "@/server/auth";
export default async function Page(){
  if(!await identity(await headers()))redirect("/sign-in");
  return <main className="wrap"><h1>Signed in</h1><a href="/">Return to guest workspace</a></main>;
}
