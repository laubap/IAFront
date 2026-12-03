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
    // Uma frase simples sobre o que o título quer dizer (dica do mouse); opcional.
    dica?: string;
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
        dica:
            "Leituras muito fora do comum ficaram de fora do cálculo da faixa normal, para picos e falhas não a " +
            "distorcerem.",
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
        dica: "A tag passa parte do tempo parada (em zero) e parte funcionando, como um equipamento que liga e desliga.",
        texto: (a) =>
            `A tag alterna entre funcionando e parada${n(a.valor) ? ` (em zero ${n(a.valor)} % do tempo)` : ""}. ` +
            "A faixa normal mistura os dois estados.",
    },
    regime_ativo: {
        titulo: "Regime operacional",
        dica:
            "A tag tem uma faixa normal própria para certas situações da planta (ex.: bomba ligada); nelas vale a " +
            "faixa do regime, e não a deste perfil.",
        texto: () =>
            "Esta tag usa regime operacional: a faixa mostrada vale só quando o regime não se aplica.",
    },
};

// Relações entre tags (BACKLOG 45 da IAApi): códigos próprios e os comuns com outro sentido
// (a relação envolve a tag prevista e as entradas, não uma tag só). Os outros vêm de TEXTOS.
const TEXTOS_RELACAO: Record<string, TextoAviso> = {
    r2_baixo: {
        titulo: "A conta acompanha pouco a tag",
        texto: (a) =>
            (a.valor === null
                ? "A tag prevista não variou no período, então não dá para medir o quanto a conta a acompanha. "
                : `R² de ${n(a.valor, 3)}; o ideal é ${n(a.limite, 2) ?? "0,9"} ou mais. `) +
            "Tente outras entradas ou uma condição de estado.",
    },
    pouco_aplicavel: {
        titulo: "Relação pouco usada",
        texto: (a) =>
            `Só ${n(a.valor, 1) ?? "uma pequena parte"} % do período pôde ser avaliado ` +
            `(o ideal é ${n(a.limite) ?? "20"} % ou mais). O equipamento troca muito de situação ou faltam ` +
            "leituras, e a relação ficaria pouco tempo em uso.",
    },
    folga_baixa: {
        titulo: "Pouca folga até o alarme",
        texto: (a) =>
            `No próprio período normal, o desvio chegou a ${a.valor === null ? "perto" : `${n(a.valor * 100)} %`} ` +
            "da tolerância. Pode haver alarme sem falha.",
    },
    estados_misturados: {
        titulo: "Situações misturadas",
        texto: (a) =>
            `O equipamento passou por ${n(a.valor) ?? "várias"} situações no período e não há condição ` +
            "escolhida: a conta mistura as situações. Escolha uma condição (uma relação por situação).",
    },
    buraco: {
        titulo: "Leituras faltando",
        texto: () =>
            "Faltam leituras desta tag em parte do período. A conta pode não representar a operação inteira.",
    },
    anomalias_no_periodo: {
        titulo: "Anomalias no período",
        texto: (a) =>
            `A IA registrou ${n(a.valor) ?? "alguma"} anomalia(s) na tag prevista ou nas entradas durante o ` +
            "período. Se houve falha, a conta pode aprender a falha como se fosse normal.",
    },
    minutos_na_condicao: {
        titulo: "Tempo na condição",
        texto: (a) =>
            `A condição escolhida valeu em ${n(a.valor, 1) ?? "parte"} % do período. Só esses minutos entram ` +
            "na conta.",
    },
    estados_nao_conferidos: {
        titulo: "Situações não conferidas",
        texto: () =>
            "Não foi possível ler as tags de estado no período, então a mistura de situações não foi conferida.",
    },
};

// Contexto da tela: "perfil" (Treino do perfil, padrão) ou "relacao" (Relações entre tags).
export type ContextoAviso = "perfil" | "relacao";

function textoDe(aviso: AvisoTreinoPerfil, contexto: ContextoAviso): TextoAviso | undefined {
    return (contexto === "relacao" ? TEXTOS_RELACAO[aviso.codigo] : undefined) ?? TEXTOS[aviso.codigo];
}

export function tituloAviso(aviso: AvisoTreinoPerfil, contexto: ContextoAviso = "perfil"): string {
    return textoDe(aviso, contexto)?.titulo ?? "Atenção";
}

export function dicaAviso(aviso: AvisoTreinoPerfil, contexto: ContextoAviso = "perfil"): string | undefined {
    return textoDe(aviso, contexto)?.dica;
}

export function textoAviso(aviso: AvisoTreinoPerfil, contexto: ContextoAviso = "perfil"): string {
    return textoDe(aviso, contexto)?.texto(aviso) ?? aviso.mensagem;
}
