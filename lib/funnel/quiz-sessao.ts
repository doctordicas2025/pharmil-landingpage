const CHAVE_SESSAO = "pharmil-quiz-sessao";
const DURACAO_SESSAO_MS = 30 * 60 * 1000;
const UUID_V4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export type OrigemMedicaoQuiz = "meta" | "outra" | "teste";

export function idDaSessaoDoQuiz(
  storage: Pick<Storage, "getItem" | "setItem">,
  origem: OrigemMedicaoQuiz,
  agora = Date.now(),
  novoId: () => string = () => crypto.randomUUID(),
): string {
  const id = novoId();
  try {
    const valor = storage.getItem(CHAVE_SESSAO);
    if (valor) {
      const anterior = JSON.parse(valor) as { id?: unknown; origem?: unknown; inicio?: unknown } | null;
      if (anterior?.origem === origem && typeof anterior.id === "string" && UUID_V4.test(anterior.id)
        && typeof anterior.inicio === "number" && anterior.inicio <= agora
        && agora - anterior.inicio < DURACAO_SESSAO_MS) {
        return anterior.id;
      }
    }
    storage.setItem(CHAVE_SESSAO, JSON.stringify({ id, origem, inicio: agora }));
  } catch {
    // Com armazenamento bloqueado, o componente mantém o ID desta visita em memória.
  }
  return id;
}
