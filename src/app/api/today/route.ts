import { getCurrentUserId } from "@/server/auth";
import { handleRoute } from "@/server/http";
import { getTodayOverview, RANGE_KEYS, type RangeKey } from "@/server/services/today";

export async function GET(request: Request) {
  return handleRoute(async () => {
    const userId = await getCurrentUserId();
    const raw = new URL(request.url).searchParams.get("range");
    const range: RangeKey = RANGE_KEYS.includes(raw as RangeKey)
      ? (raw as RangeKey)
      : "today";
    return getTodayOverview(userId, range);
  });
}
