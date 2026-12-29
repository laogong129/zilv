"use client";

import { ReceiptText } from "lucide-react";
import Link from "next/link";
import { PageHeader } from "@/components/page-header";
import { buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";

export default function OrdersPage() {
  return (
    <div className="animate-rise space-y-4">
      <PageHeader title="兑换记录" subtitle="下单、冷静期与撤销都会在这里留痕" />

      <Card className="flex flex-col items-center justify-center px-6 py-12 text-center">
        <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-subtle text-muted2">
          <ReceiptText className="h-6 w-6" />
        </div>
        <p className="mt-4 font-medium text-ink">暂时还没有兑换记录</p>
        <Link href="/shop" className={cn(buttonVariants(), "mt-5")}>
          去奖励商店
        </Link>
      </Card>
    </div>
  );
}
