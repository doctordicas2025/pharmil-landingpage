import { createHmac, randomUUID, timingSafeEqual } from "node:crypto";
import { z } from "zod";

export const COOKIE_SESSAO_QUIZ = "pharmil_quiz_sessao";
export const DURACAO_SESSAO_QUIZ = 30 * 60;

const DESTINO_MEDICAO = "https://dashboard.pharmilmed.com/api/landing/quiz-medicao";
const DESTINO_CONTATO = "https://dashboard.pharmilmed.com/api/landing/quiz-contato";
const LIMITE_CORPO = 256;
const uuid = z.uuid({ version: "v4" });
const categoria = z.enum(["meta", "outra", "teste"]);
const variantes = z.enum(["controle", "acao", "duvida", "decisao"]);
const evento = z.strictObject({ etapa: z.number().int().min(0).max(3) });
const contato = z.strictObject({
  telefone: z.string().regex(/^55[1-9]{2}9?\d{8}$/).refine((numero) => !/^(\d)\1+$/.test(numero.slice(-8))),
  consentimento: z.literal(true),
});

type OrigemMedicaoQuiz = z.infer<typeof categoria>;
export type VarianteDoQuiz = z.infer<typeof variantes>;

type OpcoesDoQuiz = {
  segredo: string | undefined;
  cookieSessao?: string;
  variante?: VarianteDoQuiz;
  transporte?: typeof fetch;
};

export function varianteDoQuiz(valor: string | null | undefined): VarianteDoQuiz {
  const resultado = variantes.safeParse(valor);
  return resultado.success ? resultado.data : "controle";
}

export function cookieDaVarianteDoQuiz(variante: VarianteDoQuiz) {
  return variante === "controle" ? COOKIE_SESSAO_QUIZ : COOKIE_SESSAO_QUIZ + "_" + variante;
}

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
  variante?: VarianteDoQuiz,
) {
  const campos = [id, origem, agora + DURACAO_SESSAO_QUIZ * 1000];
  if (variante) campos.push(variante);
  const dados = campos.join(".");
  return dados + "." + assinaturaDaSessao(dados, segredo).toString("base64url");
}

export function lerSessaoDoQuiz(valor: string | undefined, segredo: string, agora = Date.now()) {
  if (!valor || valor.length > 128) return null;
  const campos = valor.split(".");
  const assinatura = campos.pop();
  const [sessionId, origem, limite, variante] = campos;
  if ((campos.length !== 3 && campos.length !== 4) || !uuid.safeParse(sessionId).success || !limite || !/^\d{13}$/.test(limite)
    || Number(limite) <= agora || !assinatura || !/^[A-Za-z0-9_-]{43}$/.test(assinatura)) {
    return null;
  }
  const fonte = categoria.safeParse(origem);
  const versao = variantes.optional().safeParse(variante);
  if (!fonte.success || !versao.success) return null;

  const esperada = assinaturaDaSessao(campos.join("."), segredo);
  const recebida = Buffer.from(assinatura, "base64url");
  if (recebida.length !== esperada.length || !timingSafeEqual(recebida, esperada)) return null;

  return { sessionId, origem: fonte.data, ...(versao.data ? { variante: versao.data } : {}) };
}

const resposta = (status: number) => new Response(null, {
  status,
  headers: { "Cache-Control": "no-store" },
});

async function lerPedidoDoQuiz<T extends z.ZodType>(
  pedido: Request,
  opcoes: OpcoesDoQuiz,
  esquema: T,
) {
  if (pedido.headers.get("origin") !== new URL(pedido.url).origin) return resposta(403);

  const segredo = opcoes.segredo?.trim();
  if (!segredo || segredo.length < 32) return resposta(503);
  const sessao = lerSessaoDoQuiz(opcoes.cookieSessao, segredo);
  if (!sessao || (sessao.variante ?? "controle") !== (opcoes.variante ?? "controle")) return resposta(403);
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
  const validado = esquema.safeParse(recebido);
  if (!validado.success) return resposta(400);
  return { segredo, sessao, dados: validado.data };
}

export async function encaminharMedicaoDoQuiz(pedido: Request, opcoes: OpcoesDoQuiz) {
  const entrada = await lerPedidoDoQuiz(pedido, opcoes, evento);
  if (entrada instanceof Response) return entrada;

  const payload = JSON.stringify({ ...entrada.sessao, etapa: entrada.dados.etapa });
  let statusDoPainel: number | null = null;
  // A gravação é idempotente. Uma oscilação curta pode ser repetida com o mesmo ID.
  for (let tentativa = 0; tentativa < 2; tentativa++) {
    try {
      const envio = await (opcoes.transporte ?? fetch)(DESTINO_MEDICAO, {
        method: "POST",
        redirect: "error",
        headers: { authorization: "Bearer " + entrada.segredo, "content-type": "application/json" },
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

export async function encaminharContatoDoQuiz(pedido: Request, opcoes: OpcoesDoQuiz) {
  const entrada = await lerPedidoDoQuiz(pedido, opcoes, contato);
  if (entrada instanceof Response) return entrada;
  if (entrada.sessao.origem === "teste") return resposta(204);

  try {
    const envio = await (opcoes.transporte ?? fetch)(DESTINO_CONTATO, {
      method: "POST",
      redirect: "error",
      headers: { authorization: "Bearer " + entrada.segredo, "content-type": "application/json" },
      body: JSON.stringify({ variante: "controle", ...entrada.sessao, ...entrada.dados }),
      signal: AbortSignal.timeout(6_000),
    });
    if ([204, 400, 409, 429].includes(envio.status)) return resposta(envio.status);
    console.warn("[quiz-contato] painel_nao_confirmou", { status: envio.status });
  } catch {
    console.warn("[quiz-contato] painel_indisponivel");
  }
  return resposta(503);
}
