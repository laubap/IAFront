import type { CarregarFake } from "./treinoPerfil";
import { erroDaResposta, requisitar } from "./treinoPerfil";

// Painel "Configuração da IA" (IAApi, Docs/CONTRATO_TELAS_DEMO.md, parte B), só leitura:
//   GET /api/configuracao-ia/{clienteId}/painel
// Diferente de GET /api/configuracao-ia/{clienteId} (Categorias e motivos), que guarda campos que a detecção
// não lê. Aqui só vem o que a detecção usa.

export interface ParametroIa {
    id: string;
    nome: string;
    // limite | janela | chave
    tipo: string;
    valor: number | boolean | string | null;
    unidade: string;
    // Pronto para mostrar.
    texto: string;
    descricao: string;
}

export interface DetectorIa {
    id: string;
    nome: string;
    // media = entra na nota com peso; regra = confirma sozinho.
    grupo: string;
    ligado: boolean;
    // null | chave_desligada | cliente_fora_da_lista | sem_modelo_treinado
    motivoDesligado: string | null;
    descricao: string;
    peso: number | null;
    pesoPercentual: number | null;
    // Tags com a regra cadastrada (ou com modelo); null = vale para todas.
    tagsComRegra: number | null;
    parametros: ParametroIa[];
}

export interface ChaveIa {
    id: string;
    nome: string;
    ligada: boolean;
    descricao: string;
}

export interface PainelIa {
    clienteId: string;
    geradoEm: string;
    resumo: {
        tagsMonitoradas: number;
        tagsComPerfil: number;
        tagsComRegime: number;
        tagsSomenteRegras: number;
        relacoesAtivas: number;
        detectoresLigados: number;
        detectoresTotal: number;
    };
    chaves: ChaveIa[];
    detectores: DetectorIa[];
    decisao: ParametroIa[];
}

// VITE_PAINEL_IA_FAKE=1: resposta montada no navegador, sem nenhuma chamada à API.
// O módulo falso só é carregado (e só entra no build) com a variável ligada.
export const painelIaModoFake = import.meta.env.VITE_PAINEL_IA_FAKE === "1";

const fakePainel: CarregarFake = painelIaModoFake
    ? async () => (await import("./painelIa.fake")).responderFake
    : null;

export async function lerPainelIa(clienteId: string): Promise<PainelIa> {
    const url = `/configuracao-ia/${encodeURIComponent(clienteId)}/painel`;
    const resposta = await requisitar<PainelIa>(clienteId, "get", url, undefined, fakePainel);
    if (resposta.status === 200 && Array.isArray(resposta.data?.detectores)) return resposta.data;

    // 404 sem motivo: esta IAApi ainda não tem a rota.
    if (resposta.status === 404 && !(resposta.data as { motivo?: string } | null)?.motivo) {
        throw new Error("Esta versão da IAApi ainda não tem o painel da configuração da IA.");
    }
    throw erroDaResposta(resposta);
}
