import { getCurrentUserId } from "@/server/auth";
import { handleRoute } from "@/server/http";
import { listCheckinRecords } from "@/server/services/records";

export async function GET() {
  return handleRoute(async () => {
    const userId = await getCurrentUserId();
    return listCheckinRecords(userId);
  });
}
