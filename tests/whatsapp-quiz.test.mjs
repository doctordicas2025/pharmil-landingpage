import assert from "node:assert/strict";
import { test } from "node:test";

import { buildDirectWhatsAppUrl } from "../lib/funnel/quiz-config.ts";
import {
  buildWhatsAppQuizHref,
  WHATSAPP_QUIZ_STEPS,
} from "../lib/funnel/whatsapp-quiz.ts";

const officialUrl = buildDirectWhatsAppUrl();

test("o quiz tem objetivo, WhatsApp e prazo", () => {
  assert.deepEqual(WHATSAPP_QUIZ_STEPS.map((step) => step.id), [
    "objetivo", "whatsapp", "momento",
  ]);
});

test("a terceira resposta oferece a conversa com o resumo das escolhas", () => {
  const href = buildWhatsAppQuizHref(officialUrl, {
    objetivo: "perder_peso",
    momento: "proximos_dias",
  }, false);
  assert.ok(href);
  const url = new URL(href);
  assert.equal(url.origin + url.pathname, officialUrl);
  assert.equal(url.searchParams.get("text"), [
    "Oi! Vim pelo quiz do site da Pharmil.",
    "",
    "Objetivo: Perder peso",
    "Quando pretende começar: Nos próximos dias",
  ].join("\n"));
  assert.deepEqual([...url.searchParams.keys()], ["text"]);
});

test("identifica o anúncio na mensagem sem acrescentar parâmetros de publicidade", () => {
  const href = buildWhatsAppQuizHref(officialUrl, {
    objetivo: "entender_opcoes",
    momento: "pesquisando",
  }, true);
  assert.ok(href);
  const text = new URL(href).searchParams.get("text");
  assert.ok(text?.startsWith("Oi! Vi o anúncio e vim pelo quiz do site da Pharmil."));
  assert.ok(text.includes("Objetivo: Entender minhas opções"));
});

test("oferece contato direto com uma resposta e descarta escolhas inválidas", () => {
  const direto = new URL(buildWhatsAppQuizHref(officialUrl, { objetivo: "perder_peso" }, false));
  assert.equal(direto.searchParams.get("text"), "Oi! Vim pelo quiz do site da Pharmil.\n\nObjetivo: Perder peso");
  assert.equal(buildWhatsAppQuizHref(officialUrl, { objetivo: "resposta_alterada" }, false), null);
});
