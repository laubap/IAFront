import { INTERVALO_EPISODIO_MIN } from "../utils/episodiosAnomalia";
import type { CarregarFake } from "./treinoPerfil";
import { erroDaResposta, requisitar } from "./treinoPerfil";

// Detalhe técnico da anomalia ou do episódio (IAApi, Docs/CONTRATO_TELAS_DEMO.md, parte C), só leitura:
//   GET /api/anomalias/{id}/detalhe-tecnico?clienteId=&escopo=&intervaloMin=
//   GET /api/tags/contexto?clienteId=&tagName=   só o equipamento da tag (reserva, se o detalhe não trouxer)

// Valor de processo: escala de engenharia, texto pronto e a leitura como veio (só para a dica do mouse).
export interface Medida {
    valor: number;
    unidade: string;
    texto: string;
    leitura: number;
}

export interface FaixaNormalDetalhe {
    // perfil | regime | comportamento
    origem: string;
    estado: { chave: string; texto: string; amostras: number } | null;
    minimo: Medida;
    maximo: Medida;
    media: Medida;
    // abaixo | dentro | acima
    posicao: string;
    frase: string;
}

export interface DetectorDetalhe {
    id: string;
    nome: string;
    // media | regra
    grupo: string;
    disparou: boolean;
    // 0 a 100.
    nota: number | null;
    peso: number | null;
    leiturasQueDisparou: number;
    primeiroDisparo: string | null;
    frase: string;
}

export interface RelacaoDetalhe {
    relacaoId: number;
    nome: string;
    decisiva: boolean;
    confirmada: boolean;
    esperado: Medida | null;
    medido: Medida | null;
    desvioMedio: Medida | null;
    tolerancia: Medida | null;
    janelaMinutos: number | null;
    persistenciaMinutos: number | null;
    entradas: { tagName: string; descricao: string | null; medido: Medida | null }[];
    condicao: { tagName: string; equipamento: string | null; rotulo: string | null; leitura: number | null }[];
    frase: string;
}

export interface RegraDetalhe {
    // valorCongelado | contadorVida | estadoEquipamento | faixaValida | balancoMassa
    regra: string;
    nome: string;
    disparou: boolean;
    medido: Medida | null;
    limites: { nome: string; texto: string; leitura: number | null }[];
    frase: string;
}

export interface EquipamentoDetalhe {
    tagName: string;
    equipamento: string | null;
    // null nos quatro = sem leitura.
    leitura: number | null;
    rotulo: string | null;
    anomalo: boolean | null;
    dataHora: string | null;
}

export interface OutraTagDetalhe {
    tagName: string;
    descricao: string | null;
    idAnomalia: number;
    nota: number | null;
    // No mesmo minuto da leitura pedida.
    mesmoMinuto: boolean;
    inicio: string;
    mensagem: string;
}

export interface PontoDetalhe {
    dataHora: string;
    valor: number;
    leitura: number;
    anomalia: boolean;
}

export interface FaixaSerieDetalhe {
    inicio: string;
    fim: string;
    minimo: number;
    maximo: number;
    media: number | null;
    origem: string;
    // Regime do trecho; a tela não mostra.
    estado: unknown;
}

export interface SerieDetalhe {
    // false = Bridge fora ou sem dados (listas vazias).
    disponivel: boolean;
    unidade: string;
    inicio: string | null;
    fim: string | null;
    pontos: PontoDetalhe[];
    faixas: FaixaSerieDetalhe[];
}

export interface DetalheTecnico {
    id: number;
    clienteId: string;
    escopo: string;
    // false = anomalia anterior à gravação do detalhe.
    detalheDisponivel: boolean;
    unidadesDisponiveis: boolean;
    tag: {
        tagName: string;
        descricao: string | null;
        tipo: string | null;
        unidade: string;
        unidadeCatalogo: string | null;
        // Opcional: sem ele, a tela usa o da tag de estado ou o do contexto da tag.
        equipamento?: string | null;
    };
    ehAnomalia: boolean;
    dataHoraLeitura: string | null;
    dataDeteccao: string;
    episodio: {
        inicio: string;
        fim: string;
        emAndamento: boolean;
        leituras: number;
    } | null;
    mensagem: string;
    medido: Medida | null;
    faixaNormal: FaixaNormalDetalhe | null;
    detectores: DetectorDetalhe[];
    relacoes: RelacaoDetalhe[];
    regras: RegraDetalhe[];
    equipamentos: EquipamentoDetalhe[];
    outrasTags: OutraTagDetalhe[];
    serie: SerieDetalhe;
}

// VITE_DETALHE_TECNICO_FAKE=1: respostas montadas no navegador, sem nenhuma chamada à API.
// O módulo falso só é carregado (e só entra no build) com a variável ligada.
export const detalheTecnicoModoFake = import.meta.env.VITE_DETALHE_TECNICO_FAKE === "1";

const fakeDetalhe: CarregarFake = detalheTecnicoModoFake
    ? async () => (await import("./detalheTecnico.fake")).responderFake
    : null;

export interface PedidoDetalhe {
    // Leitura anômala (no episódio, qualquer uma dele serve).
    id: number;
    clienteId: string;
    escopo: "leitura" | "episodio";
    // Só para o modo falso montar o cenário; a API não recebe (acha tudo pelo id).
    tagName: string;
    inicio: string;
    fim: string;
}

export type ResultadoDetalhe =
    | { tipo: "lido"; detalhe: DetalheTecnico }
    // 404 anomalia_nao_encontrada: não existe, é de outro cliente ou a leitura não é anomalia.
    | { tipo: "nao_encontrada" }
    // 404 sem motivo: esta IAApi ainda não tem a rota.
    | { tipo: "sem_rota" };

export async function lerDetalheTecnico(pedido: PedidoDetalhe): Promise<ResultadoDetalhe> {
    const parametros = new URLSearchParams({
        clienteId: pedido.clienteId,
        escopo: pedido.escopo,
        intervaloMin: String(INTERVALO_EPISODIO_MIN),
    });
    const resposta = await requisitar<DetalheTecnico>(
        pedido.clienteId,
        "get",
        `/anomalias/${pedido.id}/detalhe-tecnico?${parametros}`,
        detalheTecnicoModoFake ? pedido : undefined,
        fakeDetalhe
    );

    if (resposta.status === 200 && Array.isArray(resposta.data?.detectores)) {
        return { tipo: "lido", detalhe: resposta.data };
    }
    if (resposta.status === 404) {
        const motivo = (resposta.data as unknown as { motivo?: string } | null)?.motivo;
        if (motivo === "anomalia_nao_encontrada") return { tipo: "nao_encontrada" };
        if (!motivo) return { tipo: "sem_rota" };
    }
    throw erroDaResposta(resposta);
}

// Equipamento do contexto da tag; null sem contexto, sem equipamento ou se a leitura falhar (o cabeçalho
// mostra "não informado").
export async function lerEquipamentoDaTag(clienteId: string, tagName: string): Promise<string | null> {
    try {
        const parametros = new URLSearchParams({ clienteId, tagName });
        const resposta = await requisitar<{ equipamento?: string | null }>(
            clienteId,
            "get",
            `/tags/contexto?${parametros}`,
            undefined,
            fakeDetalhe
        );
        return resposta.status === 200 ? resposta.data?.equipamento?.trim() || null : null;
    } catch (error) {
        console.error("Erro ao ler o equipamento da tag:", error);
        return null;
    }
}
