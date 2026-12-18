// lib/platforms/adapters/fake/index.ts
import {
  MarketplaceAdapter,
  DateRange,
  NormalizedProduct,
  NormalizedSale,
  NormalizedProductStats,
} from "@/lib/platforms/types";

export class FakeAdapter implements MarketplaceAdapter {
  readonly platform = "fake";

  async validateCredentials() {
    return true;
  }

  async fetchSales(_t: string, range: DateRange): Promise<NormalizedSale[]> {
    const days = Math.ceil(
      (range.to.getTime() - range.from.getTime()) / 86400_000
    );
    return Array.from({ length: days }, (_, i) => ({
      date: new Date(range.from.getTime() + i * 86400_000),
      revenue: Math.floor(Math.random() * 100000),
      orders: Math.floor(Math.random() * 50),
    }));
  }

  async fetchProducts(): Promise<NormalizedProduct[]> {
    return [
      { externalId: "1", name: "Фейковый товар A", vendorCode: "FAKE-A" },
      { externalId: "2", name: "Фейковый товар B", vendorCode: "FAKE-B" },
    ];
  }

  async fetchProductStats(
    _t: string,
    externalId: string,
    range: DateRange
  ): Promise<NormalizedProductStats[]> {
    return Array.from({ length: 7 }, (_, i) => ({
      externalId,
      date: new Date(range.from.getTime() + i * 86400_000),
      revenue: Math.floor(Math.random() * 20000),
      orders: Math.floor(Math.random() * 20),
      views: Math.floor(Math.random() * 500),
      clicks: Math.floor(Math.random() * 100),
      addToCart: Math.floor(Math.random() * 30),
    }));
  }
}
