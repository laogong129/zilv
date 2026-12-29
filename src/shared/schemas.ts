import { z } from "zod";

const datePattern = /^\d{4}-\d{2}-\d{2}$/;
const timePattern = /^([01]\d|2[0-3]):[0-5]\d$/;
const uuid = z.string().uuid("ID 格式不正确");

export const checkinInputSchema = z.object({
  taskId: uuid,
  /** 时长/数值型任务本次记录的数值 */
  value: z.number().int("数值需为整数").min(1, "数值至少为 1").max(100000).optional(),
});

const weekdaysSchema = z
  .array(z.number().int().min(0).max(6))
  .min(1, "至少选择一天")
  .max(7)
  .transform((days) => [...new Set(days)].sort((a, b) => a - b));

const taskFieldsSchema = z.object({
  name: z.string().trim().min(1, "请输入任务名称").max(30, "任务名称不超过 30 字"),
  iconEmoji: z.string().trim().min(1, "请选择图标").max(16, "图标过长").optional(),
  iconBg: z
    .string()
    .regex(/^#[0-9a-fA-F]{6}$/, "底色需为 #RRGGBB 格式")
    .optional(),
  type: z.enum(["boolean", "count", "duration", "value"]),
  direction: z.enum(["earn", "deduct"]).optional(),
  category: z.string().trim().max(12, "分类不超过 12 字").optional(),
  periodGoal: z.number().int().min(1).max(31).optional(),
  remindAt: z.string().regex(timePattern, "提醒时间格式应为 HH:mm").optional(),
  intervalRemind: z.boolean().optional(),
  targetValue: z.number().int("目标次数需为整数").min(1, "目标次数至少为 1").max(20, "目标次数不超过 20").optional(),
  unit: z.string().trim().min(1, "请输入单位").max(6, "单位不超过 6 字"),
  pointsPerHit: z.number().int("积分需为整数").min(1, "单次积分至少为 1").max(10, "单次积分不超过 10"),
  activeWeekdays: weekdaysSchema,
  startDate: z.string().regex(datePattern, "开始日期格式应为 YYYY-MM-DD").optional(),
});

export const createTaskSchema = taskFieldsSchema;
export const updateTaskSchema = taskFieldsSchema.partial().omit({ type: true });

export const settingsPatchSchema = z.object({
  dayBoundaryTime: z.string().regex(timePattern, "日界格式应为 HH:mm").optional(),
  timezone: z.string().trim().min(1).max(64).optional(),
  dailyCap: z.number().int().min(1, "每日上限至少为 1").max(100, "每日上限不超过 100").optional(),
  taskCap: z.number().int().min(1, "单任务上限至少为 1").max(20, "单任务上限不超过 20").optional(),
});

export type CreateTaskInput = z.infer<typeof createTaskSchema>;
export type UpdateTaskInput = z.infer<typeof updateTaskSchema>;
export type SettingsPatch = z.infer<typeof settingsPatchSchema>;
