import { getCurrentUserId } from "@/server/auth";
import { handleRoute, readJson, requireIdempotencyKey } from "@/server/http";
import { runIdempotent } from "@/server/idempotency";
import { createCheckin } from "@/server/services/checkins";
import { checkinInputSchema } from "@/shared/schemas";

export async function POST(request: Request) {
  return handleRoute(async () => {
    const userId = await getCurrentUserId();
    const key = requireIdempotencyKey(request);
    const input = await readJson(request, checkinInputSchema);

    return runIdempotent({
      key,
      userId,
      endpoint: "POST /api/checkins",
      execute: (tx) => createCheckin(tx, userId, input.taskId, { value: input.value }),
    });
  });
}
