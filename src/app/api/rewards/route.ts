import { getCurrentUserId } from "@/server/auth";
import { handleRoute } from "@/server/http";
import { listListedRewards } from "@/server/services/rewards";

export async function GET() {
  return handleRoute(async () => {
    const userId = await getCurrentUserId();
    return listListedRewards(userId);
  });
}
