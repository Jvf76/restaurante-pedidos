import { json } from "@/lib/database";
import { guardAdmin } from "@/lib/admin-auth";
import { whatsappConfiguration } from "@/lib/whatsapp";

export async function GET(request:Request){const denied=await guardAdmin(request);if(denied)return denied;return json(whatsappConfiguration())}
