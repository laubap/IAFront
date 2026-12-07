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
    // CONTRATO_TELAS_DEMO §E. Só informa: não muda o candidato nem o que é gravado. Ausente (API sem o campo)
    // ou null (tag sem regime ativo, ou simulação bloqueada): a tela não mostra a seção.
    estadosRegime?: EstadosRegime | null;
}

// Um estado do regime no período: "TAG42=2|TAG43=0|TAG46=450" (valor do mapa; sem mapa, o valor lido).
export interface EstadoRegimeTreino {
    chave: string;
    pontos: number;
    minutos: number;
    // Faixa da tag no estado, na escala da leitura (a mesma do candidato), antes do IQR.
    p5: number;
    mediana: number;
    p95: number;
    // Quantos pontos o IQR tiraria só neste estado; null com menos de 10 pontos.
    pontosRemovidosIqr: number | null;
    // estado_poucas_amostras quando pontos < minimoAmostrasPorRegime.
    avisos: AvisoEstadoRegime[];
}

// Aviso da seção estadosRegime: o da simulação mais a chave do estado a que se refere (sempre preenchida).
export interface AvisoEstadoRegime extends AvisoTreinoPerfil {
    chave: string;
}

export interface EstadosRegime {
    // Tags de regime, na ordem (1 = a do cadastro do regime).
    componentes: string[];
    minimoAmostrasPorRegime: number;
    pontosSemEstado: number;
    // Do mais frequente para o menos.
    estados: EstadoRegimeTreino[];
    // estado_ausente: combinação dos mapas que não aparece no período (só quando todos os componentes têm mapa).
    avisos: AvisoEstadoRegime[];
    // A seção não pôde ser calculada (estados e avisos vêm []); o resto da simulação vale.
    erro: string | null;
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

// VITE_TREINO_ESTADOS_FAKE=1: a simulação (da API ou do modo falso) ganha estadosRegime de exemplo do PK2
// quando vier sem o campo (a branch principal da IAApi ainda não tem). Só o campo é falso.
export const treinoEstadosModoFake = import.meta.env.VITE_TREINO_ESTADOS_FAKE === "1";

export interface Resposta<T> {
    status: number;
    data: T;
}

export type Metodo = "get" | "post" | "patch" | "delete";

// Responde no lugar da IAApi, no navegador (modo de dados falsos de cada serviço).
export type ResponderFake = (
    metodo: Metodo,
    url: string,
    corpo: unknown,
    clienteId: string
) => Promise<Resposta<unknown>>;

// Carrega o módulo falso de um serviço; null = API real. Cada serviço monta o seu com
// "variavelLigada ? () => import(...) : null": com a variável desligada, o import some do build.
export type CarregarFake = (() => Promise<ResponderFake>) | null;

const fakeTreinoPerfil: CarregarFake = treinoPerfilModoFake
    ? async () => {
          const { responderFake } = await import("./treinoPerfil.fake");
          // O treino não usa patch nem delete.
          return (metodo, url, corpo, clienteId) =>
              metodo === "patch" || metodo === "delete"
                  ? Promise.resolve({ status: 405, data: { erro: "Método não usado no treino do perfil." } })
                  : responderFake(metodo, url, corpo, clienteId);
      }
    : null;

// 4xx voltam como resposta (o contrato usa 400/404/409 com corpo); 5xx e rede lançam erro.
// clienteId só é usado pelo modo falso (a API real não o recebe em GET /tags e /tags/perfis).
// Exportado para outros serviços da Configuração (ex.: relações entre tags), que passam o
// próprio módulo falso em "fake"; sem ele, vale o do treino do perfil.
export async function requisitar<T>(
    clienteId: string,
    metodo: Metodo,
    url: string,
    corpo?: unknown,
    fake: CarregarFake = fakeTreinoPerfil
): Promise<Resposta<T>> {
    if (fake) {
        const responder = await fake();
        return (await responder(metodo, url, corpo, clienteId)) as Resposta<T>;
    }

    const response = await api.request<T>({
        method: metodo,
        url,
        data: corpo,
        validateStatus: (status) => status < 500,
    });

    return { status: response.status, data: response.data };
}

export function erroDaResposta(resposta: Resposta<unknown>): Error {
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

    if (resposta.status === 200) return comEstadosFake(resposta.data);

    if (resposta.status === 400 && Array.isArray(resposta.data?.bloqueios)) {
        return resposta.data;
    }

    throw erroDaResposta(resposta);
}

// Com VITE_TREINO_ESTADOS_FAKE=1, preenche estadosRegime só quando a resposta veio sem ele.
// Com a variável desligada, o import some do build (como nos outros modos falsos).
const carregarEstadosFake = treinoEstadosModoFake ? () => import("./treinoEstados.fake") : null;

async function comEstadosFake(simulacao: SimulacaoPerfil): Promise<SimulacaoPerfil> {
    if (!carregarEstadosFake || simulacao.estadosRegime != null) return simulacao;

    const { estadosRegimeFake } = await carregarEstadosFake();
    return { ...simulacao, estadosRegime: estadosRegimeFake(simulacao) };
}

// VITE_PERMITIR_GRAVAR_PERFIL=1: libera "Aplicar" e "Voltar ao anterior", que mudam a detecção.
// Desligada por padrão, para não gravar por engano durante testes.
export const gravarPerfilPermitido = import.meta.env.VITE_PERMITIR_GRAVAR_PERFIL === "1";

interface RespostaGravacao {
    mensagem: string;
    gravado: boolean;
    simulacaoId: string;
    clienteId: string;
    tagName: string;
    inicio: string | null;
    fim: string | null;
    perfil: PerfilTag;
    carimboPerfilAtual: string;
}

export type ResultadoGravacao =
    | { tipo: "gravado"; mensagem: string; perfil: PerfilTag; carimbo: string }
    // 409 simulacao_desconhecida_ou_vencida: id vencido, já usado ou perdido num reinício da API.
    | { tipo: "previa_vencida"; mensagem: string }
    // 409 perfil_atual_mudou: o perfil mudou desde a prévia (o id é consumido).
    | { tipo: "perfil_mudou"; mensagem: string };

function motivoDe(resposta: Resposta<unknown>): string | undefined {
    return (resposta.data as { motivo?: string } | null)?.motivo;
}

function mensagemDe(resposta: Resposta<unknown>): string {
    return (resposta.data as { erro?: string } | null)?.erro ?? "";
}

// POST /api/tags/treinar-perfil { clienteId, tagName, simulacaoId, gravar: true }.
// MUDA A DETECÇÃO: grava exatamente o candidato da prévia. 400 vira erro.
export async function gravarSimulacao(
    clienteId: string,
    tagName: string,
    simulacaoId: string
): Promise<ResultadoGravacao> {
    const resposta = await requisitar<RespostaGravacao>(clienteId, "post", "/tags/treinar-perfil", {
        clienteId,
        tagName,
        simulacaoId,
        gravar: true,
    });

    if (resposta.status === 200) {
        return {
            tipo: "gravado",
            mensagem: resposta.data.mensagem,
            perfil: resposta.data.perfil,
            carimbo: resposta.data.carimboPerfilAtual,
        };
    }

    if (resposta.status === 409) {
        return motivoDe(resposta) === "perfil_atual_mudou"
            ? { tipo: "perfil_mudou", mensagem: mensagemDe(resposta) }
            : { tipo: "previa_vencida", mensagem: mensagemDe(resposta) };
    }

    throw erroDaResposta(resposta);
}

export type ResultadoRestauracao =
    | { tipo: "restaurado"; mensagem: string; consulta: PerfilTagConsulta }
    // 409 perfil_atual_mudou: o carimbo que a tela tem está velho.
    | { tipo: "perfil_mudou"; mensagem: string }
    // 404 sem_versao_anterior / sem_perfil_atual.
    | { tipo: "sem_versao_anterior"; mensagem: string }
    | { tipo: "sem_perfil_atual"; mensagem: string };

// POST /api/tags/perfis/{clienteId}/{tagName}/restaurar-anterior { carimboAtual }.
// MUDA A DETECÇÃO: volta à versão anterior e guarda a que estava em uso (voltar de novo desfaz).
export async function restaurarAnterior(
    clienteId: string,
    tagName: string,
    carimboAtual: string
): Promise<ResultadoRestauracao> {
    const resposta = await requisitar<PerfilTagConsulta & { mensagem: string }>(
        clienteId,
        "post",
        `/tags/perfis/${encodeURIComponent(clienteId)}/${encodeURIComponent(tagName)}/restaurar-anterior`,
        { carimboAtual }
    );

    if (resposta.status === 200) {
        const { mensagem, ...consulta } = resposta.data;
        return {
            tipo: "restaurado",
            mensagem,
            consulta: {
                clienteId: consulta.clienteId,
                tagName: consulta.tagName,
                perfil: consulta.perfil,
                carimbo: consulta.carimbo,
                versaoAnterior: consulta.versaoAnterior,
            },
        };
    }

    const motivo = motivoDe(resposta);

    if (resposta.status === 409 && motivo === "perfil_atual_mudou") {
        return { tipo: "perfil_mudou", mensagem: mensagemDe(resposta) };
    }

    if (resposta.status === 404 && motivo === "sem_versao_anterior") {
        return { tipo: "sem_versao_anterior", mensagem: mensagemDe(resposta) };
    }

    if (resposta.status === 404 && motivo === "sem_perfil_atual") {
        return { tipo: "sem_perfil_atual", mensagem: mensagemDe(resposta) };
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
