import assert from "node:assert/strict";
import { test } from "node:test";

import { buildDirectWhatsAppUrl } from "../lib/funnel/quiz-config.ts";
import {
  buildWhatsAppQuizHref,
  WHATSAPP_QUIZ_STEPS,
} from "../lib/funnel/whatsapp-quiz.ts";

const officialUrl = buildDirectWhatsAppUrl();

test("o quiz tem objetivo, preferência e prazo", () => {
  assert.deepEqual(WHATSAPP_QUIZ_STEPS.map((step) => step.id), [
    "objetivo", "preferencia", "momento",
  ]);
});

test("a terceira resposta monta a mensagem para a conversa oficial", () => {
  const href = buildWhatsAppQuizHref(officialUrl, {
    objetivo: "perder_peso",
    preferencia: "acompanhamento",
    momento: "proximos_dias",
  }, false);
  assert.ok(href);
  const url = new URL(href);
  assert.equal(url.origin + url.pathname, officialUrl);
  assert.equal(url.searchParams.get("text"), [
    "Oi! Vim pelo quiz do site da Pharmil.",
    "",
    "Objetivo: Perder peso",
    "Preferência: Quero acompanhamento",
    "Quando pretende começar: Nos próximos dias",
  ].join("\n"));
  assert.deepEqual([...url.searchParams.keys()], ["text"]);
});

test("identifica o anúncio na mensagem sem acrescentar parâmetros de publicidade", () => {
  const href = buildWhatsAppQuizHref(officialUrl, {
    objetivo: "entender_opcoes",
    preferencia: "produto",
    momento: "pesquisando",
  }, true);
  assert.ok(href);
  const text = new URL(href).searchParams.get("text");
  assert.ok(text?.startsWith("Oi! Vi o anúncio e vim pelo quiz do site da Pharmil."));
  assert.ok(text.includes("Preferência: Só quero saber sobre a ampola"));
});

test("só gera o destino com três respostas válidas", () => {
  for (const answers of [{}, { objetivo: "perder_peso", preferencia: "produto" }, {
    objetivo: "perder_peso", preferencia: "resposta_alterada", momento: "pesquisando",
  }]) {
    assert.equal(buildWhatsAppQuizHref(officialUrl, answers, false), null);
  }
});
