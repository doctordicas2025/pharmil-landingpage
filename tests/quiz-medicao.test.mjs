import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { idDaSessaoDoQuiz } from "../lib/funnel/quiz-sessao.ts";
import { encaminharMedicaoDoQuiz } from "../lib/funnel/quiz-medicao-servidor.ts";

const SITE = "https://pharmilmed.com";
const ID = "123e4567-e89b-42d3-a456-426614174000";
const OUTRO_ID = "123e4567-e89b-42d3-a456-426614174001";
const SEGREDO_DE_TESTE = "segredo-ficticio-de-integracao-quiz";

function pedido(body, { origin = SITE, referer = SITE + "/avaliacao?utm_source=meta&utm_medium=cpc", headers = {} } = {}) {
  return new Request(SITE + "/api/quiz/medicao", {
    method: "POST",
    headers: { origin, referer, "content-type": "application/json", ...headers },
    body: JSON.stringify(body),
  });
}

describe("visita anônima do quiz", () => {
  it("reaproveita a sessão no recarregamento e renova ao trocar origem ou expirar", () => {
    const values = new Map();
    const storage = { getItem: (key) => values.get(key), setItem: (key, value) => values.set(key, value) };
    const agora = 1800000000000;
    assert.equal(idDaSessaoDoQuiz(storage, "meta", agora, () => ID), ID);
    assert.equal(idDaSessaoDoQuiz(storage, "meta", agora + 1000, () => OUTRO_ID), ID);
    assert.equal(idDaSessaoDoQuiz(storage, "meta", agora + 31 * 60 * 1000, () => OUTRO_ID), OUTRO_ID);
    assert.equal(idDaSessaoDoQuiz(storage, "teste", agora + 32 * 60 * 1000, () => ID), ID);
  });

  it("mede a sessão aberta mesmo se o navegador bloquear o armazenamento", () => {
    const blocked = { getItem() { throw new Error("storage indisponível"); }, setItem() {} };
    assert.equal(idDaSessaoDoQuiz(blocked, "meta", 1800000000000, () => ID), ID);
  });
});

describe("encaminhamento da medição própria do quiz", () => {
  it("repassa somente sessão, origem e etapa através do segredo de servidor", async () => {
    const pedidos = [];
    const response = await encaminharMedicaoDoQuiz(pedido({ sessionId: ID, etapa: 1 }), {
      segredo: SEGREDO_DE_TESTE,
      origemDoCookie: "outra",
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

  it("rejeita payload com resposta, etapa fora do domínio, origem externa ou corpo grande", async () => {
    const transport = { segredo: SEGREDO_DE_TESTE, transporte: async () => assert.fail("Sem chamada ao painel") };
    assert.equal((await encaminharMedicaoDoQuiz(pedido({ sessionId: ID, etapa: 1, resposta: "dado indevido" }), transport)).status, 400);
    assert.equal((await encaminharMedicaoDoQuiz(pedido({ sessionId: ID, etapa: 4 }), transport)).status, 400);
    assert.equal((await encaminharMedicaoDoQuiz(pedido({ sessionId: ID, etapa: 0 }, { origin: "https://outra.invalid" }), transport)).status, 403);
    assert.equal((await encaminharMedicaoDoQuiz(pedido({ sessionId: "a".repeat(400), etapa: 0 }), transport)).status, 413);
  });


  it("tenta uma vez de novo quando o painel oscila e repete a mesma sessão", async () => {
    const recebidos = [];
    const response = await encaminharMedicaoDoQuiz(pedido({ sessionId: ID, etapa: 1 }), {
      segredo: SEGREDO_DE_TESTE,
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
    const response = await encaminharMedicaoDoQuiz(pedido({ sessionId: ID, etapa: 3 }, {
      referer: SITE + "/avaliacao?utm_source=pharmil_quiz_qa",
    }), {
      segredo: SEGREDO_DE_TESTE,
      transporte: async (_url, inicial) => {
        assert.deepEqual(JSON.parse(inicial.body), { sessionId: ID, origem: "teste", etapa: 3 });
        return new Response(null, { status: 302, headers: { location: "/login" } });
      },
    });
    assert.equal(response.status, 503);
  });
});
