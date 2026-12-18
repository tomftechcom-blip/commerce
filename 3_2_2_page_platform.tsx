// app/(dashboard)/platform/[platform]/page.tsx
import { notFound } from "next/navigation";
import { auth } from "@/lib/auth";
import { getPlatformDetail } from "@/lib/platforms/engine";

export default async function PlatformPage({
  params,
}: {
  params: { platform: string };
}) {
  const session = await auth();
  if (!session?.user?.id) return null;

  const detail = await getPlatformDetail(session.user.id, params.platform, {
    from: new Date(Date.now() - 30 * 86400_000),
    to: new Date(),
  });

  if (!detail) notFound();

  return (
    <div className="p-8">
      <h1 className="text-2xl font-bold capitalize">
        Платформа: {params.platform}
      </h1>
      <p className="text-gray-500 mt-1">Workspace: {detail.workspace.name}</p>

      <div className="mt-6">
        <h2 className="text-lg font-semibold mb-3">Товары</h2>
        {detail.products.length === 0 ? (
          <p className="text-gray-500">Нет данных о товарах. Запустите синхронизацию.</p>
        ) : (
          <table className="w-full border-collapse">
            <thead>
              <tr className="border-b">
                <th className="text-left p-2">Артикул</th>
                <th className="text-left p-2">Название</th>
                <th className="text-left p-2">Бренд</th>
              </tr>
            </thead>
            <tbody>
              {detail.products.map((p) => (
                <tr key={p.externalId} className="border-b hover:bg-gray-50">
                  <td className="p-2">{p.externalId}</td>
                  <td className="p-2">{p.name}</td>
                  <td className="p-2">{p.brand ?? "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
