import type { NextRequest } from "next/server";

import { criarLimiteDeTentativas, ipDoVisitante } from "@/lib/cadastro-lead";
import { encaminharMedicaoDoQuiz } from "@/lib/funnel/quiz-medicao-servidor";
import { ATTRIBUTION_COOKIE_NAME, parseAttributionCookie } from "@/lib/funnel/traffic-routing";

const cabeNoLimite = criarLimiteDeTentativas({ maximo: 120, janelaMs: 60_000 });

export function POST(pedido: NextRequest) {
  const ip = ipDoVisitante(pedido.headers);
  if (ip && !cabeNoLimite(ip)) {
    return new Response(null, { status: 429, headers: { "Cache-Control": "no-store" } });
  }

  const atribuicao = parseAttributionCookie(pedido.cookies.get(ATTRIBUTION_COOKIE_NAME)?.value);
  return encaminharMedicaoDoQuiz(pedido, {
    segredo: process.env.QUIZ_LANDING_INGEST_SECRET,
    origemDoCookie: atribuicao?.utm_source,
  });
}
