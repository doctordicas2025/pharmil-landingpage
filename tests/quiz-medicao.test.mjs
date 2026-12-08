import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  DURACAO_SESSAO_QUIZ,
  classificarOrigemDoQuiz,
  emitirSessaoDoQuiz,
  encaminharMedicaoDoQuiz,
  lerSessaoDoQuiz,
  medicaoQuizNoDominio,
} from "../lib/funnel/quiz-medicao-servidor.ts";

const SITE = "https://pharmilmed.com";
const ID = "123e4567-e89b-42d3-a456-426614174000";
const SEGREDO_DE_TESTE = "segredo-ficticio-de-integracao-quiz";
const cookie = (origem = "meta") => emitirSessaoDoQuiz(origem, SEGREDO_DE_TESTE, Date.now(), ID);
const opcoes = () => ({ segredo: SEGREDO_DE_TESTE, cookieSessao: cookie() });

function pedido(body, origin = SITE) {
  return new Request(SITE + "/api/quiz/medicao", {
    method: "POST",
    headers: { origin, "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

describe("sessão emitida pelo quiz", () => {
  it("preserva ID e origem dentro da janela e recusa alterações ou expiração", () => {
    const agora = 1800000000000;
    const valor = emitirSessaoDoQuiz("meta", SEGREDO_DE_TESTE, agora, ID);
    assert.deepEqual(lerSessaoDoQuiz(valor, SEGREDO_DE_TESTE, agora + 1000), { sessionId: ID, origem: "meta" });
    assert.equal(lerSessaoDoQuiz(valor, SEGREDO_DE_TESTE, agora + DURACAO_SESSAO_QUIZ * 1000), null);
    assert.equal(lerSessaoDoQuiz(valor.replace(".meta.", ".outra."), SEGREDO_DE_TESTE, agora), null);
    assert.equal(lerSessaoDoQuiz(valor, "outra-chave-de-integracao-comprida", agora), null);
  });

  it("reconhece Meta e separa a aferição, habilitando só os domínios públicos", () => {
    assert.equal(classificarOrigemDoQuiz("meta"), "meta");
    assert.equal(classificarOrigemDoQuiz("pharmil_quiz_qa"), "teste");
    assert.equal(classificarOrigemDoQuiz("parceiro"), "outra");
    assert.equal(medicaoQuizNoDominio("pharmilmed.com"), true);
    assert.equal(medicaoQuizNoDominio("pharmil-landingpage.vercel.app"), false);
  });
});

describe("encaminhamento da medição própria do quiz", () => {
  it("repassa somente a sessão emitida, sua origem e a etapa", async () => {
    const pedidos = [];
    const response = await encaminharMedicaoDoQuiz(pedido({ etapa: 1 }), {
      ...opcoes(),
      transporte: async (url, inicial) => {
        pedidos.push([url, inicial]);
        return new Response(null, { status: 204 });
      },
    });
    assert.equal(response.status, 204);
    assert.equal(pedidos.length, 1);
    const [url, inicial] = pedidos[0];
    assert.equal(url, "https://dashboard.pharmilmed.com/api/landing/quiz-medicao");
    assert.equal(inicial.redirect, "error");
    assert.equal(inicial.headers.authorization, "Bearer " + SEGREDO_DE_TESTE);
    assert.deepEqual(JSON.parse(inicial.body), { sessionId: ID, origem: "meta", etapa: 1 });
  });

  it("rejeita eventos sem sessão, dados extras, etapa inválida, origem externa ou corpo grande", async () => {
    const contexto = { ...opcoes(), transporte: async () => assert.fail("Sem chamada ao painel") };
    assert.equal((await encaminharMedicaoDoQuiz(pedido({ etapa: 0 }), { ...contexto, cookieSessao: undefined })).status, 403);
    assert.equal((await encaminharMedicaoDoQuiz(pedido({ etapa: 0 }), { ...contexto, cookieSessao: "sessao-sem-assinatura" })).status, 403);
    assert.equal((await encaminharMedicaoDoQuiz(pedido({ etapa: 1, resposta: "dado indevido" }), contexto)).status, 400);
    assert.equal((await encaminharMedicaoDoQuiz(pedido({ etapa: 4 }), contexto)).status, 400);
    assert.equal((await encaminharMedicaoDoQuiz(pedido({ etapa: 0 }, "https://outra.invalid"), contexto)).status, 403);
    assert.equal((await encaminharMedicaoDoQuiz(pedido({ etapa: "a".repeat(400) }), contexto)).status, 413);
  });

  it("tenta uma vez de novo quando o painel oscila e repete a mesma sessão", async () => {
    const recebidos = [];
    const response = await encaminharMedicaoDoQuiz(pedido({ etapa: 1 }), {
      ...opcoes(),
      transporte: async (_url, inicial) => {
        recebidos.push(JSON.parse(inicial.body));
        return new Response(null, { status: recebidos.length === 1 ? 503 : 204 });
      },
    });
    assert.equal(response.status, 204);
    assert.deepEqual(recebidos, [
      { sessionId: ID, origem: "meta", etapa: 1 },
      { sessionId: ID, origem: "meta", etapa: 1 },
    ]);
  });

  it("aferição sintética usa origem teste e redirecionamento do painel vira falha", async () => {
    const response = await encaminharMedicaoDoQuiz(pedido({ etapa: 3 }), {
      segredo: SEGREDO_DE_TESTE,
      cookieSessao: cookie("teste"),
      transporte: async (_url, inicial) => {
        assert.deepEqual(JSON.parse(inicial.body), { sessionId: ID, origem: "teste", etapa: 3 });
        return new Response(null, { status: 302, headers: { location: "/login" } });
      },
    });
    assert.equal(response.status, 503);
  });
});
