export const WHATSAPP_QUIZ_STEPS = [
  {
    id: "objetivo",
    summaryLabel: "Objetivo",
    title: "O que você busca hoje?",
    description: "Você pode voltar e ajustar suas escolhas antes de enviar.",
    options: [
      { value: "perder_peso", label: "Perder peso" },
      { value: "manter_peso", label: "Manter o peso" },
      { value: "entender_opcoes", label: "Entender minhas opções" },
    ],
  },
  {
    id: "preferencia",
    summaryLabel: "Preferência",
    title: "Como você prefere seguir?",
    description: "A imagem ilustra a caixa térmica da TG. Você pode tirar dúvidas sobre a entrega e o acompanhamento pelo WhatsApp.",
    options: [
      { value: "acompanhamento", label: "Quero acompanhamento" },
      { value: "produto", label: "Só quero saber sobre a ampola" },
      { value: "decidindo", label: "Ainda estou decidindo" },
    ],
  },
  {
    id: "momento",
    summaryLabel: "Quando pretende começar",
    title: "Quando você pensa em começar?",
    description: "Sua escolha abre o WhatsApp com as respostas prontas pra você conferir e enviar.",
    options: [
      { value: "proximos_dias", label: "Nos próximos dias" },
      { value: "proximas_semanas", label: "Nas próximas semanas" },
      { value: "pesquisando", label: "Ainda estou pesquisando" },
    ],
  },
] as const;

export type WhatsAppQuizStepId = (typeof WHATSAPP_QUIZ_STEPS)[number]["id"];
export type WhatsAppQuizAnswers = Partial<Record<WhatsAppQuizStepId, string>>;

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
    const answer = step.options.find((option) => option.value === answers[step.id]);
    if (!answer) return null;
    lines.push(step.summaryLabel + ": " + answer.label);
  }

  return officialUrl + "?text=" + encodeURIComponent(lines.join("\n"));
}
