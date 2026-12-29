import { getCurrentUserId } from "@/server/auth";
import { handleRoute, readJson, requireIdempotencyKey } from "@/server/http";
import { runIdempotent } from "@/server/idempotency";
import { updateTask } from "@/server/services/tasks";
import { updateTaskSchema } from "@/shared/schemas";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  return handleRoute(async () => {
    const userId = await getCurrentUserId();
    const key = requireIdempotencyKey(request);
    const { id } = await context.params;
    const input = await readJson(request, updateTaskSchema);

    return runIdempotent({
      key,
      userId,
      endpoint: `PATCH /api/tasks/${id}`,
      execute: (tx) => updateTask(tx, userId, id, input),
    });
  });
}
