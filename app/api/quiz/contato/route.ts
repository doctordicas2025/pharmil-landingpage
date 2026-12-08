import type { NextRequest } from "next/server";

import { criarLimiteDeTentativas, ipDoVisitante } from "@/lib/cadastro-lead";
import { cookieDaVarianteDoQuiz, encaminharContatoDoQuiz, medicaoQuizNoDominio, varianteDoQuiz } from "@/lib/funnel/quiz-medicao-servidor";

const podeRegistrar = criarLimiteDeTentativas({ maximo: 6, janelaMs: 10 * 60_000 });
const headers = { "Cache-Control": "no-store" };

export function POST(pedido: NextRequest) {
  if (!medicaoQuizNoDominio(pedido.nextUrl.hostname)) return new Response(null, { status: 503, headers });
  if (pedido.headers.get("origin") !== pedido.nextUrl.origin) return new Response(null, { status: 403, headers });
  if (!podeRegistrar(ipDoVisitante(pedido.headers) ?? "desconhecido")) return new Response(null, { status: 429, headers });

  const variante = varianteDoQuiz(pedido.nextUrl.searchParams.get("variante"));
  return encaminharContatoDoQuiz(pedido, {
    segredo: process.env.QUIZ_LANDING_INGEST_SECRET,
    cookieSessao: pedido.cookies.get(cookieDaVarianteDoQuiz(variante))?.value,
    variante,
  });
}
