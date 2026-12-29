import { getCurrentUserId } from "@/server/auth";
import { handleRoute } from "@/server/http";
import { listLedger } from "@/server/services/ledger";

export async function GET(request: Request) {
  return handleRoute(async () => {
    const userId = await getCurrentUserId();
    const limitParam = Number(new URL(request.url).searchParams.get("limit") ?? "50");
    const limit = Number.isFinite(limitParam) ? limitParam : 50;
    return listLedger(userId, limit);
  });
}
