// Modo de dados falsos da situação ao vivo das Relações entre tags (VITE_STATUS_RELACOES_FAKE=1).
// Responde no lugar da IAApi, no navegador, com o corpo do contrato proposto (GET relacoes-tags/{cliente}/status).
// A IAApi conta por tag prevista: um item por tag, que vale para todas as relações dela.
//
// As tags têm de ser as da lista que está na tela: o falso lê a mesma lista (listarRelacoes: a da API, ou a falsa
// com VITE_RELACOES_TAGS_FAKE=1) e escolhe a situação de cada tag prevista:
//   TAG34 a TAG37   rodando ao vivo (avaliada há 1 min);
//   TAG25           rodando ao vivo, com 2 de 3 relações aplicáveis na última avaliação (as 3 da lista falsa);
//   1 tag           não está rodando: "Sem leitura de {cliente}.TAG27 em HH:MM; relação não avaliada" (de
//                   preferência uma com a TAG27 nas entradas, como a TAG38 da lista falsa; senão a primeira
//                   das outras com relação ativa);
//   as demais       sem item: ainda não avaliadas (TAG39 na lista falsa);
//   balanço         TAG22, rodando ao vivo.
// relacoesTotal = quantas relações a tag tem na lista; relacoesAplicaveis = todas, menos na TAG25 (uma a menos).
// A IAApi "ligou" há 2 horas; os horários andam com o relógio, para o selo verde continuar verde.
// O código do motivo ("sem_leitura") é só de exemplo: a IAApi define os códigos, e a tela nunca os mostra.
//   cliente VAZIO  nenhum item.

import type { ItemStatusRelacao, RelacaoTagResumo, StatusRelacoes } from "./relacoesTags";
import { listarRelacoes } from "./relacoesTags";
import type { Metodo, Resposta } from "./treinoPerfil";
import { textoLocal } from "./treinoPerfil";

const ATRASO_MS = 300;
const VERDES = ["TAG34", "TAG35", "TAG36", "TAG37", "TAG25"];
// Tag com uma relação a menos aplicável na última avaliação.
const COM_UMA_FORA = "TAG25";
const MINUTO_MS = 60_000;

function esperar(ms: number) {
    return new Promise((resolve) => setTimeout(resolve, ms));
}

const curta = (tag: string) => tag.slice(tag.lastIndexOf(".") + 1).trim().toUpperCase();

function temNasEntradas(relacao: RelacaoTagResumo, tag: string): boolean {
    return relacao.entradas.split(";").some((par) => curta(par.split("=")[0] ?? "") === tag);
}

export async function responderFake(
    metodo: Metodo,
    url: string,
    _corpo: unknown,
    clienteId: string
): Promise<Resposta<unknown>> {
    await esperar(ATRASO_MS);

    if (metodo !== "get" || !url.endsWith("/status")) {
        return { status: 404, data: { erro: "Rota não existe no modo de dados falsos." } };
    }

    const agora = Math.floor(Date.now() / MINUTO_MS) * MINUTO_MS;
    const desde = textoLocal(new Date(agora - 120 * MINUTO_MS));
    const ultima = new Date(agora - MINUTO_MS);
    const vazio: StatusRelacoes = { desde, itens: [] };
    if (clienteId.toUpperCase() === "VAZIO") return { status: 200, data: vazio };

    // Relações agrupadas pela tag prevista.
    const porTag = new Map<string, RelacaoTagResumo[]>();
    for (const relacao of await listarRelacoes(clienteId)) {
        const chave = relacao.tagPrevista.toUpperCase();
        porTag.set(chave, [...(porTag.get(chave) ?? []), relacao]);
    }
    const tags = [...porTag.values()];
    const verdes = tags.filter((relacoes) => VERDES.includes(curta(relacoes[0].tagPrevista)));
    const outras = tags.filter((relacoes) => !verdes.includes(relacoes) && relacoes.some((r) => r.ativo));
    const amarela =
        outras.find((relacoes) => relacoes.some((relacao) => temNasEntradas(relacao, "TAG27"))) ?? outras[0];

    const contagem = (relacoes: RelacaoTagResumo[]) => ({
        relacoesTotal: relacoes.length,
        relacoesAplicaveis: curta(relacoes[0].tagPrevista) === COM_UMA_FORA ? relacoes.length - 1 : relacoes.length,
    });

    const itens: ItemStatusRelacao[] = verdes.map((relacoes) => ({
        tipo: "relacao",
        tagPrevista: relacoes[0].tagPrevista,
        avaliadas: 118,
        naoAvaliaveis: 2,
        ultimaAvaliacao: textoLocal(ultima),
        ultimoResultado: "avaliada",
        ultimoMotivo: null,
        ultimoDetalhe: null,
        ...contagem(relacoes),
    }));

    if (amarela) {
        const hora = ultima.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
        itens.push({
            tipo: "relacao",
            tagPrevista: amarela[0].tagPrevista,
            avaliadas: 95,
            naoAvaliaveis: 25,
            ultimaAvaliacao: textoLocal(ultima),
            ultimoResultado: "nao_avaliavel",
            ultimoMotivo: "sem_leitura",
            ultimoDetalhe: `Sem leitura de ${clienteId}.TAG27 em ${hora}; relação não avaliada`,
            ...contagem(amarela),
        });
    }

    itens.push({
        tipo: "balanco",
        tagPrevista: `${clienteId}.TAG22`,
        avaliadas: 118,
        naoAvaliaveis: 2,
        ultimaAvaliacao: textoLocal(ultima),
        ultimoResultado: "avaliada",
        ultimoMotivo: null,
        ultimoDetalhe: null,
        relacoesAplicaveis: 1,
        relacoesTotal: 1,
    });

    const corpo: StatusRelacoes = { desde, itens };
    return { status: 200, data: corpo };
}
