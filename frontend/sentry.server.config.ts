import * as Sentry from "@sentry/nextjs";

Sentry.init({
  dsn: process.env.NEXT_PUBLIC_SENTRY_DSN,
  environment: process.env.NEXT_PUBLIC_SENTRY_ENVIRONMENT || process.env.NODE_ENV,
  tracesSampleRate: 0.1,
  // Spans de query do Prisma dentro de cada transação: permite ver o tempo de
  // banco por endpoint e correlacionar com pg_stat_statements. As queries já
  // vêm normalizadas (literais viram parâmetros), sem PII. Na v11 a integração
  // funciona out of the box (instala o helper via globalThis; Prisma 6/7/8),
  // sem passar mais um PrismaInstrumentation.
  integrations: [
    Sentry.prismaIntegration(),
  ],
  debug: false,
  beforeSend(event) {
    if (event.request) {
      if (event.request.headers) {
        delete event.request.headers["authorization"];
        delete event.request.headers["cookie"];
        delete event.request.headers["set-cookie"];
      }
      event.request.cookies = undefined;
      event.request.data = undefined;
    }
    if (event.user) {
      event.user = { id: event.user.id };
    }
    return event;
  },
});
