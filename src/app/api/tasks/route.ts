import { getCurrentUserId } from "@/server/auth";
import { handleRoute, readJson, requireIdempotencyKey } from "@/server/http";
import { runIdempotent } from "@/server/idempotency";
import { createTask, listTasks } from "@/server/services/tasks";
import { createTaskSchema } from "@/shared/schemas";

export async function GET() {
  return handleRoute(async () => {
    const userId = await getCurrentUserId();
    return listTasks(userId);
  });
}

export async function POST(request: Request) {
  return handleRoute(async () => {
    const userId = await getCurrentUserId();
    const key = requireIdempotencyKey(request);
    const input = await readJson(request, createTaskSchema);

    return runIdempotent({
      key,
      userId,
      endpoint: "POST /api/tasks",
      execute: (tx) => createTask(tx, userId, input),
    });
  });
}
