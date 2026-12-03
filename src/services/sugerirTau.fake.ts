// Modo de dados falsos do "Sugerir τ" das Relações entre tags (VITE_SUGERIR_TAU_FAKE=1).
// Responde no lugar da IAApi, no navegador, com o corpo do contrato proposto. Nenhuma chamada sai daqui.
//
// POST relacoes-tags/{cliente}/sugerir-tau. Cenários, pela tag prevista (com ou sem o prefixo do cliente):
//   TAG34   confiável: mínimo claro em 44,8 min (erro médio 3,1 °C com τ = 0, 1,1 °C no mínimo);
//   outras  curva achatada: o τ não muda o erro; confiavel = false, tauSugeridoMin null.
// τ de 0 a 120 min, de 5 em 5; erro médio em °C. Sem prevista, sem entradas ou com o fim antes do início:
// 400 { erro }, como a API.

import type { SugerirTauPedido, SugestaoTau } from "./relacoesTags";
import type { Metodo, Resposta } from "./treinoPerfil";

const ATRASO_MS = 600;
const TAUS = Array.from({ length: 25 }, (_, indice) => indice * 5);

function esperar(ms: number) {
    return new Promise((resolve) => setTimeout(resolve, ms));
}

const duasCasas = (valor: number) => Math.round(valor * 100) / 100;

function confiavel(): SugestaoTau {
    const minimo = 44.8;
    return {
        tauSugeridoMin: minimo,
        confiavel: true,
        unidade: "°C",
        motivo:
            `O erro médio da previsão cai até τ ≈ ${String(minimo).replace(".", ",")} min e volta a subir depois: ` +
            "o mínimo é claro neste período.",
        curva: TAUS.map((tau) => ({ tauMin: tau, erro: duasCasas(1.1 + 2 * ((tau - minimo) / minimo) ** 2) })),
    };
}

function achatada(): SugestaoTau {
    return {
        tauSugeridoMin: null,
        confiavel: false,
        unidade: "°C",
        motivo:
            "Curva achatada: o tempo de atraso não faz diferença neste período; escolha pela experiência do processo.",
        // Quase plana, com uma oscilação pequena (sem mínimo de verdade).
        curva: TAUS.map((tau) => ({ tauMin: tau, erro: duasCasas(2.4 + 0.04 * Math.sin(tau / 9)) })),
    };
}

export async function responderFake(
    metodo: Metodo,
    url: string,
    corpo: unknown
): Promise<Resposta<unknown>> {
    await esperar(ATRASO_MS);

    if (metodo !== "post" || !url.endsWith("/sugerir-tau")) {
        return { status: 404, data: { erro: "Rota não existe no modo de dados falsos." } };
    }

    const pedido = corpo as Partial<SugerirTauPedido> | null;
    const prevista = (pedido?.tagPrevista ?? "").trim().toUpperCase();
    if (!prevista) return { status: 400, data: { erro: "Informe a tag prevista." } };
    if (!pedido?.entradas?.length) return { status: 400, data: { erro: "Informe pelo menos uma entrada." } };
    if (!(new Date(pedido.fim ?? "").getTime() > new Date(pedido.inicio ?? "").getTime())) {
        return { status: 400, data: { erro: "O fim do período deve ser depois do início." } };
    }

    const curta = prevista.slice(prevista.lastIndexOf(".") + 1);
    return { status: 200, data: curta === "TAG34" ? confiavel() : achatada() };
}
