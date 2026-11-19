import { isAxiosError } from "axios";

import { api } from "./api";

// Treino do perfil (PLANO_PRODUTO §3.1; BACKLOG 37, D4). Tipos espelham os DTOs da IAApi:
// TagPerfilIa, PerfilTagConsulta/VersaoPerfilResumo e SimulacaoPerfilResultado.
// Datas da API vêm em horário local do PC, sem fuso ("2026-11-12T15:00:00").

// Perfil completo (todas as colunas de PerfisIa). Percentuais em 0–100.
export interface PerfilTag {
    id: number;
    clienteId: string;
    tagName: string;
    media: number;
    desvioPadrao: number;
    minimo: number;
    maximo: number;
    amplitude: number;
    percentualZeros: number;
    variacaoMedia: number;
    quantidadePicos: number;
    totalRegistrosHistorico: number;
    totalRegistrosUsados: number;
    totalOutliersRemovidos: number;
    variacaoMinimaRelevante: number;
    deadbandSugerido: number;
    confiancaDeadband: number;
    variacaoMinimaCalculadaAutomaticamente: boolean;
    justificativaDeadbandSugerido: string | null;
    dataTreinamento: string;
}

// Item de GET /api/tags/perfis (não traz VariacaoMinimaRelevante nem ConfiancaDeadband).
export type PerfilListado = Omit<
    PerfilTag,
    | "variacaoMinimaRelevante"
    | "deadbandSugerido"
    | "confiancaDeadband"
    | "variacaoMinimaCalculadaAutomaticamente"
    | "justificativaDeadbandSugerido"
>;

// Item de GET /api/tags (TagIaConfig).
export interface TagIaConfig {
    id: number;
    clienteId: string;
    tagName: string;
    iaAtiva: boolean;
    dataConfiguracao: string;
}

export interface VersaoPerfilResumo {
    id: number;
    // Operação que substituiu este conteúdo: gravacao, treino_24h, retreino_24h, restauracao.
    origem: string;
    dataVersao: string;
    periodoInicio: string | null;
    periodoFim: string | null;
    simulacaoId: string | null;
    dataTreinamento: string;
    totalRegistrosUsados: number;
    media: number;
    desvioPadrao: number;
    variacaoMinimaRelevante: number;
    confiancaDeadband: number;
}

export interface PerfilTagConsulta {
    clienteId: string;
    tagName: string;
    perfil: PerfilTag;
    carimbo: string;
    versaoAnterior: VersaoPerfilResumo | null;
}

export interface AvisoTreinoPerfil {
    codigo: string;
    mensagem: string;
    valor: number | null;
    limite: number | null;
}

export interface PontoSeriePerfil {
    dataHora: string;
    valor: number;
}

// Resposta da simulação: 200 sem bloqueios, ou 400 com o mesmo corpo e bloqueios.
export interface SimulacaoPerfil {
    mensagem: string;
    gravado: boolean;
    clienteId: string;
    tagName: string;
    inicio: string;
    fim: string;
    pontosRecebidos: number | null;
    pontosUsados: number | null;
    pontosRemovidos: number | null;
    perfilAtual: PerfilTag | null;
    candidato: PerfilTag | null;
    bloqueios: string[];
    avisos: AvisoTreinoPerfil[];
    informacoes: AvisoTreinoPerfil[];
    serie: PontoSeriePerfil[];
    detalheBridge: string | null;
    simulacaoId: string | null;
    validaAte: string | null;
    carimboPerfilAtual: string | null;
}

// Linha da lista da tela: tags configuradas do cliente juntadas com os perfis.
export interface TagTreino {
    tagName: string;
    configurada: boolean;
    iaAtiva: boolean | null;
    perfil: PerfilListado | null;
}

// VITE_TREINO_PERFIL_FAKE=1: respostas montadas no navegador, sem nenhuma chamada à API.
// O módulo falso só é carregado (e só entra no build) com a variável ligada.
export const treinoPerfilModoFake = import.meta.env.VITE_TREINO_PERFIL_FAKE === "1";

interface Resposta<T> {
    status: number;
    data: T;
}

// 4xx voltam como resposta (o contrato usa 400/404/409 com corpo); 5xx e rede lançam erro.
// clienteId só é usado pelo modo falso (a API real não o recebe em GET /tags e /tags/perfis).
async function requisitar<T>(
    clienteId: string,
    metodo: "get" | "post",
    url: string,
    corpo?: unknown
): Promise<Resposta<T>> {
    if (treinoPerfilModoFake) {
        const { responderFake } = await import("./treinoPerfil.fake");
        return (await responderFake(metodo, url, corpo, clienteId)) as Resposta<T>;
    }

    const response = await api.request<T>({
        method: metodo,
        url,
        data: corpo,
        validateStatus: (status) => status < 500,
    });

    return { status: response.status, data: response.data };
}

function erroDaResposta(resposta: Resposta<unknown>): Error {
    const corpo = resposta.data as { erro?: string } | null;
    return new Error(corpo?.erro || `A API respondeu ${resposta.status}.`);
}

export function mensagemDeErro(error: unknown): string {
    if (isAxiosError(error)) {
        const corpo = error.response?.data as { erro?: string; title?: string } | undefined;
        return corpo?.erro || corpo?.title || error.message;
    }

    return error instanceof Error ? error.message : String(error);
}

// GET /api/tags e GET /api/tags/perfis devolvem todos os clientes: filtra pelo cliente aqui.
export function juntarTagsEPerfis(
    clienteId: string,
    configs: TagIaConfig[],
    perfis: PerfilListado[]
): TagTreino[] {
    const porTag = new Map<string, TagTreino>();

    for (const config of configs.filter((item) => item.clienteId === clienteId)) {
        porTag.set(config.tagName.toUpperCase(), {
            tagName: config.tagName,
            configurada: true,
            iaAtiva: config.iaAtiva,
            perfil: null,
        });
    }

    for (const perfil of perfis.filter((item) => item.clienteId === clienteId)) {
        const chave = perfil.tagName.toUpperCase();
        const existente = porTag.get(chave);

        porTag.set(chave, {
            tagName: perfil.tagName,
            configurada: existente?.configurada ?? false,
            iaAtiva: existente?.iaAtiva ?? null,
            perfil,
        });
    }

    return [...porTag.values()].sort((a, b) =>
        a.tagName.localeCompare(b.tagName, "pt-BR", { numeric: true })
    );
}

export async function listarTagsTreino(clienteId: string): Promise<TagTreino[]> {
    const [configs, perfis] = await Promise.all([
        requisitar<TagIaConfig[]>(clienteId, "get", "/tags"),
        requisitar<PerfilListado[]>(clienteId, "get", "/tags/perfis"),
    ]);

    if (configs.status !== 200) throw erroDaResposta(configs);
    if (perfis.status !== 200) throw erroDaResposta(perfis);

    return juntarTagsEPerfis(clienteId, configs.data, perfis.data);
}

// GET /api/tags/perfis/{clienteId}/{tagName}. Só lê o banco. null = tag sem perfil.
export async function consultarPerfil(
    clienteId: string,
    tagName: string
): Promise<PerfilTagConsulta | null> {
    const resposta = await requisitar<PerfilTagConsulta>(
        clienteId,
        "get",
        `/tags/perfis/${encodeURIComponent(clienteId)}/${encodeURIComponent(tagName)}`
    );

    if (resposta.status === 200) return resposta.data;

    const motivo = (resposta.data as { motivo?: string } | null)?.motivo;
    if (resposta.status === 404 && motivo === "sem_perfil_atual") return null;

    throw erroDaResposta(resposta);
}

// POST /api/tags/treinar-perfil com inicio e fim: só simula, nunca grava.
// inicio/fim em horário local, sem fuso ("2026-11-12T15:00:00"). Com bloqueio,
// devolve o resultado com bloqueios (400 da API); outro 400 vira erro.
export async function simularPerfil(
    clienteId: string,
    tagName: string,
    inicio: string,
    fim: string
): Promise<SimulacaoPerfil> {
    const resposta = await requisitar<SimulacaoPerfil>(clienteId, "post", "/tags/treinar-perfil", {
        clienteId,
        tagName,
        inicio,
        fim,
    });

    if (resposta.status === 200) return resposta.data;

    if (resposta.status === 400 && Array.isArray(resposta.data?.bloqueios)) {
        return resposta.data;
    }

    throw erroDaResposta(resposta);
}

// Data em horário local, sem fuso, no formato que a API espera: "YYYY-MM-DDTHH:mm:ss".
export function textoLocal(data: Date): string {
    const d2 = (n: number) => String(n).padStart(2, "0");

    return (
        `${data.getFullYear()}-${d2(data.getMonth() + 1)}-${d2(data.getDate())}` +
        `T${d2(data.getHours())}:${d2(data.getMinutes())}:${d2(data.getSeconds())}`
    );
}
