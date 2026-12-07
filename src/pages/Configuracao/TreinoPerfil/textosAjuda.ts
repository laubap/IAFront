import { criarTrava } from "../../../utils/trava";
import { K_DESVIOS } from "./faixaNormal";

// Por que "Aplicar" e "Voltar ao anterior" estão desabilitados sem VITE_PERMITIR_GRAVAR_PERFIL=1.
export const TRAVA_PERFIL = criarTrava(
    "Ajuste do perfil",
    "Muda a detecção de verdade.",
    "VITE_PERMITIR_GRAVAR_PERFIL"
);

// Textos do "Aplicar" e do "Voltar ao anterior" na tela Treino do perfil.
export const TEXTOS_APLICAR_PERFIL = {
    botao: "Aplicar este perfil",
    tituloConfirmar: "Aplicar o novo perfil?",
    tituloMudou: "O perfil mudou, recarregue",
    textoMudou:
        'O perfil desta tag foi alterado depois da prévia (outra aplicação ou um "voltar ao anterior"). Nada ' +
        "foi aplicado. Recarregue para ver o perfil de hoje e uma prévia nova.",
};

export const TEXTOS_VOLTAR_PERFIL = {
    semAnteriorBotao: "Não há perfil anterior guardado para esta tag.",
    voltou: (hora: string) =>
        `Perfil anterior restaurado em ${hora}. A detecção desta tag volta a usá-lo a partir da próxima leitura. ` +
        'Para desfazer, use "Voltar ao anterior" de novo.',
    tituloMudou: "O perfil mudou, recarregue",
    textoMudou: "O perfil desta tag foi alterado depois que esta tela o leu. Nada foi alterado agora.",
    semAnterior: "Não há perfil anterior para voltar nesta tag. Nada foi alterado.",
    tituloDialogo: "Voltar ao perfil anterior?",
    desfazerDialogo: 'Dá para desfazer: usar "Voltar ao anterior" de novo traz de volta o perfil de hoje.',
};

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
    estadosRegime:
        "Quanto tempo a planta ficou em cada combinação de equipamentos e set-point no período, e como a tag se " +
        "comportou em cada uma. Um estado com poucos exemplos, ou que não aparece, pode gerar alarmes quando a " +
        "planta funcionar assim. Só informa: não muda o perfil.",
};
