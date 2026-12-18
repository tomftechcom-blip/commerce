// lib/platforms/engine.ts
import { prisma } from "@/lib/db";
import { getAdapter } from "./registry";
import { decrypt } from "@/lib/crypto";

export interface DateRange {
  from: Date;
  to: Date;
}

export async function getPlatformSummaries(userId: string, range: DateRange) {
  const workspaces = await prisma.workspace.findMany({
    where: { userId, status: { not: "deleted" } },
    include: {
      stores: { where: { status: "active" } },
      expenses: { where: { date: { gte: range.from, lte: range.to } } },
    },
  });

  const summaries = [];
  for (const ws of workspaces) {
    let revenue = 0;
    let orders = 0;

    try {
      const adapter = getAdapter(ws.platform);
      for (const store of ws.stores) {
        const token = decrypt(store.credentialsEnc);
        const sales = await adapter.fetchSales(token, range);
        revenue += sales.reduce((s, x) => s + x.revenue, 0);
        orders += sales.reduce((s, x) => s + x.orders, 0);
      }
    } catch {
      // пропускаем workspace с ошибкой, чтобы не ломать обзор
    }

    const expenses = ws.expenses.reduce((s, e) => s + e.amount, 0);
    summaries.push({
      workspaceId: ws.id,
      platform: ws.platform,
      name: ws.name,
      revenue,
      orders,
      expenses,
      margin: revenue - expenses,
    });
  }
  return summaries;
}

export async function getPlatformDetail(
  userId: string,
  platform: string,
  range: DateRange
) {
  const workspace = await prisma.workspace.findFirst({
    where: { userId, platform, status: { not: "deleted" } },
  });
  if (!workspace) return null;

  const adapter = getAdapter(platform);
  const store = await prisma.store.findFirst({
    where: { workspaceId: workspace.id, status: "active" },
  });
  if (!store) return { workspace, products: [] };

  const token = decrypt(store.credentialsEnc);
  const products = await adapter.fetchProducts(token);

  return { workspace, products };
}
