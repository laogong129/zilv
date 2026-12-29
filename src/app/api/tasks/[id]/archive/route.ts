import { getCurrentUserId } from "@/server/auth";
import { handleRoute, requireIdempotencyKey } from "@/server/http";
import { runIdempotent } from "@/server/idempotency";
import { archiveTask } from "@/server/services/tasks";

export async function POST(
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
      endpoint: `POST /api/tasks/${id}/archive`,
      execute: (tx) => archiveTask(tx, userId, id),
    });
  });
}
