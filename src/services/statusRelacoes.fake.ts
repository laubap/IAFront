// Modo de dados falsos da situação ao vivo das Relações entre tags (VITE_STATUS_RELACOES_FAKE=1).
// Responde no lugar da IAApi, no navegador, com o corpo do contrato proposto (GET relacoes-tags/{cliente}/status).
//
// Os ids têm de ser os da lista que está na tela: o falso lê a mesma lista (listarRelacoes: a da API, ou a falsa
// com VITE_RELACOES_TAGS_FAKE=1) e escolhe a situação de cada relação pela tag prevista:
//   TAG34 a TAG37   rodando ao vivo (avaliada há 1 min);
//   1 relação       não está rodando: "Sem leitura de {cliente}.TAG27 em HH:MM; relação não avaliada" (de
//                   preferência uma ativa que tenha a TAG27 nas entradas; senão a primeira ativa das outras);
//   as demais       sem item: ainda não avaliadas (inativas não têm selo na tela);
//   balanço         TAG22, rodando ao vivo.
// A IAApi "ligou" há 2 horas; os horários andam com o relógio, para o selo verde continuar verde.
// O código do motivo ("sem_leitura") é só de exemplo: a IAApi define os códigos, e a tela nunca os mostra.
//   cliente VAZIO  nenhum item.

import type { ItemStatusRelacao, RelacaoTagResumo, StatusRelacoes } from "./relacoesTags";
import { listarRelacoes } from "./relacoesTags";
import type { Metodo, Resposta } from "./treinoPerfil";
import { textoLocal } from "./treinoPerfil";

const ATRASO_MS = 300;
const VERDES = ["TAG34", "TAG35", "TAG36", "TAG37"];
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

    const relacoes = await listarRelacoes(clienteId);
    const verdes = relacoes.filter((relacao) => VERDES.includes(curta(relacao.tagPrevista)));
    const outras = relacoes.filter((relacao) => !verdes.includes(relacao));
    const ativas = outras.filter((relacao) => relacao.ativo);
    const amarela = ativas.find((relacao) => temNasEntradas(relacao, "TAG27")) ?? ativas[0];

    const rodando = (tipo: ItemStatusRelacao["tipo"], relacaoId: number | null, tagPrevista: string): ItemStatusRelacao => ({
        tipo,
        relacaoId,
        tagPrevista,
        avaliadas: 118,
        naoAvaliaveis: 2,
        ultimaAvaliacao: textoLocal(ultima),
        ultimoResultado: "avaliada",
        ultimoMotivo: null,
        ultimoDetalhe: null,
    });

    const itens: ItemStatusRelacao[] = verdes.map((relacao) => rodando("relacao", relacao.id, relacao.tagPrevista));
    if (amarela) {
        const hora = ultima.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
        itens.push({
            tipo: "relacao",
            relacaoId: amarela.id,
            tagPrevista: amarela.tagPrevista,
            avaliadas: 95,
            naoAvaliaveis: 25,
            ultimaAvaliacao: textoLocal(ultima),
            ultimoResultado: "nao_avaliavel",
            ultimoMotivo: "sem_leitura",
            ultimoDetalhe: `Sem leitura de ${clienteId}.TAG27 em ${hora}; relação não avaliada`,
        });
    }
    itens.push(rodando("balanco", null, `${clienteId}.TAG22`));

    const corpo: StatusRelacoes = { desde, itens };
    return { status: 200, data: corpo };
}
