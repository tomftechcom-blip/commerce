// app/api/billing/checkout/route.ts
import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";

export async function POST(req: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { workspaceId, amountKzt, recurringConsent } = await req.json();
  if (!recurringConsent) {
    return NextResponse.json(
      { error: "Recurring consent is required" },
      { status: 400 }
    );
  }

  // Проверяем, что workspace принадлежит пользователю
  const workspace = await prisma.workspace.findFirst({
    where: { id: workspaceId, userId: session.user.id },
  });
  if (!workspace) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  // Сохраняем согласие на рекуррент ДО создания платежа
  await prisma.subscription.updateMany({
    where: { workspaceId },
    data: {
      recurringConsentAt: new Date(),
      recurringConsentIp:
        req.headers.get("x-forwarded-for") ??
        req.headers.get("x-real-ip") ??
        undefined,
    },
  });

  // 1. Получаем OAuth-токен Halyk
  const tokenRes = await fetch(
    `${process.env.HALYK_OAUTH_URL}/oauth2/token`,
    {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        grant_type: "client_credentials",
        client_id: process.env.HALYK_CLIENT_ID!,
        client_secret: process.env.HALYK_CLIENT_SECRET!,
        scope: "payment",
      }),
    }
  );
  const { access_token } = await tokenRes.json();

  // 2. Создаём invoice
  const invoiceId = Date.now().toString().slice(-12);
  const paymentRes = await fetch(
    `${process.env.HALYK_API_URL}/invoice`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${access_token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        invoiceId,
        amount: amountKzt,
        currency: "KZT",
        terminal: process.env.HALYK_TERMINAL_ID,
        postLink: `${process.env.BASE_URL}/api/webhooks/halyk`,
        failurePostLink: `${process.env.BASE_URL}/billing?status=fail`,
        isRecurrent: true,
        autoPaymentFrequency: "MONTHLY",
      }),
    }
  );
  const invoice = await paymentRes.json();

  // Сохраняем pending-подписку с invoiceId
  await prisma.subscription.create({
    data: {
      workspaceId,
      status: "pending",
      amountKzt,
      providerRef: invoiceId,
    },
  });

  return NextResponse.json({
    invoiceId,
    paymentUrl: invoice.paymentUrl ?? invoice.url,
  });
}
