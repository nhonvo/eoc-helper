import { requireStudioAuth } from "@/lib/bridge-security";
import { NextResponse } from "next/server";
import { listManagedConfigs } from "@/lib/configs";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const denied = requireStudioAuth(request);
  if (denied) return denied;
  const configs = await listManagedConfigs();
  return NextResponse.json({ configs });
}
