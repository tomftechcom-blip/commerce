// lib/platforms/adapters/wb/client.ts
const WB_BASE = "https://seller-analytics-api.wildberries.ru";
const MIN_INTERVAL_MS = 200; // рекомендация WB

let lastRequest = 0;

export async function wbFetch(path: string, token: string, options?: RequestInit) {
  // соблюдаем минимальный интервал между запросами
  const now = Date.now();
  const wait = Math.max(0, MIN_INTERVAL_MS - (now - lastRequest));
  if (wait > 0) await new Promise((r) => setTimeout(r, wait));
  lastRequest = Date.now();

  const res = await fetch(`${WB_BASE}${path}`, {
    ...options,
    headers: {
      Authorization: token,
      "Content-Type": "application/json",
      ...options?.headers,
    },
  });

  if (res.status === 429) {
    const retryAfter = Number(res.headers.get("X-Ratelimit-Retry") ?? 60);
    await new Promise((r) => setTimeout(r, retryAfter * 1000));
    return wbFetch(path, token, options); // retry
  }

  if (res.status === 409) {
    throw new Error("WB PENALTY: token bucket depleted. Stopping requests.");
  }

  if (!res.ok) {
    throw new Error(`WB API ${res.status}: ${await res.text()}`);
  }

  return res.json();
}
