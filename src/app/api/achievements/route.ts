import { getCurrentUserId } from "@/server/auth";
import { handleRoute } from "@/server/http";
import {
  ACHIEVEMENT_RANGES,
  getAchievements,
  type AchievementRange,
} from "@/server/services/achievements";

export async function GET(request: Request) {
  return handleRoute(async () => {
    const userId = await getCurrentUserId();
    const params = new URL(request.url).searchParams;
    const raw = params.get("range");
    const range: AchievementRange = ACHIEVEMENT_RANGES.includes(raw as AchievementRange)
      ? (raw as AchievementRange)
      : "week";
    return getAchievements(userId, range, params.get("anchor"));
  });
}
