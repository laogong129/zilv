"use client";

import { useQuery } from "@tanstack/react-query";
import { Coins, Gift, Lock } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { apiRequest } from "@/lib/api";
import { cn } from "@/lib/utils";
import type { RewardView, TodayOverview } from "@/shared/types";

export default function ShopPage() {
  const rewardsQuery = useQuery({
    queryKey: ["rewards"],
    queryFn: () => apiRequest<RewardView[]>("/api/rewards"),
  });
  const todayQuery = useQuery({
    queryKey: ["today"],
    queryFn: () => apiRequest<TodayOverview>("/api/today"),
  });

  const rewards = rewardsQuery.data ?? [];
  const available = todayQuery.data?.balance.available ?? 0;
  const debt = todayQuery.data?.balance.debt ?? 0;

  return (
    <div className="animate-rise space-y-4">
      <PageHeader
        title="奖励商店"
        subtitle="想买但舍不得买的东西，交给积分来兑现"
        aside={
          <span className="mb-1 inline-flex shrink-0 items-center gap-1.5 rounded-full border border-amber-200 bg-warn-soft px-3 py-1 text-sm font-medium tabular-nums text-amber-700">
            <Coins className="h-4 w-4" />
            可用 {available} 分
          </span>
        }
      />

      <div className="flex items-center gap-2 rounded-xl bg-subtle px-4 py-3 text-sm text-ink2">
        <Lock className="h-4 w-4 shrink-0 text-muted2" />
        兑换功能暂未开放
      </div>

      {debt > 0 && (
        <div className="flex items-center gap-2 rounded-xl bg-warn-soft px-4 py-3 text-sm text-amber-800">
          <Lock className="h-4 w-4 shrink-0" />
          当前有待归还 {debt} 分，还清前兑换入口保持关闭。
        </div>
      )}

      {rewardsQuery.isLoading ? (
        <div className="grid gap-3 sm:grid-cols-2">
          {[0, 1, 2].map((index) => (
            <div key={index} className="h-32 animate-pulse rounded-2xl bg-subtle2" />
          ))}
        </div>
      ) : rewardsQuery.isError ? (
        <Card className="p-6 text-center text-sm text-ink2">
          奖励加载失败：
          {rewardsQuery.error instanceof Error ? rewardsQuery.error.message : "未知错误"}
          <div className="mt-4">
            <Button variant="outline" onClick={() => void rewardsQuery.refetch()}>
              重试
            </Button>
          </div>
        </Card>
      ) : rewards.length === 0 ? (
        <Card className="p-8 text-center">
          <p className="text-3xl">🎁</p>
          <p className="mt-2 text-sm text-ink2">
            奖励货架还是空的，等你想好最想要的犒赏再来。
          </p>
        </Card>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2">
          {rewards.map((reward) => {
            const gap = Math.max(0, reward.price - available);
            const percent = Math.min(
              100,
              Math.round((available / reward.price) * 100),
            );
            const ready = gap === 0 && debt === 0;
            return (
              <Card key={reward.id} className="p-4">
                <div className="flex items-start gap-3">
                  <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-subtle to-subtle2 text-3xl">
                    {reward.image ?? <Gift className="h-6 w-6 text-muted2" />}
                  </div>
                  <div className="min-w-0 flex-1">
                    <h2 className="truncate font-semibold text-ink">
                      {reward.name}
                    </h2>
                    {reward.description && (
                      <p className="mt-0.5 line-clamp-2 text-sm leading-relaxed text-muted">
                        {reward.description}
                      </p>
                    )}
                  </div>
                </div>

                <div className="mt-4">
                  <div className="flex items-baseline justify-between gap-3">
                    <span className="flex items-baseline gap-1">
                      <Coins className="h-4 w-4 self-center text-warn" />
                      <span className="text-2xl font-extrabold tabular-nums text-ink">
                        {reward.price}
                      </span>
                      <span className="text-xs text-muted2">分</span>
                    </span>
                    <span
                      className={cn(
                        "text-xs tabular-nums",
                        ready ? "font-medium text-accent" : "text-muted",
                      )}
                    >
                      {ready ? "可以兑换啦 ✨" : `还差 ${gap} 分`}
                    </span>
                  </div>
                  <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-subtle">
                    <div
                      className={cn(
                        "h-full rounded-full transition-all duration-500",
                        ready ? "bg-accent" : "bg-amber-400",
                      )}
                      style={{ width: `${percent}%` }}
                    />
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
