import { env } from "cloudflare:workers";
import { error } from "@/lib/database";

const encoder=new TextEncoder();
const cookieName="sabor_admin_session";

function accessCode(request:Request){
  if(env.ADMIN_ACCESS_CODE)return env.ADMIN_ACCESS_CODE;
  const host=new URL(request.url).hostname;
  return host==="127.0.0.1"||host==="localhost"?"local-demo":null;
}

async function sessionToken(secret:string){
  const key=await crypto.subtle.importKey("raw",encoder.encode(secret),{name:"HMAC",hash:"SHA-256"},false,["sign"]);
  const signature=await crypto.subtle.sign("HMAC",key,encoder.encode("sabor-da-casa-admin-device"));
  return [...new Uint8Array(signature)].map(byte=>byte.toString(16).padStart(2,"0")).join("");
}

function readCookie(request:Request){
  const source=request.headers.get("cookie")||"";
  return source.split(";").map(part=>part.trim().split("=")).find(([name])=>name===cookieName)?.[1]||null;
}

export async function guardAdmin(request:Request){
  const secret=accessCode(request);
  if(!secret)return error("Configure ADMIN_ACCESS_CODE antes de publicar.",503);
  const received=readCookie(request),expected=await sessionToken(secret);
  return received===expected?null:error("Este dispositivo ainda não foi ativado.",401);
}

export async function activateAdmin(request:Request,code:string){
  const secret=accessCode(request);
  if(!secret)return error("A ativação administrativa ainda não foi configurada.",503);
  if(code!==secret)return error("Código de ativação incorreto.",401);
  const token=await sessionToken(secret),secure=new URL(request.url).protocol==="https:"?"; Secure":"";
  return new Response(JSON.stringify({ok:true}),{headers:{"content-type":"application/json; charset=utf-8","set-cookie":`${cookieName}=${token}; Path=/; HttpOnly; SameSite=Strict; Max-Age=31536000${secure}`}});
}
