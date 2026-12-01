import { api } from "./api";
import { criarTrava } from "../utils/trava";
import type { CarregarFake, Resposta } from "./treinoPerfil";
import { erroDaResposta } from "./treinoPerfil";

// Importação técnica (IAApi, Docs/CONTRATO_TELAS_DEMO.md, parte A):
//   POST /api/importacao-tecnica/{clienteId}/simular            só calcula a prévia
//   POST /api/importacao-tecnica/{clienteId}/aplicar?hash=...   GRAVA e muda a detecção
// O corpo é o texto do arquivo como está no disco (aceita comentários): nunca passa por JSON.parse.

// entra | muda | sai (os "igual" só entram na contagem).
export type SituacaoImportacao = "entra" | "muda" | "sai";

export interface CampoImportacao {
    campo: string;
    titulo: string;
    // Texto pronto, em escala de engenharia; null = não existia ou deixa de existir.
    antes: string | null;
    depois: string | null;
    // Número como gravado; null para texto.
    leituraAntes: number | null;
    leituraDepois: number | null;
    mudou: boolean;
}

export interface ItemImportacao {
    secao: string;
    titulo: string;
    situacao: SituacaoImportacao;
    frase: string;
    campos: CampoImportacao[];
}

export interface TagImportacao {
    tagName: string;
    // Nome escrito no arquivo; null quando a tag só existe no banco (sai).
    tagArquivo: string | null;
    descricao: string | null;
    situacao: SituacaoImportacao;
    itens: ItemImportacao[];
}

export interface ResumoImportacao {
    // tags conta as tags listadas; as outras contam itens (tag + seção).
    tags: number;
    entra: number;
    muda: number;
    sai: number;
    igual: number;
    ignorado: number;
}

export interface AvisoImportacao {
    codigo: string;
    secao: string | null;
    tag: string | null;
    mensagem: string;
}

export interface ErroImportacao extends AvisoImportacao {
    // Posição na seção, a partir de 0.
    indice: number | null;
    campo: string | null;
}

// Corpo do simular: 200 (arquivo válido) ou 422 (podeAplicar false, com todos os erros).
export interface PreviaImportacao {
    clienteId: string;
    podeAplicar: boolean;
    hash: string | null;
    unidadesDisponiveis: boolean;
    resumo: ResumoImportacao;
    erros: ErroImportacao[];
    avisos: AvisoImportacao[];
    equipamentos: { nome: string; situacao: string }[];
    tags: TagImportacao[];
}

export interface ImportacaoAplicada {
    clienteId: string;
    // false: não havia nada para mudar.
    alterado: boolean;
    hash: string;
    aplicadoEm: string;
    resumo: ResumoImportacao;
    equipamentosCriados: string[];
    avisos: AvisoImportacao[];
    // O estado de antes, no formato de importação (importá-lo desfaz esta importação).
    arquivoAnterior: unknown;
}

export type ResultadoImportacao =
    | { tipo: "aplicado"; resposta: ImportacaoAplicada }
    // 409 previa_diferente: nada gravado; previa = a prévia de agora (null se não veio).
    | { tipo: "previa_diferente"; mensagem: string; previa: PreviaImportacao | null }
    // 422: o arquivo tem erro (mesmo corpo do simular).
    | { tipo: "com_erros"; previa: PreviaImportacao };

// VITE_IMPORTACAO_TECNICA_FAKE=1: respostas montadas no navegador, sem nenhuma chamada à API.
// O módulo falso só é carregado (e só entra no build) com a variável ligada.
export const importacaoTecnicaModoFake = import.meta.env.VITE_IMPORTACAO_TECNICA_FAKE === "1";

const fakeImportacao: CarregarFake = importacaoTecnicaModoFake
    ? async () => (await import("./importacaoTecnica.fake")).responderFake
    : null;

// VITE_PERMITIR_GRAVAR_TECNICA=1: libera o "Aplicar", que grava e muda a detecção (vale também no modo falso).
export const gravarTecnicaPermitido = import.meta.env.VITE_PERMITIR_GRAVAR_TECNICA === "1";

export const TRAVA_TECNICA = criarTrava(
    "Aplicar a configuração técnica",
    "Grava na IAApi e muda a detecção de verdade.",
    "VITE_PERMITIR_GRAVAR_TECNICA"
);

// Limite do contrato.
export const TAMANHO_MAXIMO_BYTES = 1024 * 1024;

// Lê o arquivo como texto, sem mudar nada. Recusa o que a API não receberia inteiro.
export async function lerArquivo(arquivo: File): Promise<string> {
    if (arquivo.size > TAMANHO_MAXIMO_BYTES) throw new Error("O arquivo passa de 1 MB.");
    if (arquivo.size === 0) throw new Error("O arquivo está vazio.");

    try {
        return new TextDecoder("utf-8", { fatal: true }).decode(await arquivo.arrayBuffer());
    } catch (error) {
        if (error instanceof TypeError) {
            throw new Error("O arquivo não está em UTF-8. Salve como UTF-8 e escolha de novo.", { cause: error });
        }
        throw error;
    }
}

// Texto puro com Content-Type application/json. transformRequest: sem ele, o axios faria JSON.parse do texto
// e, com comentários, o mandaria entre aspas.
async function enviarTexto<T>(clienteId: string, url: string, texto: string): Promise<Resposta<T>> {
    if (fakeImportacao) {
        const responder = await fakeImportacao();
        return (await responder("post", url, texto, clienteId)) as Resposta<T>;
    }

    const resposta = await api.post<T>(url, texto, {
        headers: { "Content-Type": "application/json" },
        transformRequest: [(dados: string) => dados],
        validateStatus: (status) => status < 500,
    });
    return { status: resposta.status, data: resposta.data };
}

// 404 sem motivo: esta IAApi ainda não tem a rota.
function erroDaImportacao(resposta: Resposta<unknown>): Error {
    const corpo = resposta.data as { erro?: string; motivo?: string } | null;
    if (resposta.status === 404 && !corpo?.motivo) {
        return new Error("Esta versão da IAApi ainda não tem a importação técnica.");
    }
    return erroDaResposta(resposta);
}

function ehPrevia(corpo: unknown): corpo is PreviaImportacao {
    const previa = corpo as Partial<PreviaImportacao> | null;
    return Array.isArray(previa?.tags) && Array.isArray(previa?.erros) && Array.isArray(previa?.avisos);
}

function caminho(clienteId: string, acao: "simular" | "aplicar"): string {
    return `/importacao-tecnica/${encodeURIComponent(clienteId)}/${acao}`;
}

// Não grava nada. Arquivo com erro (422) volta como prévia, com podeAplicar false.
export async function simularImportacao(clienteId: string, texto: string): Promise<PreviaImportacao> {
    const resposta = await enviarTexto<PreviaImportacao>(clienteId, caminho(clienteId, "simular"), texto);
    if ((resposta.status === 200 || resposta.status === 422) && ehPrevia(resposta.data)) return resposta.data;
    throw erroDaImportacao(resposta);
}

// MUDA A DETECÇÃO: grava exatamente a prévia do hash, ou nada.
export async function aplicarImportacao(clienteId: string, texto: string, hash: string): Promise<ResultadoImportacao> {
    const url = `${caminho(clienteId, "aplicar")}?hash=${encodeURIComponent(hash)}`;
    const resposta = await enviarTexto<unknown>(clienteId, url, texto);

    if (resposta.status === 200) return { tipo: "aplicado", resposta: resposta.data as ImportacaoAplicada };
    if (resposta.status === 422 && ehPrevia(resposta.data)) return { tipo: "com_erros", previa: resposta.data };

    const corpo = resposta.data as { erro?: string; motivo?: string; previa?: unknown } | null;
    if (resposta.status === 409 && corpo?.motivo === "previa_diferente") {
        return {
            tipo: "previa_diferente",
            mensagem: corpo.erro ?? "A configuração mudou desde a prévia.",
            previa: ehPrevia(corpo.previa) ? corpo.previa : null,
        };
    }
    throw erroDaImportacao(resposta);
}
