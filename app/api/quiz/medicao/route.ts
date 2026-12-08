import type { NextRequest } from "next/server";

import { criarLimiteDeTentativas, ipDoVisitante } from "@/lib/cadastro-lead";
import { cookieDaVarianteDoQuiz, encaminharMedicaoDoQuiz, medicaoQuizNoDominio, varianteDoQuiz } from "@/lib/funnel/quiz-medicao-servidor";

const cabeNoLimite = criarLimiteDeTentativas({ maximo: 120, janelaMs: 60_000 });

export function POST(pedido: NextRequest) {
  if (!medicaoQuizNoDominio(pedido.nextUrl.hostname)) {
    return new Response(null, { status: 503, headers: { "Cache-Control": "no-store" } });
  }

  const ip = ipDoVisitante(pedido.headers);
  if (ip && !cabeNoLimite(ip)) {
    return new Response(null, { status: 429, headers: { "Cache-Control": "no-store" } });
  }

  const variante = varianteDoQuiz(pedido.nextUrl.searchParams.get("variante"));
  return encaminharMedicaoDoQuiz(pedido, {
    segredo: process.env.QUIZ_LANDING_INGEST_SECRET,
    cookieSessao: pedido.cookies.get(cookieDaVarianteDoQuiz(variante))?.value,
    variante,
  });
}
