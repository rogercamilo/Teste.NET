import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { enviarLembretesTrial } from "@/lib/trial-reminder";
import { logAction, getClientIp, logError } from "@/lib/audit-log";
import { limiters } from "@/lib/rate-limit";

export async function POST(request: Request) {
  const session = await auth();
  const user = session?.user;
  if (!user) return NextResponse.json({ error: "Não autenticado" }, { status: 401 });
  if (user.role !== "super_admin") return NextResponse.json({ error: "Acesso negado" }, { status: 403 });

  const rl = await limiters.superAdminTrialReminder(user.id ?? "unknown");
  if (!rl.allowed) return NextResponse.json({ error: "Muitas requisições. Tente novamente em breve." }, { status: 429 });

  try {
    const summary = await enviarLembretesTrial();

    await logAction(
      "trial_reminder_sent",
      user.id,
      getClientIp(request),
      { ...summary },
      user.organizacaoId ?? undefined,
    );

    return NextResponse.json(summary);
  } catch (err) {
    logError("super-admin/trial-reminder POST", err);
    return NextResponse.json({ error: "Falha ao enviar lembretes" }, { status: 500 });
  }
}
