// Frases curtas do ícone (?) da tela Relações entre tags.
export const AJUDA = {
    relacao:
        "Uma conta que estima o valor de uma tag a partir de outras. Se o valor medido ficar longe do estimado " +
        "por alguns minutos, a IA avisa.",
    tagPrevista:
        "A tag que a IA vai estimar e vigiar. O alarme aparece nela, mas o problema pode estar em qualquer tag " +
        "da relação.",
    nome: "Como a relação aparece na lista e na mensagem do alarme. Precisa ser único para a tag prevista.",
    entradas: "As tags usadas na conta. Escolha até 4 que se mexem junto com a tag prevista.",
    condicao:
        "Em que situação do equipamento a relação vale, por exemplo só a bomba B-01 ligada. Fora dela, " +
        "a relação não é usada. Para outra situação, crie outra relação.",
    respostaNoTempo:
        "Para tags que demoram a reagir, como temperatura. Deixe vazio se a tag prevista muda junto com as " +
        "entradas, como vazão e pressão.",
    tau:
        "Quanto a tag demora a reagir às entradas. Depois de um τ, ela já andou cerca de 63 % do caminho até " +
        "o novo valor; depois de 5, quase tudo. Exemplo: 45 para uma temperatura que leva perto de 4 horas " +
        "para estabilizar. Vazio: o estimado acompanha as entradas na hora.",
    sentido:
        "Salto de um minuto para o outro que o processo não consegue dar: costuma ser reinício ou erro de " +
        "medição. No salto, o estimado recomeça no valor medido e a relação não avisa por alguns minutos. " +
        "Escolha o lado em que o processo não varia tão rápido (um motor não esfria de repente: queda). " +
        "Uma falha que varie rápido nesse lado fica escondida.",
    multiplicador:
        "Tamanho do salto que conta como descontinuidade: quantas vezes a variação normal de um minuto. " +
        "Maior: só saltos grandes contam. Menor: saltos pequenos também contam. Vazio: padrão da IAApi (8, " +
        "se não foi mudado).",
    descontinuidades: "Quantos saltos desses houve no período. Em operação normal, o esperado é nenhum.",
    combinacoes:
        "Quanto tempo cada situação durou no período. Situação com pouco tempo dá pouca base para a conta.",
    periodo:
        "O intervalo usado para aprender a relação. Escolha operação normal, sem falhas, com pelo menos 5 horas " +
        "na situação escolhida.",
    r2: "Quanto a conta acompanha a tag, de 0 a 1. Perto de 1 é bom; abaixo de 0,9 a conta erra muito.",
    ativa: "Desativada, a relação fica guardada, mas a IA não a usa.",
    ultimaAlteracao: "Quando a relação mudou pela última vez: calibração, volta ao anterior, ativação ou desativação.",
    recalibrar: "Calcular a conta de novo com outro período.",
    duplicar: "Copia tags e período para criar a relação de outra situação do equipamento.",
    previa: "Uma simulação: mostra a conta calculada e como ela teria se comportado no período, sem mudar nada.",
    conta: "A conta que estima a tag prevista. Cada número diz quanto a tag de entrada pesa na conta.",
    graficoReal:
        "Linha azul: valor medido. Linha lilás tracejada: valor estimado pela conta. Quanto mais juntas, melhor. " +
        "Trechos vazios: sem leitura.",
    tolerancia: "Quanto a conta pode errar sem virar alarme: um múltiplo da variação normal do erro no período.",
    aplicabilidade:
        "Parte do período em que a relação pôde ser usada. Se o equipamento troca muito de situação, ela é " +
        "pouco usada.",
    folga:
        "O maior desvio do período comparado com a tolerância. Acima de 80 %, a operação normal já chega " +
        "perto do alarme.",
    pontos: "Minutos do período usados na conta: os que têm todas as tags e estão na condição escolhida.",
    janela: "O desvio é a média do erro nestes últimos minutos (suaviza o ruído de um minuto só).",
    persistencia: "Quantos minutos seguidos o desvio precisa ficar fora da tolerância para virar alarme.",
    situacoes: "Quanto tempo cada situação do equipamento durou no período da prévia.",
    comparacao: "A relação gravada hoje ao lado da que este período daria.",
    validade:
        "A prévia fica guardada por pouco tempo para ser aplicada exatamente como está. Depois disso, gere outra.",
};

// Ajuda do gráfico do desvio: usa a janela e a persistência da prévia.
export function ajudaGraficoDesvio(janela: number, persistencia: number): string {
    return (
        `Diferença média entre o medido e o estimado nos últimos ${janela} minutos. Faixa verde: tolerância. ` +
        `Se a linha ficar fora da faixa por ${persistencia} minutos seguidos, a IA avisa. Trechos vazios: fora ` +
        "da situação escolhida ou sem leitura."
    );
}

// Aviso fixo: a chave AnomalyDetection:RelacaoTags começa desligada na IAApi.
export const TEXTO_CHAVE =
    "A relação só gera alarmes se a detecção por relação estiver ligada para este cliente na IAApi.";
