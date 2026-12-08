import { createHmac, randomUUID, timingSafeEqual } from "node:crypto";
import { z } from "zod";

export const COOKIE_SESSAO_QUIZ = "pharmil_quiz_sessao";
export const DURACAO_SESSAO_QUIZ = 30 * 60;

const DESTINO_MEDICAO = "https://dashboard.pharmilmed.com/api/landing/quiz-medicao";
const LIMITE_CORPO = 256;
const uuid = z.uuid({ version: "v4" });
const categoria = z.enum(["meta", "outra", "teste"]);
const evento = z.strictObject({ etapa: z.number().int().min(0).max(3) });

type OrigemMedicaoQuiz = z.infer<typeof categoria>;

export function medicaoQuizNoDominio(host: string) {
  return host === "pharmilmed.com" || host === "www.pharmilmed.com";
}

export function classificarOrigemDoQuiz(source?: string | null): OrigemMedicaoQuiz {
  const origem = source?.trim().toLowerCase();
  if (origem === "pharmil_quiz_qa") return "teste";
  return origem && ["meta", "facebook", "instagram", "fb", "ig"].includes(origem) ? "meta" : "outra";
}

function assinaturaDaSessao(dados: string, segredo: string) {
  return createHmac("sha256", segredo).update("quiz-sessao:v1:" + dados).digest();
}

export function emitirSessaoDoQuiz(
  origem: OrigemMedicaoQuiz,
  segredo: string,
  agora = Date.now(),
  id: string = randomUUID(),
) {
  const dados = [id, origem, agora + DURACAO_SESSAO_QUIZ * 1000].join(".");
  return dados + "." + assinaturaDaSessao(dados, segredo).toString("base64url");
}

export function lerSessaoDoQuiz(valor: string | undefined, segredo: string, agora = Date.now()) {
  if (!valor || valor.length > 128) return null;
  const [sessionId, origem, limite, assinatura, ...demais] = valor.split(".");
  if (demais.length || !uuid.safeParse(sessionId).success || !limite || !/^\d{13}$/.test(limite)
    || Number(limite) <= agora || !assinatura || !/^[A-Za-z0-9_-]{43}$/.test(assinatura)) {
    return null;
  }
  const fonte = categoria.safeParse(origem);
  if (!fonte.success) return null;

  const esperada = assinaturaDaSessao([sessionId, origem, limite].join("."), segredo);
  const recebida = Buffer.from(assinatura, "base64url");
  if (recebida.length !== esperada.length || !timingSafeEqual(recebida, esperada)) return null;

  return { sessionId, origem: fonte.data };
}

const resposta = (status: number) => new Response(null, {
  status,
  headers: { "Cache-Control": "no-store" },
});

export async function encaminharMedicaoDoQuiz(
  pedido: Request,
  opcoes: {
    segredo: string | undefined;
    cookieSessao?: string;
    transporte?: typeof fetch;
  },
) {
  if (pedido.headers.get("origin") !== new URL(pedido.url).origin) return resposta(403);

  const segredo = opcoes.segredo?.trim();
  if (!segredo || segredo.length < 32) return resposta(503);
  const sessao = lerSessaoDoQuiz(opcoes.cookieSessao, segredo);
  if (!sessao) return resposta(403);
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

  const payload = JSON.stringify({ ...sessao, etapa: validado.data.etapa });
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
