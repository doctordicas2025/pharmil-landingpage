// =============================================================
// Pharmil Landing Page — Next.js 16 Proxy (Funnel Traffic Routing)
//
// /avaliacao redireciona à institucional quando a URL vem sem utm_source.
// /vip mantém as regras de atribuição e encaminhamento do convite.
// Em acessos com atribuição, o cookie first-party dura 7 dias.
// =============================================================

import { NextResponse, type NextRequest } from "next/server";

import {
  DURACAO_SESSAO_QUIZ,
  classificarOrigemDoQuiz,
  cookieDaVarianteDoQuiz,
  emitirSessaoDoQuiz,
  lerSessaoDoQuiz,
  medicaoQuizNoDominio,
  varianteDoQuiz,
} from "@/lib/funnel/quiz-medicao-servidor";

import {
  ATTRIBUTION_COOKIE_MAX_AGE_SECONDS,
  ATTRIBUTION_COOKIE_NAME,
  evaluateFunnelRoute,
} from "@/lib/funnel/traffic-routing";

function applyAttributionCookie(response: NextResponse, serializedCookie: string) {
  response.cookies.set(ATTRIBUTION_COOKIE_NAME, serializedCookie, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: ATTRIBUTION_COOKIE_MAX_AGE_SECONDS,
  });
}

function prepararSessaoDoQuiz(request: NextRequest, response: NextResponse, utmSource?: string) {
  if (request.method !== "GET" || request.nextUrl.pathname !== "/avaliacao"
    || !medicaoQuizNoDominio(request.nextUrl.hostname)) return;

  const segredo = process.env.QUIZ_LANDING_INGEST_SECRET?.trim();
  if (!segredo || segredo.length < 32) return;

  const origem = classificarOrigemDoQuiz(utmSource);
  const variante = varianteDoQuiz(request.nextUrl.searchParams.get("variante"));
  const nomeDoCookie = cookieDaVarianteDoQuiz(variante);
  const atual = lerSessaoDoQuiz(request.cookies.get(nomeDoCookie)?.value, segredo);
  if (atual?.origem === origem && (atual.variante ?? "controle") === variante) return;

  response.cookies.set(nomeDoCookie, emitirSessaoDoQuiz(origem, segredo, undefined, undefined, variante), {
    httpOnly: true,
    sameSite: "lax",
    secure: true,
    path: "/",
    maxAge: DURACAO_SESSAO_QUIZ,
  });
}

export function proxy(request: NextRequest) {
  const strictAttribution = process.env.FUNNEL_STRICT_ROUTING !== "0";

  const decision = evaluateFunnelRoute({
    pathname: request.nextUrl.pathname,
    searchParams: request.nextUrl.searchParams,
    userAgent: request.headers.get("user-agent"),
    asNumber: request.headers.get("x-vercel-ip-as-number"),
    existingCookieRaw: request.cookies.get(ATTRIBUTION_COOKIE_NAME)?.value,
    strictAttribution,
    vipGroupUrl: process.env.NEXT_PUBLIC_WHATSAPP_VIP_GROUP_URL,
  });

  if (decision.action === "rewrite") {
    const url = request.nextUrl.clone();
    url.pathname = decision.destination;
    url.search = "";
    const response = NextResponse.rewrite(url);
    response.headers.set("cache-control", "no-store");
    response.headers.set("x-pharmil-route-reason", decision.reason);
    return response;
  }

  if (decision.action === "redirect") {
    const response = NextResponse.redirect(new URL(decision.destination, request.url), 307);
    response.headers.set("cache-control", "no-store");
    response.headers.set("x-pharmil-route-reason", decision.reason);
    if (decision.reason === "vip_mobile_direct") {
      applyAttributionCookie(response, decision.serializedCookie);
    }
    return response;
  }

  const response = NextResponse.next();

  if (decision.action === "allow") {
    applyAttributionCookie(response, decision.serializedCookie);
    prepararSessaoDoQuiz(request, response, decision.attribution.utm_source);
  }

  return response;
}

export const config = {
  matcher: ["/avaliacao", "/avaliacao/:path*", "/vip", "/vip/:path*"],
};
