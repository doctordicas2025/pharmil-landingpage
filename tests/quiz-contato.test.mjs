import assert from "node:assert/strict";
import { test } from "node:test";

import {
  cookieDaVarianteDoQuiz,
  emitirSessaoDoQuiz,
  encaminharContatoDoQuiz,
  encaminharMedicaoDoQuiz,
  lerSessaoDoQuiz,
  varianteDoQuiz,
} from "../lib/funnel/quiz-medicao-servidor.ts";
import { normalizarWhatsAppDoQuiz, WHATSAPP_QUIZ_STEPS } from "../lib/funnel/whatsapp-quiz.ts";

const SITE = "https://pharmilmed.com";
const ID = "123e4567-e89b-42d3-a456-426614174000";
const SEGREDO = "segredo-ficticio-de-integracao-quiz";
const CONTATO = { telefone: "5511999990000", consentimento: true };

function pedido(corpo, origem = SITE) {
  return new Request(SITE + "/api/quiz/contato?variante=duvida", {
    method: "POST",
    headers: { origin: origem, "Content-Type": "application/json" },
    body: JSON.stringify(corpo),
  });
}

function opcoes(origem = "meta") {
  return {
    segredo: SEGREDO,
    cookieSessao: emitirSessaoDoQuiz(origem, SEGREDO, Date.now(), ID, "duvida"),
    variante: "duvida",
  };
}

test("a segunda etapa coleta WhatsApp e distingue variações e DDD 55", () => {
  assert.deepEqual(WHATSAPP_QUIZ_STEPS.map(({ id }) => id), ["objetivo", "whatsapp", "momento"]);
  assert.equal(varianteDoQuiz("acao"), "acao");
  assert.equal(varianteDoQuiz("inventada"), "controle");
  assert.notEqual(cookieDaVarianteDoQuiz("duvida"), cookieDaVarianteDoQuiz("acao"));
  assert.equal(normalizarWhatsAppDoQuiz("(55) 99999-0000"), "5555999990000");
  assert.equal(normalizarWhatsAppDoQuiz("+55 11 99999-0000"), CONTATO.telefone);
  assert.equal(normalizarWhatsAppDoQuiz("ligue 11 99999-0000"), null);
  assert.equal(normalizarWhatsAppDoQuiz("1111111111"), null);
});

test("o servidor só encaminha telefone com consentimento e a variante da sessão assinada", async () => {
  const avisos = [];
  const resposta = await encaminharContatoDoQuiz(pedido(CONTATO), {
    ...opcoes(),
    transporte: async (url, init) => {
      avisos.push([url, JSON.parse(init.body)]);
      assert.equal(init.redirect, "error");
      assert.equal(init.headers.authorization, "Bearer " + SEGREDO);
      return new Response(null, { status: 204 });
    },
  });
  assert.equal(resposta.status, 204);
  assert.deepEqual(avisos, [["https://dashboard.pharmilmed.com/api/landing/quiz-contato", {
    sessionId: ID, origem: "meta", variante: "duvida", ...CONTATO,
  }]]);
});

test("não encaminha telefone de teste ou contato sem o consentimento e a sessão corretos", async () => {
  const transporte = async () => assert.fail("Houve envio ao painel");
  const base = { ...opcoes(), transporte };
  assert.equal((await encaminharContatoDoQuiz(pedido({ ...CONTATO, consentimento: false }), base)).status, 400);
  assert.equal((await encaminharContatoDoQuiz(pedido({ ...CONTATO, resposta: "extra" }), base)).status, 400);
  assert.equal((await encaminharContatoDoQuiz(pedido(CONTATO, "https://fora.invalid"), base)).status, 403);
  assert.equal((await encaminharContatoDoQuiz(pedido(CONTATO), { ...base, variante: "acao" })).status, 403);
  assert.equal((await encaminharContatoDoQuiz(pedido(CONTATO), { ...base, cookieSessao: undefined })).status, 403);
  assert.equal((await encaminharContatoDoQuiz(pedido(CONTATO), { ...opcoes("teste"), transporte })).status, 204);
});

test("a variante é autenticada junto da sessão e segue na medição sem dados pessoais", async () => {
  const base = opcoes();
  assert.equal(lerSessaoDoQuiz(base.cookieSessao, SEGREDO)?.variante, "duvida");
  assert.equal(lerSessaoDoQuiz(base.cookieSessao.replace(".duvida.", ".acao."), SEGREDO), null);
  const captura = await encaminharMedicaoDoQuiz(pedido({ etapa: 1 }), {
    ...base,
    transporte: async (_url, init) => {
      assert.deepEqual(JSON.parse(init.body), { sessionId: ID, origem: "meta", variante: "duvida", etapa: 1 });
      return new Response(null, { status: 204 });
    },
  });
  assert.equal(captura.status, 204);
});
