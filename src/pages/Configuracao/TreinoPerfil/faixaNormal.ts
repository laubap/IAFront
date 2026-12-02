import type { PerfilTag, PontoSeriePerfil } from "../../../services/treinoPerfil";
import { lerUnidade } from "../../../utils/unidade";

// Faixa normal aproximada: valor típico ± K × variação normal (média ± 3σ).
// K = AnomalyDetection:ZScoreThreshold (3,0 no appsettings da IAApi; a API não o devolve).
// É aproximação: a detecção também usa deadband e regime.
export const K_DESVIOS = 3;

export const LEGENDA_APROXIMACAO =
    `Faixa normal = valor típico ± ${K_DESVIOS} × variação normal. ` +
    "Aproximação; a detecção também usa deadband e regime.";

export interface Faixa {
    min: number;
    max: number;
    // Limite de baixo antes do corte em zero (igual a min quando não houve corte).
    minSemCorte: number;
}

// cortarEmZero: a tag nunca tem valor negativo (ver serieSemNegativos e perfilSemNegativos);
// aí o limite de baixo não passa de zero, para não mostrar "normal entre −5 e 12" numa vazão.
export function faixaNormal(
    perfil: Pick<PerfilTag, "media" | "desvioPadrao">,
    cortarEmZero = false
): Faixa {
    const minSemCorte = perfil.media - K_DESVIOS * perfil.desvioPadrao;

    return {
        min: cortarEmZero ? Math.max(0, minSemCorte) : minSemCorte,
        max: perfil.media + K_DESVIOS * perfil.desvioPadrao,
        minSemCorte,
    };
}

export function faixaFoiCortada(faixa: Faixa): boolean {
    return faixa.min !== faixa.minSemCorte;
}

// Na prévia: nenhum valor negativo na série do período.
export function serieSemNegativos(serie: PontoSeriePerfil[]): boolean {
    return serie.length > 0 && serie.every((ponto) => ponto.valor >= 0);
}

// Fora da prévia (sem período): mínimo do perfil (calculado depois da limpeza IQR) não negativo.
export function perfilSemNegativos(perfil: Pick<PerfilTag, "minimo">): boolean {
    return perfil.minimo >= 0;
}

export const TEXTO_CORTE_PERIODO =
    "O limite de baixo das faixas foi cortado em zero porque a tag não teve nenhum valor negativo no período";

export const TEXTO_CORTE_PERFIL =
    "O limite de baixo foi cortado em zero porque o mínimo do perfil (depois da limpeza) não é negativo";

// Número para leigos: 3 algarismos significativos (52,09 → 52,1; 0,0412 → 0,0412).
export function numeroSimples(valor: number): string {
    if (!Number.isFinite(valor)) return "—";
    if (Math.abs(valor) >= 1000) return valor.toLocaleString("pt-BR", { maximumFractionDigits: 0 });

    return valor.toLocaleString("pt-BR", { maximumSignificantDigits: 3 });
}

export function faixaEmTexto(faixa: Faixa, unidade?: string): string {
    const sufixo = unidade ? ` ${unidade}` : "";
    return `${numeroSimples(faixa.min)} e ${numeroSimples(faixa.max)}${sufixo}`;
}

// O mesmo em escala de engenharia: "% x10" divide por 10 e mostra "%" (utils/unidade). O perfil vem na escala
// da leitura; só a tela converte.
export function faixaEmEngenharia(faixa: Faixa, unidadeCatalogo?: string): string {
    const { base, fator } = lerUnidade(unidadeCatalogo);
    return faixaEmTexto(
        { min: faixa.min / fator, max: faixa.max / fator, minSemCorte: faixa.minSemCorte / fator },
        base || undefined
    );
}

// Só para desenhar: períodos longos têm até ~10 mil pontos (7 dias, 1 por minuto).
// Agrupa em trechos e guarda o mínimo e o máximo de cada um, na ordem do tempo,
// para nenhum pico sumir do gráfico. A série tem de estar em ordem de tempo.
// Genérica: valorDe diz qual valor medir (ex.: p => p.valor; na relação, o desvio).
// Valor nulo (minuto sem leitura ou fora da condição): o 1º nulo do trecho também
// fica, para o buraco continuar aparecendo no gráfico.
export function reduzirSerie<T>(serie: T[], valorDe: (ponto: T) => number | null, maximo = 1500): T[] {
    if (serie.length <= maximo) return serie;

    const tamanho = Math.ceil(serie.length / Math.floor(maximo / 2));
    const reduzida: T[] = [];

    for (let inicio = 0; inicio < serie.length; inicio += tamanho) {
        const fim = Math.min(inicio + tamanho, serie.length);
        let menor = -1;
        let maior = -1;
        let nulo = -1;

        for (let i = inicio; i < fim; i++) {
            const valor = valorDe(serie[i]);
            if (valor === null) {
                if (nulo < 0) nulo = i;
                continue;
            }
            if (menor < 0 || valor < (valorDe(serie[menor]) as number)) menor = i;
            if (maior < 0 || valor > (valorDe(serie[maior]) as number)) maior = i;
        }

        const indices = [...new Set([menor, maior, nulo].filter((i) => i >= 0))].sort((a, b) => a - b);
        for (const i of indices) reduzida.push(serie[i]);
    }

    return reduzida;
}
