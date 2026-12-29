import { getCurrentUserId } from "@/server/auth";
import { handleRoute, readJson, requireIdempotencyKey } from "@/server/http";
import { runIdempotent } from "@/server/idempotency";
import { getSettings, updateSettings } from "@/server/services/settings";
import { settingsPatchSchema } from "@/shared/schemas";

export async function GET() {
  return handleRoute(async () => {
    const userId = await getCurrentUserId();
    return getSettings(userId);
  });
}

export async function PATCH(request: Request) {
  return handleRoute(async () => {
    const userId = await getCurrentUserId();
    const key = requireIdempotencyKey(request);
    const input = await readJson(request, settingsPatchSchema);

    return runIdempotent({
      key,
      userId,
      endpoint: "PATCH /api/settings",
      execute: (tx) => updateSettings(tx, userId, input),
    });
  });
}
