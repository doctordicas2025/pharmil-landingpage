# Instruções do projeto

## Escopo do trabalho dos agentes

Siga o pedido e o contexto que o responsável já validou. Use os arquivos e dados do projeto para executar e conferir a entrega. Pesquise na web somente quando a pesquisa externa fizer parte do pedido. Se uma divergência concreta impedir a execução, apresente o fato e pergunte apenas sobre o ponto que muda o resultado.

## Contexto da tarefa

Leia [o estado do projeto](ESTADO-ATUAL.md) para retomar uma atividade. Escolha uma orientação especializada quando houver uma dúvida concreta de implementação, pesquisa ou revisão. Se uma decisão de produto mudar o resultado, confirme-a com a pessoa responsável antes de executar a parte que depende dela.

## Design: 10 ajustes finos (valem pra toda interface que você criar ou editar)

1. Raio concêntrico: elemento arredondado dentro de outro usa o raio de fora menos o espaçamento entre eles (ex.: `calc(var(--radius-card) - var(--space-4))`). Nunca o mesmo raio nos 2.
2. Bordas com transparência: `rgb(0 0 0 / 0.12)` no tema claro e `rgb(255 255 255 / 0.12)` no escuro, no lugar de hex sólido sobre fundos coloridos, para a borda se misturar com qualquer fundo.
3. Paletas em OKLCH, não em HSL: cores irmãs têm o mesmo L e o mesmo C e mudam só o H, mantendo C dentro do sRGB.
4. Degradês com `in oklch`: `linear-gradient(90deg in oklch, ...)` sempre precedido da mesma linha sem `in oklch` como reserva. Se aparecer matiz indesejado no meio, usar `in oklab`.
5. Traço do ícone acompanha o peso do texto ao lado. Ícone de 20px com texto de 16px: peso 400 = `stroke-width` 1.75, 500 = 2, 600 = 2.5, 700 = 2.75. Outro tamanho: `stroke-width = haste do texto em px * 24 / tamanho do ícone em px`.
6. Carrosséis e listas com rolagem horizontal somem nas pontas: `mask-image` e `-webkit-mask-image` com `linear-gradient(90deg, transparent, #000 15% 85%, transparent)`. Setas e botões ficam fora do elemento com máscara.
7. Troca de ícone (copiar/copiado, play/pause, menu/fechar): os 2 ícones no mesmo lugar (`grid-area: 1 / 1`), o escondido com `opacity: 0` e `filter: blur(4px)`, transição de 200ms em `opacity` e `filter`, e `transition: none` em `@media (prefers-reduced-motion: reduce)`.
8. Modo escuro mostra profundidade com superfície mais clara, não com sombra: página, cartão e menu sobem ~7 pontos de L no OKLCH a cada nível, com borda `rgb(255 255 255 / 0.08)` na camada de cima.
9. Altura de tela cheia: `min-height: 100vh` seguido de `min-height: 100dvh`, nunca `100vh` sozinho (ou `100svh` na primeira dobra se a barra do navegador causar pulo na rolagem).
10. Foto de produto com fundo branco em cima de fundo claro colorido: `mix-blend-mode: multiply` na `img` e `isolation: isolate` no cartão. Nunca em fundo escuro.

Ao terminar uma mudança de interface, confira esses 10 itens no que alterou e diga quais aplicou.

<!-- entrada-do-kit -->
## Kit de agentes

Use o kit de agentes em todo chat de trabalho deste projeto. Ao iniciar trabalho técnico, abra o SKILL.md da etapa em o catálogo de skills instalado no agente ou, em sessão autenticada, o kit de agentes privado do responsável. Aplique a orientação e reutilize a leitura enquanto a etapa continuar. Perguntas simples podem ser respondidas com o contexto já disponível. Use kit-planejar para arquitetura, kit-construir para implementação, kit-design para interface e kit-entregar para segurança e publicação. As outras entradas são kit-metodo, kit-depurar, kit-video, kit-copy e kit-estrategia.
