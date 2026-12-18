// app/api/cron/sync/route.ts
import { NextResponse } from "next/server";
import * as Sentry from "@sentry/nextjs";
import { prisma } from "@/lib/db";
import { getAdapter } from "@/lib/platforms/registry";
import { decrypt } from "@/lib/crypto";

export async function POST(req: Request) {
  const secret = req.headers.get("Authorization")?.replace("Bearer ", "");
  if (secret !== process.env.CRON_SECRET) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const workspaces = await prisma.workspace.findMany({
    where: { status: "active" },
    include: { stores: { where: { status: "active" } } },
  });

  const results = [];

  for (const ws of workspaces) {
    let adapter;
    try {
      adapter = getAdapter(ws.platform);
    } catch {
      results.push({ workspaceId: ws.id, status: "skip", reason: "no_adapter" });
      continue;
    }

    for (const store of ws.stores) {
      try {
        const token = decrypt(store.credentialsEnc);
        const range = {
          from: new Date(Date.now() - 2 * 3600_000),
          to: new Date(),
        };

        const sales = await adapter.fetchSales(token, range);
        for (const sale of sales) {
          await prisma.wbSale.upsert({
            where: {
              storeId_date: { storeId: store.id, date: sale.date },
            },
            create: {
              storeId: store.id,
              date: sale.date,
              salesAmount: sale.revenue,
              ordersCount: sale.orders,
            },
            update: {
              salesAmount: sale.revenue,
              ordersCount: sale.orders,
            },
          });
        }

        // Товары обновляем раз в сутки (в 03:00 UTC), чтобы экономить лимиты
        if (new Date().getUTCHours() === 3) {
          const products = await adapter.fetchProducts(token);
          for (const p of products) {
            await prisma.wbProduct.upsert({
              where: {
                storeId_nmId: { storeId: store.id, nmId: Number(p.externalId) },
              },
              create: {
                storeId: store.id,
                nmId: Number(p.externalId),
                name: p.name,
                vendorCode: p.vendorCode,
                brand: p.brand,
              },
              update: { name: p.name, vendorCode: p.vendorCode, brand: p.brand },
            });
          }
        }

        results.push({
          storeId: store.id,
          platform: ws.platform,
          status: "ok",
          count: sales.length,
        });
      } catch (err) {
        Sentry.captureException(err, {
          tags: { job: "cron_sync", platform: ws.platform },
          extra: { workspaceId: ws.id, storeId: store.id },
        });
        results.push({
          storeId: store.id,
          platform: ws.platform,
          status: "error",
          message: (err as Error).message,
        });
      }
    }
  }

  return NextResponse.json({ results });
}
