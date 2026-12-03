// IA × Alarmes do CLP: o que a IA viu e o que o CLP alarmou no mesmo período, em pares.
//   GET /api/comparacao-clp/{clienteId}?inicio=...&fim=...
// Contrato PROPOSTO (a IAApi ainda não tem a rota). Datas em horário local, sem fuso ("2026-12-02T16:39:00").
// Tags com o nome completo ("PK2.TAG23"). Período inválido (fim <= início, fim no futuro, mais de 7 dias):
// 400 { erro: "texto" }.
//
// VITE_COMPARACAO_CLP_FAKE=1: respostas montadas no navegador, sem nenhuma chamada à API.
// O módulo falso só é carregado (e só entra no build) com a variável ligada.

import type { CarregarFake } from "./treinoPerfil";
import { erroDaResposta, requisitar } from "./treinoPerfil";

export interface ResumoComparacaoClp {
    alarmesClp: number;
    anomaliasIa: number;
    // Pares em que a IA viu antes do CLP / no mesmo minuto / o CLP alarmou antes da IA.
    iaAntes: number;
    juntos: number;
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
    // ids dos eventos do outro lado (uma anomalia da IA pode ser par de vários alarmes do CLP); vazio sem par.
    pares: string[];
    // Quanto a IA veio antes do CLP, em minutos: positivo = IA antes, negativo = CLP antes, 0 = mesmo minuto;
    // null sem par. No evento da IA, em relação ao PRIMEIRO alarme do CLP dos pares (o mais cedo); no do
    // CLP, a daquele par.
    diferencaMin: number | null;
}

export interface EventoClp extends EventoBase {
    origem: "CLP";
    codigo: number;
    tags: string[];
}

// Onde o CLP alarma esta tag (arquivo técnico; opcional por tag).
export interface LimiteClp {
    valor: number;
    sentido: "abaixo" | "acima";
}

export interface EventoIa extends EventoBase {
    origem: "IA";
    anomaliaId: number;
    tag: string;
    // Opcionais: o valor da tag na anomalia e o limite do CLP para ela (null = sem limite no arquivo técnico).
    valor?: number | null;
    unidade?: string | null;
    limiteClp?: LimiteClp | null;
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

export type ResultadoComparacaoClp =
    | { tipo: "lido"; comparacao: ComparacaoClp }
    // 400: a API recusou o período; erro é o texto dela.
    | { tipo: "periodo_invalido"; erro: string };

// inicio e fim em horário local, sem fuso ("YYYY-MM-DDTHH:mm:ss").
export async function lerComparacaoClp(
    clienteId: string,
    inicio: string,
    fim: string
): Promise<ResultadoComparacaoClp> {
    const consulta = new URLSearchParams({ inicio, fim });
    const resposta = await requisitar<ComparacaoClp>(
        clienteId,
        "get",
        `/comparacao-clp/${encodeURIComponent(clienteId)}?${consulta}`,
        undefined,
        fakeComparacao
    );

    if (resposta.status === 200 && resposta.data?.resumo && Array.isArray(resposta.data.eventos)) {
        return { tipo: "lido", comparacao: resposta.data };
    }
    const erro = (resposta.data as { erro?: string } | null)?.erro;
    if (resposta.status === 400 && erro) return { tipo: "periodo_invalido", erro };
    throw erroDaResposta(resposta);
}
