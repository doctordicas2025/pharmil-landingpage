# Estado atual da landing page Pharmil

A landing concentra a apresentação institucional, o catálogo e os formulários de contato. O registro anterior continua disponível na revisão exata em que foi publicado. [Histórico de 29/11/2026](https://github.com/doctordicas2025/pharmil-landingpage/blob/bc8ae81f6444d00f4f6ff05b75d8f98dd5852fd2/ESTADO-ATUAL.md)

## Em andamento

- As variações Ação, Dúvida e Decisão estão em codex/quiz-variacoes-whatsapp. Antes de publicar a landing, homologar a captura no painel e o envio pela sessão pharmil5.
- A integração do cadastro ao CRM ainda aguarda confirmação de configuração em produção e de uma gravação por um fluxo autorizado. A última conferência registrada ocorreu em 25/11.
- A reformulação visual de `/`, `/avaliacao` e `/catalogo` entrou em `bc8ae81`. A passagem de acabamento passou na suíte local. A conferência visual posterior à última rodada de CSS continua pendente.

## Pendências

- Definir se os registros antigos do formulário vão expirar pelo prazo normal de retenção ou se haverá remoção antecipada.
- Os formulários aplicam seu limite de envios por instância. Uma política entre instâncias exige decisão sobre armazenamento compartilhado.

## Últimas mudanças

- 2026-12-08 19:17 · Codex · Quiz registra WhatsApp com consentimento na segunda etapa e usa sessão assinada por variante. O contato direto segue disponível.
- 2026-12-08 16:53 · Antigravity · Setup unificado local/nuvem em `scripts/env-setup.sh` e `.agents/environment.json` (dependências Node, heap 4 GB, autor `doctordicas2025` e Codex CLI `0.174.0`).
- 2026-12-08 03:44 · Codex · A última etapa do quiz direciona para a Lívia no canal PHARMIL 4 do Chatwoot, sessão pharmil5 da WAHA. A frase do quiz identifica o contato.
- 2026-12-08 03:29 · Codex · O quiz registra uma visita por sessão do navegador, primeira e segunda respostas e clique no WhatsApp no relatório do painel. O envio é próprio e guarda só sessão, origem e etapa. Há uma nova tentativa em caso de falha transitória, e a prévia da Vercel fica fora da medição de produção. A coleta exige sessão assinada emitida pela página, e a última etapa abre a Lívia no PHARMIL 4.
- 2026-12-08 02:38 · Codex · Sem utm_source na URL, /avaliacao redireciona à institucional mesmo com cookie de campanha. O endereço com utm_source abre o quiz. FUNNEL_STRICT_ROUTING segue aplicado ao convite VIP.
- 2026-12-08 02:27 · Codex · O quiz ganhou uma imagem e uma orientação curta por etapa, com a caixa térmica da TG e “Hoje” ampliado no calendário para celular. As artes em WebP usam a foto da loja como referência da caixa.
- 2026-12-08 00:35 · Codex · /avaliacao abre com ou sem UTM e usa três perguntas. A última opção encaminha à conversa oficial no WhatsApp, com as respostas e a origem no texto.
- 2026-12-03 16:24 · Claude · docs(agentes): regra de escopo fora do ESTADO (fica nas instruções do repositório).
- 2026-12-01 18:53 · Codex · Ativada a entrada pelo kit de agentes e preservadas as instruções próprias do projeto.
- 01/12/2026 15:53 Brasília · Codex · memória compactada e orientação de agentes compartilhada no repositório.
- 01/12/2026 02:04 Brasília · GitHub Actions · a execução externa confirmou as duas verificações de banco e atendimento. [Execução e etapas](https://github.com/doctordicas2025/pharmil-landingpage/actions/runs/46580360212)

[Entradas anteriores](https://github.com/doctordicas2025/pharmil-landingpage/blob/6d115046115c424bf66ba00032c9f0267934a685/ESTADO-ATUAL.md#últimas-mudanças)
