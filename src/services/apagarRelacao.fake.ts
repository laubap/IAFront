// Modo de dados falsos do apagar relação (VITE_APAGAR_RELACAO_FAKE=1). CONTRATO_TELAS_DEMO §F:
// DELETE /api/relacoes-tags/{clienteId}/{id}?carimboAtual=...: 200 apagada; 400 sem carimboAtual;
// 404 relacao_inexistente; 409 relacao_ativa. O 409 relacao_mudou não é simulado: o falso não conhece o carimbo
// da lista real.
// Responde no navegador, sem chamar a API. Lê a lista que está na tela (listarRelacoes: a da API, ou a falsa com
// VITE_RELACOES_TAGS_FAKE=1) para saber se a relação existe e se está ativa. As apagadas ficam na memória da aba:
// somem da lista e da consulta até recarregar a página. Nada muda na IAApi.

import type { RelacaoTagResumo } from "./relacoesTags";
import { listarRelacoes } from "./relacoesTags";
import type { Metodo, Resposta } from "./treinoPerfil";

const ATRASO_MS = 300;

const apagadas = new Set<string>();

const chave = (clienteId: string, id: number) => `${clienteId.toUpperCase()}|${id}`;

function esperar(ms: number) {
    return new Promise((resolve) => setTimeout(resolve, ms));
}

export function foiApagada(clienteId: string, id: number): boolean {
    return apagadas.has(chave(clienteId, id));
}

export function semApagadas(clienteId: string, relacoes: RelacaoTagResumo[]): RelacaoTagResumo[] {
    return relacoes.filter((relacao) => !foiApagada(clienteId, relacao.id));
}

export async function responderFake(
    metodo: Metodo,
    url: string,
    _corpo: unknown,
    clienteId: string
): Promise<Resposta<unknown>> {
    await esperar(ATRASO_MS);

    if (metodo !== "delete") return { status: 405, data: { erro: "Só DELETE no modo falso do apagar." } };

    const [caminho, consulta = ""] = url.split("?");
    const id = Number(caminho.split("/").pop());
    const carimbo = new URLSearchParams(consulta).get("carimboAtual")?.trim();

    if (!carimbo) return { status: 400, data: { erro: "Informe carimboAtual." } };
    const relacao = (await listarRelacoes(clienteId)).find((item) => item.id === id);

    if (!relacao) {
        return {
            status: 404,
            data: { erro: `Relação ${id} não encontrada para o cliente ${clienteId}.`, motivo: "relacao_inexistente" },
        };
    }

    if (relacao.ativo) {
        return {
            status: 409,
            data: { erro: "A relação está ativa. Desative antes de apagar.", motivo: "relacao_ativa" },
        };
    }

    apagadas.add(chave(clienteId, id));
    return {
        status: 200,
        data: {
            mensagem: "Relação apagada. O registro fica guardado no histórico.",
            acao: "apagado",
            clienteId,
            id,
            tagName: relacao.tagPrevista,
            nome: relacao.nome,
            versaoId: 900 + id,
        },
    };
}
