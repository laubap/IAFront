// Frases curtas do ícone (?) da tela Relações entre tags.
export const AJUDA = {
    relacao:
        "Uma conta que estima o valor de uma tag a partir de outras. Se o valor medido ficar longe do estimado " +
        "por alguns minutos, a IA avisa.",
    tagPrevista:
        "A tag que a IA vai estimar e vigiar. O alarme aparece nela, mas o problema pode estar em qualquer tag " +
        "da relação.",
    entradas: "As tags usadas na conta. Escolha até 4 que se mexem junto com a tag prevista.",
    condicao:
        "Em que situação do equipamento a relação vale, por exemplo só a bomba B-01 ligada. Fora dela, " +
        "a relação não é usada. Para outra situação, crie outra relação.",
    r2: "Quanto a conta acompanha a tag, de 0 a 1. Perto de 1 é bom; abaixo de 0,9 a conta erra muito.",
    ativa: "Desativada, a relação fica guardada, mas a IA não a usa.",
    recalibrar: "Calcular a conta de novo com outro período.",
    duplicar: "Copia tags e período para criar a relação de outra situação do equipamento.",
};

// Aviso fixo: a chave AnomalyDetection:RelacaoTags começa desligada na IAApi.
export const TEXTO_CHAVE =
    "A relação só gera alarmes se a detecção por relação estiver ligada para este cliente na IAApi.";

// Ações que chegam nas próximas etapas (R2 em diante).
export const TEXTO_PROXIMA_ETAPA = "Chega na próxima etapa desta tela.";
