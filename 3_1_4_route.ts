// app/api/webhooks/halyk/route.ts
import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";

export async function POST(req: Request) {
  const body = await req.text();

  // ─── ПРОВЕРКА ПОДПИСИ (обязательна в production) ───────────
  // Halyk отправляет XML с подписью <bank_sign type="RSA/">.
  // Вам нужно извлечь подписанную часть и проверить её публичным ключом банка.
  // Для тестового режима достаточно проверить reasonCode и secret_hash.

  const xml = new DOMParser().parseFromString(body, "text/xml");
  const reasonCode = xml.querySelector("reasonCode")?.textContent;
  const invoiceId = xml.querySelector("invoiceId")?.textContent;
  const secretHash = xml.querySelector("secret_hash")?.textContent;

  if (!invoiceId) {
    return NextResponse.json({ error: "Missing invoiceId" }, { status: 400 });
  }

  // Проверка secret_hash (в тестовом режиме)
  if (process.env.HALYK_ENV === "test" && secretHash !== process.env.HALYK_SECRET_HASH) {
    return NextResponse.json({ error: "Invalid secret hash" }, { status: 403 });
  }

  if (reasonCode === "0") {
    // Успешная оплата
    const sub = await prisma.subscription.findFirst({
      where: { providerRef: invoiceId, status: "pending" },
    });

    if (sub) {
      // Идемпотентность: проверяем, не обработан ли уже
      await prisma.subscription.update({
        where: { id: sub.id },
        data: {
          status: "active",
          nextChargeAt: new Date(Date.now() + 30 * 86400_000),
        },
      });
    }
  }

  return NextResponse.json({ ok: true });
}
