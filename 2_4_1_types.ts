// lib/platforms/types.ts
export interface DateRange {
  from: Date;
  to: Date;
}

export interface NormalizedProduct {
  externalId: string; // nmId для WB
  name: string;
  vendorCode?: string;
  brand?: string;
}

export interface NormalizedSale {
  date: Date;
  revenue: number;
  orders: number;
}

export interface NormalizedProductStats {
  externalId: string;
  date: Date;
  revenue: number;
  orders: number;
  views: number;
  clicks: number;
  addToCart: number;
}

export interface MarketplaceAdapter {
  readonly platform: string;
  validateCredentials(credentials: string): Promise<boolean>;
  fetchSales(credentials: string, range: DateRange): Promise<NormalizedSale[]>;
  fetchProducts(credentials: string): Promise<NormalizedProduct[]>;
  fetchProductStats(
    credentials: string,
    externalId: string,
    range: DateRange
  ): Promise<NormalizedProductStats[]>;
}
