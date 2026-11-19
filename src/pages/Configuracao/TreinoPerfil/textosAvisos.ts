import type { AvisoTreinoPerfil } from "../../../services/treinoPerfil";

// Avisos da API (códigos estáveis, PLANO_PRODUTO §3.2 e §9.2) reescritos para quem não é
// técnico. O código e o texto original da API ficam em "Detalhes técnicos".
// Código desconhecido: usa o texto da API.

function n(valor: number | null, casas = 0): string | null {
    if (valor === null || !Number.isFinite(valor)) return null;
    return valor.toLocaleString("pt-BR", { maximumFractionDigits: casas });
}

interface TextoAviso {
    titulo: string;
    texto: (aviso: AvisoTreinoPerfil) => string;
}

const TEXTOS: Record<string, TextoAviso> = {
    periodo_curto: {
        titulo: "Período curto",
        texto: (a) =>
            `O período escolhido tem ${n(a.valor, 1) ?? "menos de 24"} horas. O ideal é pelo menos 24 horas, ` +
            "para incluir o dia e a noite.",
    },
    buraco: {
        titulo: "Leituras faltando",
        texto: () =>
            "Faltam leituras em parte do período. O resultado pode não representar a operação inteira.",
    },
    maioria_zeros: {
        titulo: "Muito tempo zerada",
        texto: (a) =>
            `A tag ficou em zero ${n(a.valor) ? `em ${n(a.valor)} % do tempo` : "a maior parte do tempo"}. ` +
            "O novo perfil pode descrever o equipamento parado, e não funcionando.",
    },
    valor_congelado: {
        titulo: "Valor travado",
        texto: (a) =>
            `O valor ficou no mesmo número por ${n(a.valor) ?? "muitos"} minutos seguidos. Pode ser sensor travado.`,
    },
    pontos_removidos: {
        titulo: "Leituras descartadas",
        texto: (a) =>
            `${n(a.valor) ? `${n(a.valor)} % das leituras foram descartadas` : "Muitas leituras foram descartadas"} ` +
            "por fugirem do padrão. Pode ser um comportamento normal ficando de fora, como o período da noite.",
    },
    anomalias_no_periodo: {
        titulo: "Anomalias no período",
        texto: (a) =>
            `A IA registrou ${n(a.valor) ?? "alguma"} anomalia(s) nesta tag durante o período. Se houve falha, ` +
            "o novo perfil pode aprender a falha como se fosse normal.",
    },
    mudanca_grande: {
        titulo: "Mudança grande",
        texto: () =>
            "O novo perfil é bem diferente do atual. Isso é esperado se o perfil atual estava ruim; confira no " +
            "gráfico se a faixa nova faz sentido.",
    },
    tag_com_estados: {
        titulo: "Liga e desliga",
        texto: (a) =>
            `A tag alterna entre funcionando e parada${n(a.valor) ? ` (em zero ${n(a.valor)} % do tempo)` : ""}. ` +
            "A faixa normal mistura os dois estados.",
    },
    regime_ativo: {
        titulo: "Regime operacional",
        texto: () =>
            "Esta tag usa regime operacional: a faixa mostrada vale só quando o regime não se aplica.",
    },
};

export function tituloAviso(aviso: AvisoTreinoPerfil): string {
    return TEXTOS[aviso.codigo]?.titulo ?? "Atenção";
}

export function textoAviso(aviso: AvisoTreinoPerfil): string {
    return TEXTOS[aviso.codigo]?.texto(aviso) ?? aviso.mensagem;
}
