import type { CarregarFake, Resposta } from "./treinoPerfil";
import { requisitar } from "./treinoPerfil";

// Leituras das Anomalias e do diagnóstico, só leitura:
//   GET /api/anomalias                         (AnomaliaController.Listar; aceita ?clienteId=)
//   GET /api/anomalias/{id}/feedback           (FeedbackAnomaliaController)
//   GET /api/tags/historico/{clienteId}/{tag}  (TagHistoricoController; ?horas= a partir de agora)
// Registrar feedback (FeedbackAnomaliaDialog) GRAVA e continua indo direto à API.

export interface FeedbackSemelhante {
    totalOcorrencias: number;
    motivoMaisComum: string;
    percentual: number;
    mensagem: string;
}

// Uma leitura gravada (a IAApi grava todas, normais inclusive).
export interface AnomaliaRegistrada {
    id: number;
    clienteId: string;
    tagName: string;
    tipoTag: string;
    valor: number;
    score: number;
    ehAnomalia: boolean;
    // Com regra confirmada vem em português, com "Ações recomendadas" no fim (BACKLOG 43.G1 da IAApi).
    mensagem: string;
    criticidade: string | null;
    riscoProcesso: number;
    classificacaoRisco: string | null;
    tendenciaRisco: string | null;
    tendenciaValor: string | null;
    dataDeteccao: string;
    feedbackSemelhante: FeedbackSemelhante | null;
}

export interface FeedbackAnomalia {
    id: number;
    anomaliaId: number;
    tagName: string;
    categoriaFalha: string | null;
    tipoFalha: string | null;
    descricao: string | null;
    acaoTomada: string | null;
    dataRegistro: string;
}

export interface PontoHistorico {
    dataHora: string;
    valor: number;
}

// VITE_ANOMALIAS_FAKE=1: respostas montadas no navegador, sem nenhuma chamada à API, para essas três
// leituras. O módulo falso só é carregado (e só entra no build) com a variável ligada.
export const anomaliasModoFake = import.meta.env.VITE_ANOMALIAS_FAKE === "1";

const fakeAnomalias: CarregarFake = anomaliasModoFake
    ? async () => (await import("./anomalias.fake")).responderFake
    : null;

function dadosOuErro<T>(resposta: Resposta<T>): T {
    if (resposta.status === 200) return resposta.data;

    const corpo = resposta.data as { erro?: string } | null;
    throw new Error(corpo?.erro || `A API respondeu ${resposta.status}.`);
}

// GET /api/anomalias (sem clienteId: todos os clientes).
export async function listarAnomalias(clienteId?: string): Promise<AnomaliaRegistrada[]> {
    const url = clienteId ? `/anomalias?clienteId=${encodeURIComponent(clienteId)}` : "/anomalias";
    return dadosOuErro(await requisitar<AnomaliaRegistrada[]>(clienteId ?? "", "get", url, undefined, fakeAnomalias));
}

export async function listarFeedbacksAnomalia(anomaliaId: number): Promise<FeedbackAnomalia[]> {
    return dadosOuErro(
        await requisitar<FeedbackAnomalia[]>("", "get", `/anomalias/${anomaliaId}/feedback`, undefined, fakeAnomalias)
    );
}

// A lista vem dentro de "historico".
export async function lerHistoricoTag(clienteId: string, tagName: string, horas: number): Promise<PontoHistorico[]> {
    const url = `/tags/historico/${encodeURIComponent(clienteId)}/${encodeURIComponent(tagName)}?horas=${horas}`;
    const dados = dadosOuErro(
        await requisitar<{ historico?: PontoHistorico[] }>(clienteId, "get", url, undefined, fakeAnomalias)
    );
    return dados.historico ?? [];
}
