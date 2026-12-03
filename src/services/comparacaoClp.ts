// IA × Alarmes do CLP: o que a IA viu e o que o CLP alarmou no mesmo período, em pares.
//   GET /api/comparacao-clp/{clienteId}?inicio=...&fim=...
// Contrato PROPOSTO (a IAApi ainda não tem a rota). Datas em horário local, sem fuso ("2026-12-02T16:39:00").
//
// VITE_COMPARACAO_CLP_FAKE=1: respostas montadas no navegador, sem nenhuma chamada à API.
// O módulo falso só é carregado (e só entra no build) com a variável ligada.

import type { CarregarFake } from "./treinoPerfil";
import { erroDaResposta, requisitar } from "./treinoPerfil";

export interface ResumoComparacaoClp {
    alarmesClp: number;
    anomaliasIa: number;
    // Pares em que a IA viu antes do CLP / o CLP alarmou antes da IA.
    iaAntes: number;
    clpAntes: number;
    // Sem par do outro lado.
    soIa: number;
    soClp: number;
    // false: o cliente não tem tags de alarme do CLP no arquivo técnico (não há o que comparar).
    configurado: boolean;
}

interface EventoBase {
    id: string;
    inicio: string;
    // null: ainda em aberto.
    fim: string | null;
    descricao: string;
    // id do evento do outro lado; null sem par.
    parId: string | null;
    // Quanto a IA veio antes do CLP, em minutos (positivo = IA antes); null sem par.
    diferencaMin: number | null;
}

export interface EventoClp extends EventoBase {
    origem: "CLP";
    codigo: number;
    tags: string[];
}

export interface EventoIa extends EventoBase {
    origem: "IA";
    anomaliaId: number;
    tag: string;
}

export type EventoComparacao = EventoClp | EventoIa;

export interface ComparacaoClp {
    resumo: ResumoComparacaoClp;
    eventos: EventoComparacao[];
}

export const comparacaoClpModoFake = import.meta.env.VITE_COMPARACAO_CLP_FAKE === "1";

const fakeComparacao: CarregarFake = comparacaoClpModoFake
    ? async () => (await import("./comparacaoClp.fake")).responderFake
    : null;

// inicio e fim em horário local, sem fuso ("YYYY-MM-DDTHH:mm:ss").
export async function lerComparacaoClp(clienteId: string, inicio: string, fim: string): Promise<ComparacaoClp> {
    const consulta = new URLSearchParams({ inicio, fim });
    const resposta = await requisitar<ComparacaoClp>(
        clienteId,
        "get",
        `/comparacao-clp/${encodeURIComponent(clienteId)}?${consulta}`,
        undefined,
        fakeComparacao
    );

    if (resposta.status === 200 && resposta.data?.resumo && Array.isArray(resposta.data.eventos)) {
        return resposta.data;
    }
    throw erroDaResposta(resposta);
}
