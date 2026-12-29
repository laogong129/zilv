import { getCurrentUserId } from "@/server/auth";
import { handleRoute, requireIdempotencyKey } from "@/server/http";
import { runIdempotent } from "@/server/idempotency";
import { undoCheckin } from "@/server/services/checkins";

export async function DELETE(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  return handleRoute(async () => {
    const userId = await getCurrentUserId();
    const key = requireIdempotencyKey(request);
    const { id } = await context.params;

    return runIdempotent({
      key,
      userId,
      endpoint: `DELETE /api/checkins/${id}`,
      execute: (tx) => undoCheckin(tx, userId, id),
    });
  });
}
