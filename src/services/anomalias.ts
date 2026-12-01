import type { CarregarFake, Resposta } from "./treinoPerfil";
import { requisitar } from "./treinoPerfil";
import { agruparEpisodios } from "../utils/episodiosAnomalia";

// Leituras das Anomalias, do sino do topo e do diagnóstico, só leitura:
//   GET /api/anomalias                         (AnomaliaController.Listar; aceita ?clienteId= e ?desde=)
//   GET /api/anomalias/{id}/feedback           (FeedbackAnomaliaController)
//   GET /api/tags/historico/{clienteId}/{tag}  (TagHistoricoController; ?horas= a partir de agora)
// O sino não usa GET /api/notificacoes: ela não filtra por cliente e corta em 10 leituras de todos os
// clientes antes de qualquer agrupamento.
// Registrar feedback (FeedbackAnomaliaDialog) GRAVA e continua indo direto à API.

// Período das Anomalias e do sino (?desde=): VITE_ANOMALIAS_HORAS, padrão 24.
function lerHoras(texto: string | undefined): number {
    const numero = Number(texto?.trim().replace(",", "."));
    return Number.isFinite(numero) && numero > 0 ? numero : 24;
}

export const HORAS_ANOMALIAS_PADRAO = lerHoras(import.meta.env.VITE_ANOMALIAS_HORAS);

// VITE_MOSTRAR_RISCO_ANOMALIA=1: mostra o Risco (coluna e selo), o Score IA, o Risco processo e o Tipo da Tag
// nas Anomalias (lista e diagnóstico), no sino e no Dashboard, o painel "Prioridades da IA" do Dashboard,
// o Score no painel do processo e a Falha (cartão e probabilidade) nos painéis do processo e do equipamento.
// Desligada por padrão: tudo isso fica escondido (só na tela).
export const mostrarRiscoAnomalia = import.meta.env.VITE_MOSTRAR_RISCO_ANOMALIA === "1";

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

// Aviso do sino: um por episódio (utils/episodiosAnomalia), com os dados da leitura mais recente dele.
// chave = a do episódio (estável enquanto ele cresce); id = id da leitura; data = DataDeteccao.
export interface NotificacaoAnomalia {
    chave: string;
    leituras: number;
    id: number;
    titulo: string;
    mensagem: string;
    tagName: string;
    valor: number;
    score: number;
    risco: string | null;
    data: string;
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

// "2026-11-27T15:24:00": hora local, sem fuso (convenção de DataDeteccao e de ?desde= na IAApi).
export function dataLocalSemFuso(data: Date): string {
    const dois = (n: number) => String(n).padStart(2, "0");
    return (
        `${data.getFullYear()}-${dois(data.getMonth() + 1)}-${dois(data.getDate())}` +
        `T${dois(data.getHours())}:${dois(data.getMinutes())}:${dois(data.getSeconds())}`
    );
}

// GET /api/anomalias (sem clienteId: todos os clientes; desde: só DataDeteccao >= desde).
export async function listarAnomalias(clienteId?: string, desde?: Date): Promise<AnomaliaRegistrada[]> {
    const parametros = new URLSearchParams();
    if (clienteId) parametros.set("clienteId", clienteId);
    if (desde) parametros.set("desde", dataLocalSemFuso(desde));
    const consulta = parametros.toString();
    const url = consulta ? `/anomalias?${consulta}` : "/anomalias";
    return dadosOuErro(await requisitar<AnomaliaRegistrada[]>(clienteId ?? "", "get", url, undefined, fakeAnomalias));
}

// No máximo 10 avisos no sino, como a NotificacoesController da IAApi.
const MAXIMO_AVISOS_SINO = 10;

// Mesmo critério da NotificacoesController: anomalia ou risco alto/crítico.
function ehAvisavel(leitura: AnomaliaRegistrada): boolean {
    const risco = leitura.classificacaoRisco?.toLowerCase();
    return leitura.ehAnomalia || risco === "alto" || risco === "critico" || risco === "crítico";
}

// Sino do topo: só o cliente da tela, no período padrão das Anomalias, um aviso por episódio (o mais
// recente primeiro). Mesma leitura e mesma função de episódios da tela Anomalias, nos dois modos.
export async function listarNotificacoes(clienteId: string): Promise<NotificacaoAnomalia[]> {
    const leituras = await listarAnomalias(clienteId, new Date(Date.now() - HORAS_ANOMALIAS_PADRAO * 3_600_000));
    const avisaveis = leituras.filter(
        (leitura) => leitura.clienteId.toUpperCase() === clienteId.toUpperCase() && ehAvisavel(leitura)
    );

    return agruparEpisodios(avisaveis)
        .slice(0, MAXIMO_AVISOS_SINO)
        .map(({ chave, leituras: doEpisodio, maisRecente: a }) => ({
            chave,
            leituras: doEpisodio.length,
            id: a.id,
            titulo: a.ehAnomalia ? "Anomalia detectada" : "Risco elevado",
            mensagem: a.mensagem,
            tagName: a.tagName,
            valor: a.valor,
            score: a.score,
            risco: a.classificacaoRisco,
            data: a.dataDeteccao,
        }));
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
