import { z } from "zod";
import type { OrigemMedicaoQuiz } from "./quiz-sessao";

const DESTINO_MEDICAO = "https://dashboard.pharmilmed.com/api/landing/quiz-medicao";
const LIMITE_CORPO = 256;
const evento = z.strictObject({
  sessionId: z.uuid({ version: "v4" }),
  etapa: z.number().int().min(0).max(3),
});

export function classificarOrigemDoQuiz(source?: string | null): OrigemMedicaoQuiz {
  const origem = source?.trim().toLowerCase();
  if (origem === "pharmil_quiz_qa") return "teste";
  return origem && ["meta", "facebook", "instagram", "fb", "ig"].includes(origem) ? "meta" : "outra";
}

function origemDoReferer(pedido: Request, origem: string) {
  const valor = pedido.headers.get("referer");
  if (!valor) return null;

  try {
    const referer = new URL(valor);
    if (referer.origin === origem && ["/avaliacao", "/avaliacao/"].includes(referer.pathname)) {
      return referer.searchParams.get("utm_source");
    }
  } catch {
    // Alguns navegadores omitem ou reduzem o referer. O cookie é a reserva.
  }
  return null;
}

const resposta = (status: number) => new Response(null, {
  status,
  headers: { "Cache-Control": "no-store" },
});

export async function encaminharMedicaoDoQuiz(
  pedido: Request,
  opcoes: {
    segredo: string | undefined;
    origemDoCookie?: string;
    transporte?: typeof fetch;
  },
) {
  const origemDoSite = new URL(pedido.url).origin;
  if (pedido.headers.get("origin") !== origemDoSite) return resposta(403);

  const segredo = opcoes.segredo?.trim();
  if (!segredo || segredo.length < 32) return resposta(503);
  if (Number(pedido.headers.get("content-length")) > LIMITE_CORPO) return resposta(413);

  const corpo = await pedido.text().catch(() => null);
  if (!corpo) return resposta(400);
  if (corpo.length > LIMITE_CORPO) return resposta(413);

  let recebido: unknown;
  try {
    recebido = JSON.parse(corpo);
  } catch {
    return resposta(400);
  }
  const validado = evento.safeParse(recebido);
  if (!validado.success) return resposta(400);

  const origem = classificarOrigemDoQuiz(origemDoReferer(pedido, origemDoSite) ?? opcoes.origemDoCookie);
  const payload = JSON.stringify({ ...validado.data, origem });
  let statusDoPainel: number | null = null;
  // A gravação é idempotente. Uma oscilação curta pode ser repetida com o mesmo ID.
  for (let tentativa = 0; tentativa < 2; tentativa++) {
    try {
      const envio = await (opcoes.transporte ?? fetch)(DESTINO_MEDICAO, {
        method: "POST",
        redirect: "error",
        headers: { authorization: "Bearer " + segredo, "content-type": "application/json" },
        body: payload,
        signal: AbortSignal.timeout(4500),
      });
      if (envio.status === 204) return resposta(204);
      statusDoPainel = envio.status;
      if (statusDoPainel < 500) break;
    } catch {
      statusDoPainel = null;
    }
    if (tentativa === 0) await new Promise((resolve) => setTimeout(resolve, 250));
  }
  console.warn("[quiz-medicao] painel_nao_confirmou", { status: statusDoPainel });
  return resposta(503);
}
