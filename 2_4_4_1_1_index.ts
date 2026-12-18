// lib/platforms/adapters/wb/index.ts
import {
  MarketplaceAdapter,
  DateRange,
  NormalizedProduct,
  NormalizedSale,
  NormalizedProductStats,
} from "@/lib/platforms/types";
import { wbFetch } from "./client";

export class WbAdapter implements MarketplaceAdapter {
  readonly platform = "wb";

  async validateCredentials(token: string): Promise<boolean> {
    try {
      await wbFetch(
        `/api/v1/supplier/sales?dateFrom=${new Date(Date.now() - 86400_000).toISOString()}`,
        token
      );
      return true;
    } catch {
      return false;
    }
  }

  async fetchSales(token: string, range: DateRange): Promise<NormalizedSale[]> {
    const data = await wbFetch(
      `/api/v1/supplier/sales?dateFrom=${range.from.toISOString()}&dateTo=${range.to.toISOString()}`,
      token
    );

    // агрегируем по дням
    const byDate = new Map<string, { revenue: number; orders: number }>();
    for (const sale of data as any[]) {
      const key = new Date(sale.date).toISOString().slice(0, 10);
      const prev = byDate.get(key) ?? { revenue: 0, orders: 0 };
      prev.revenue += sale.priceWithDisc ?? 0;
      prev.orders += 1;
      byDate.set(key, prev);
    }

    return Array.from(byDate.entries()).map(([date, v]) => ({
      date: new Date(date),
      revenue: v.revenue,
      orders: v.orders,
    }));
  }

  async fetchProducts(token: string): Promise<NormalizedProduct[]> {
    // эндпоинт карточек товаров (пример; уточните актуальный путь в документации WB)
    const data = await wbFetch(`/api/v2/nm-report/detail`, token, {
      method: "POST",
      body: JSON.stringify({}),
    });

    const cards = (data as any)?.data?.cards ?? [];
    return cards.map((c: any) => ({
      externalId: String(c.nmID),
      name: c.name ?? "",
      vendorCode: c.vendorCode,
      brand: c.brandName,
    }));
  }

  async fetchProductStats(
    token: string,
    externalId: string,
    range: DateRange
  ): Promise<NormalizedProductStats[]> {
    const data = await wbFetch(
      `/api/v2/nm-report/detail/history`,
      token,
      {
        method: "POST",
        body: JSON.stringify({
          nmID: Number(externalId),
          begin: range.from.toISOString().slice(0, 10),
          end: range.to.toISOString().slice(0, 10),
        }),
      }
    );

    const history = (data as any)?.data ?? [];
    return history.map((h: any) => ({
      externalId,
      date: new Date(h.date),
      revenue: h.statistic?.selected?.orderSum ?? 0,
      orders: h.statistic?.selected?.orderCount ?? 0,
      views: h.statistic?.selected?.openCount ?? 0,
      clicks: h.statistic?.selected?.clickCount ?? 0,
      addToCart: h.statistic?.selected?.addToCartCount ?? 0,
    }));
  }
}
