import type { CarregarFake, TagIaConfig } from "./treinoPerfil";
import { requisitar } from "./treinoPerfil";
import type { RotuloEstado } from "./relacoesTags";

// Regras cadastradas por tag (BACKLOG 43/44/45 da IAApi), só leitura: GET /api/regras-tags/{clienteId}
// (IAApi, DTOs/RegrasTagsConsulta.cs; BACKLOG 45.RT). "ligada" = a chave daquela regra está ligada para o
// cliente; false = a regra está cadastrada, mas desligada (não roda).

export interface FaixaValidaRegra {
    minimo: number;
    maximo: number;
    minimoIndicaFalha: boolean;
    maximoIndicaFalha: boolean;
    ligada: boolean;
}

export interface EstadoEquipamentoRegra {
    equipamento: string | null;
    // Valores que geram alerta, com o rótulo (null sem rótulo).
    estadosAnomalos: { valor: number; rotulo: string | null }[];
    // Rótulos de todos os valores do estado, na ordem cadastrada.
    rotulos: RotuloEstado[];
    ligada: boolean;
}

export interface ContadorVidaRegra {
    avancoEsperadoPorMinuto: number;
    // null = o contador não volta a 0.
    valorMaximo: number | null;
    ligada: boolean;
}

export interface ValorCongeladoRegra {
    minimoMinutos: number;
    ligada: boolean;
}

export interface BalancoMassaRegra {
    // nivel = a tag é o nível do reservatório; vazao = a tag é uma das vazões do balanço.
    papel: "nivel" | "vazao";
    // "tag=fator;..." (fator + entra, − sai).
    fluxos: string;
    // Tag de nível do balanço; só no papel vazao (a API omite quando não há).
    tagNivel?: string | null;
    ligada: boolean;
}

export interface RelacaoDaTag {
    id: number;
    nome: string;
    // prevista = a IA estima esta tag; entrada = esta tag ajuda a estimar outra.
    papel: "prevista" | "entrada";
    ativa: boolean;
}

export interface RegrasDaTag {
    tagName: string;
    // Avaliada só pelas regras (sem os detectores do perfil).
    somenteRegras: boolean;
    faixaValida?: FaixaValidaRegra | null;
    estadoEquipamento?: EstadoEquipamentoRegra | null;
    contadorVida?: ContadorVidaRegra | null;
    valorCongelado?: ValorCongeladoRegra | null;
    balancoMassa?: BalancoMassaRegra | null;
    relacoes: RelacaoDaTag[];
}

// Uma linha da lista de Tags: GET /api/tags/visao-cliente (IAApi, PerfilTagController).
// mensagemIA = campo Mensagem da última análise; com regra confirmada vem em português (BACKLOG 43.G1).
export interface TagVisaoCliente {
    id: number;
    clienteId: string;
    tagName: string;
    descricao: string | null;
    criticidade: string | null;
    equipamento: string | null;
    processo: string | null;
    status: string;
    ultimoValor: number | null;
    mensagemIA: string;
    ultimaAnalise: string | null;
    perfilTreinado: boolean;
    monitoramentoIa: boolean;
    impactos: string[] | string | null;
    acoesRecomendadas: string[] | string | null;
}

// VITE_REGRAS_TAGS_FAKE=1: respostas montadas no navegador, sem nenhuma chamada à API, para as regras
// e para a lista de Tags (as mesmas tags nas duas, com uma mensagem de exemplo por regra).
// O módulo falso só é carregado (e só entra no build) com a variável ligada.
export const regrasTagsModoFake = import.meta.env.VITE_REGRAS_TAGS_FAKE === "1";

const fakeRegras: CarregarFake = regrasTagsModoFake
    ? async () => (await import("./regrasTags.fake")).responderFake
    : null;

// GET /api/regras-tags/{clienteId}. Só lê.
export async function listarRegrasTags(clienteId: string): Promise<RegrasDaTag[]> {
    const resposta = await requisitar<RegrasDaTag[]>(
        clienteId,
        "get",
        `/regras-tags/${encodeURIComponent(clienteId)}`,
        undefined,
        fakeRegras
    );

    // A rota sempre responde 200 com a lista (vazia sem regras): qualquer outro status é erro.
    if (resposta.status === 200) return resposta.data;

    const corpo = resposta.data as { erro?: string } | null;
    throw new Error(corpo?.erro || `A API respondeu ${resposta.status}.`);
}

// Status, só da tela: tag cadastrada (GET /api/tags) que ainda não tem perfil, e tag com o iaAtiva desligado.
export const STATUS_AGUARDANDO_TREINO = "aguardando_treino";
export const STATUS_DESATIVADA = "desativada";

// Linha da lista de Tags com o cadastro dela. configuracao null = tem perfil, mas não está cadastrada;
// undefined = não se sabe (GET /api/tags falhou).
export interface TagDaLista extends TagVisaoCliente {
    configuracao: TagIaConfig | null | undefined;
}

// GET /api/tags/visao-cliente (todos os clientes; quem chama filtra pelo da tela). Só lê. A rota parte dos perfis
// treinados: tag cadastrada e ainda sem treino não vem (ver listarConfiguracoesTags).
export async function listarTagsVisaoCliente(clienteId: string): Promise<TagVisaoCliente[]> {
    const resposta = await requisitar<TagVisaoCliente[]>(clienteId, "get", "/tags/visao-cliente", undefined, fakeRegras);

    if (resposta.status === 200) return resposta.data;

    const corpo = resposta.data as { erro?: string } | null;
    throw new Error(corpo?.erro || `A API respondeu ${resposta.status}.`);
}

// GET /api/tags: tags cadastradas (todos os clientes; quem chama filtra pelo da tela). Só lê.
export async function listarConfiguracoesTags(clienteId: string): Promise<TagIaConfig[]> {
    const resposta = await requisitar<TagIaConfig[]>(clienteId, "get", "/tags", undefined, fakeRegras);

    if (resposta.status === 200) return resposta.data;

    const corpo = resposta.data as { erro?: string } | null;
    throw new Error(corpo?.erro || `A API respondeu ${resposta.status}.`);
}

const chave = (item: { clienteId: string; tagName: string }) =>
    `${item.clienteId.trim()}|${item.tagName.trim()}`.toUpperCase();

// Lista de Tags: as treinadas (visao-cliente) e depois as cadastradas ainda sem perfil. A situação (ativa ou
// desativada) vem sempre do cadastro. configuracoes null = GET /api/tags falhou: só as treinadas.
export function montarListaTags(visao: TagVisaoCliente[], configuracoes: TagIaConfig[] | null): TagDaLista[] {
    if (configuracoes === null) return visao.map((tag) => ({ ...tag, configuracao: undefined }));

    const porTag = new Map(configuracoes.map((config) => [chave(config), config]));
    const treinadas = visao.map((tag): TagDaLista => {
        const configuracao = porTag.get(chave(tag)) ?? null;
        return {
            ...tag,
            configuracao,
            monitoramentoIa: configuracao?.iaAtiva ?? false,
            status: configuracao?.iaAtiva === false ? STATUS_DESATIVADA : tag.status,
        };
    });

    return [...treinadas, ...tagsAguardandoTreino(configuracoes, visao)];
}

// Linhas das tags cadastradas que não estão em visao-cliente, ou seja, ainda sem perfil. O que só visao-cliente traz
// (equipamento, processo, contexto, última análise) fica vazio.
function tagsAguardandoTreino(configuracoes: TagIaConfig[], visao: TagVisaoCliente[]): TagDaLista[] {
    const treinadas = new Set(visao.map(chave));

    return configuracoes
        .filter((config) => !treinadas.has(chave(config)))
        .sort((a, b) => a.tagName.localeCompare(b.tagName, "pt-BR", { numeric: true }))
        .map((config) => ({
            // Negativo: não se mistura com os ids das tags treinadas (que são os do perfil).
            id: -config.id,
            clienteId: config.clienteId,
            tagName: config.tagName,
            descricao: null,
            criticidade: null,
            equipamento: null,
            processo: null,
            status: config.iaAtiva ? STATUS_AGUARDANDO_TREINO : STATUS_DESATIVADA,
            ultimoValor: null,
            mensagemIA: "Tag cadastrada, ainda sem treino. A IA começa a avaliá-la depois do treino do perfil.",
            ultimaAnalise: null,
            perfilTreinado: false,
            monitoramentoIa: config.iaAtiva,
            impactos: null,
            acoesRecomendadas: null,
            configuracao: config,
        }));
}
