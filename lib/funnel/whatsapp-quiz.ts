export const WHATSAPP_QUIZ_STEPS = [
  {
    id: "objetivo",
    summaryLabel: "Objetivo",
    title: "O que você busca hoje?",
    options: [
      { value: "perder_peso", label: "Perder peso" },
      { value: "manter_peso", label: "Manter o peso" },
      { value: "entender_opcoes", label: "Entender minhas opções" },
    ],
  },
  {
    id: "whatsapp",
    title: "Qual é seu WhatsApp?",
  },
  {
    id: "momento",
    summaryLabel: "Quando pretende começar",
    title: "Quando você pensa em começar?",
    options: [
      { value: "proximos_dias", label: "Nos próximos dias" },
      { value: "proximas_semanas", label: "Nas próximas semanas" },
      { value: "pesquisando", label: "Ainda estou pesquisando" },
    ],
  },
] as const;

type WhatsAppQuizStepId = Exclude<(typeof WHATSAPP_QUIZ_STEPS)[number]["id"], "whatsapp">;
export type WhatsAppQuizAnswers = Partial<Record<WhatsAppQuizStepId, string>>;

export function normalizarWhatsAppDoQuiz(valor: string): string | null {
  if (valor.length > 40 || !/^\+?[\d\s().-]+$/.test(valor.trim())) return null;
  const digitos = valor.replace(/\D/g, "");
  const nacional = digitos.startsWith("55") && digitos.length >= 12 ? digitos.slice(2) : digitos;
  return /^[1-9]{2}9?\d{8}$/.test(nacional) && !/^(\d)\1+$/.test(nacional.slice(-8)) ? "55" + nacional : null;
}

export function buildWhatsAppQuizHref(
  officialUrl: string,
  answers: WhatsAppQuizAnswers,
  fromMetaAd: boolean,
): string | null {
  const introduction = fromMetaAd
    ? "Oi! Vi o anúncio e vim pelo quiz do site da Pharmil."
    : "Oi! Vim pelo quiz do site da Pharmil.";
  const lines = [introduction, ""];

  for (const step of WHATSAPP_QUIZ_STEPS) {
    if (step.id === "whatsapp" || answers[step.id] === undefined) continue;
    const answer = step.options.find((option) => option.value === answers[step.id]);
    if (!answer) return null;
    lines.push(step.summaryLabel + ": " + answer.label);
  }

  return officialUrl + "?text=" + encodeURIComponent(lines.join("\n").trim());
}
