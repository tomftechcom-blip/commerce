// app/(dashboard)/page.tsx
import { auth } from "@/lib/auth";
import { getPlatformSummaries } from "@/lib/platforms/engine";

export default async function OverviewPage() {
  const session = await auth();
  if (!session?.user?.id) return null;

  const summaries = await getPlatformSummaries(session.user.id, {
    from: new Date(Date.now() - 30 * 86400_000),
    to: new Date(),
  });

  return (
    <div className="p-8">
      <h1 className="text-2xl font-bold">Обзор платформ</h1>
      <div className="mt-6 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {summaries.map((s) => (
          <a
            key={s.workspaceId}
            href={`/platform/${s.platform}`}
            className="border rounded-xl p-4 hover:shadow-md transition-shadow"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold capitalize">{s.platform}</h2>
              <span className="text-sm text-gray-500">{s.name}</span>
            </div>
            <div className="mt-4 space-y-1">
              <p className="text-sm text-gray-500">Выручка: {s.revenue.toLocaleString("ru-RU")} ₸</p>
              <p className="text-sm text-gray-500">Заказы: {s.orders}</p>
              <p className="text-sm text-gray-500">Расходы: {s.expenses.toLocaleString("ru-RU")} ₸</p>
              <p className="text-lg font-bold">Маржа: {s.margin.toLocaleString("ru-RU")} ₸</p>
            </div>
          </a>
        ))}
      </div>
    </div>
  );
}
