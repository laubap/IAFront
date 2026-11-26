import type { CarregarFake } from "./treinoPerfil";
import { requisitar } from "./treinoPerfil";
import type { RotuloEstado } from "./relacoesTags";

// Regras cadastradas por tag (BACKLOG 43/44/45 da IAApi), só leitura: GET /api/regras-tags/{clienteId}.
// Contrato combinado antes da rota existir. "ligada" = a chave daquela regra está ligada para o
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

// VITE_REGRAS_TAGS_FAKE=1: respostas montadas no navegador, sem nenhuma chamada à API.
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

    if (resposta.status === 200) return resposta.data;

    if (resposta.status === 404) {
        throw new Error("a IAApi ainda não tem a consulta das regras (GET /api/regras-tags).");
    }

    const corpo = resposta.data as { erro?: string } | null;
    throw new Error(corpo?.erro || `A API respondeu ${resposta.status}.`);
}
