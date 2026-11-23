import { K_DESVIOS } from "./faixaNormal";

// Por que "Aplicar" e "Voltar ao anterior" estão desabilitados sem VITE_PERMITIR_GRAVAR_PERFIL=1.
export const TEXTO_TRAVA =
    "Travado neste computador: muda a detecção de verdade. Para liberar, ligue VITE_PERMITIR_GRAVAR_PERFIL=1 " +
    "no .env.local e reinicie o IAFront.";

// Frases curtas do ícone (?) da tela Treino do perfil.
export const AJUDA = {
    tag: "O ponto de medição (sensor) cujo comportamento normal a IA vai reaprender.",
    periodo:
        "O intervalo de tempo que a IA usa para aprender o normal da tag. Escolha um período sem falhas, " +
        "de preferência com 24 horas ou mais.",
    previa: "Uma simulação: mostra como a IA passaria a ver a tag com o período escolhido, sem mudar nada.",
    aplicar: 'Passa a usar o novo perfil na detecção desta tag. Pode ser desfeito com "Voltar ao anterior".',
    voltar: "Volta ao perfil usado antes da última mudança. Usar de novo desfaz a volta.",
    faixaNormal:
        "Intervalo em que a IA considera os valores da tag normais. Aqui é aproximado: valor típico ± " +
        `${K_DESVIOS} × variação normal; a detecção também usa deadband e regime.`,
    grafico:
        "Linha azul: valores da tag no período. Contorno tracejado: faixa normal de hoje. Área verde: faixa " +
        `normal com este período. As faixas são aproximadas (valor típico ± ${K_DESVIOS} × variação normal); ` +
        "a detecção também usa deadband e regime.",
    valorTipico: "A média dos valores da tag, depois de descartar as leituras fora do padrão.",
    variacaoNormal: "Quanto os valores costumam se afastar do valor típico (desvio padrão).",
    tempoEmZero: "Parte do tempo em que a tag ficou em zero, por exemplo com o equipamento parado.",
    pontosAtencao: "Coisas no período que merecem uma olhada antes de aplicar. Não impedem aplicar.",
};
