import { getCurrentUserId } from "@/server/auth";
import { handleRoute } from "@/server/http";
import { getTodayOverview } from "@/server/services/today";

export async function GET() {
  return handleRoute(async () => {
    const userId = await getCurrentUserId();
    const overview = await getTodayOverview(userId);
    return {
      available: overview.balance.available,
      debt: overview.balance.debt,
      todayEarned: overview.todayEarned,
      businessDate: overview.businessDate,
      nearestReward: overview.nearestReward,
    };
  });
}
