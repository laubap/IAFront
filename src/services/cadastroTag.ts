// Cadastro de tags (telas Cadastrar tags e Tags) e catálogo de tags do Bridge (ClienteContext).
//   GET    /api/tags/bridge/{clienteId}    catálogo do Bridge (filtra pelo começo do nome)
//   GET    /api/tags                       tags já configuradas (de todos os clientes)
//   POST   /api/tags/configurar            cria a tag, ou muda só o iaAtiva da que existe (desativar e reativar)
//   DELETE /api/tags/{clienteId}/{tag}     apaga a tag sem nada ligado a ela; senão 409 com o que ela tem
// Contrato: CONTRATO_TELAS_DEMO.md da IAApi, parte D.
//
// VITE_CADASTRO_TAG_FAKE=1: respostas montadas no navegador, sem nenhuma chamada à API. Usa a mesma
// memória falsa do treino do perfil (treinoPerfil.fake.ts), para a tag cadastrada aparecer no treino.

import type { BridgeTag } from "../contexts/ClienteContext";
import { criarTrava } from "../utils/trava";
import { erroDaResposta, requisitar } from "./treinoPerfil";
import type { CarregarFake, TagIaConfig } from "./treinoPerfil";

export const cadastroTagModoFake = import.meta.env.VITE_CADASTRO_TAG_FAKE === "1";

// VITE_PERMITIR_GRAVAR_CADASTRO=1: libera cadastrar, remover, desativar e reativar, que gravam na IAApi.
// Desligada por padrão, para não gravar por engano durante testes. No modo de dados falsos
// (VITE_CADASTRO_TAG_FAKE=1) fica liberado: nada vai para a API.
export const gravarCadastroPermitido =
    cadastroTagModoFake || import.meta.env.VITE_PERMITIR_GRAVAR_CADASTRO === "1";

export const TRAVA_CADASTRO = criarTrava(
    "Cadastro",
    "Cadastrar, remover e reativar mudam quais tags a IA monitora.",
    "VITE_PERMITIR_GRAVAR_CADASTRO"
);

const fakeCadastroTag: CarregarFake = cadastroTagModoFake
    ? async () => {
          const { responderFake } = await import("./treinoPerfil.fake");
          // O cadastro não usa patch.
          return (metodo, url, corpo, clienteId) =>
              metodo === "patch"
                  ? Promise.resolve({ status: 405, data: { erro: "Método não usado no cadastro de tag." } })
                  : responderFake(metodo, url, corpo, clienteId);
      }
    : null;

export async function listarTagsBridge(clienteId: string): Promise<BridgeTag[]> {
    const resposta = await requisitar<BridgeTag[]>(
        clienteId,
        "get",
        `/tags/bridge/${encodeURIComponent(clienteId)}`,
        undefined,
        fakeCadastroTag
    );

    if (resposta.status !== 200) throw erroDaResposta(resposta);
    return resposta.data;
}

// Tags já configuradas para este cliente, pelo nome em maiúsculas. O valor traz o cliente e o nome exatos da API,
// que é o que reativar precisa enviar (POST /api/tags/configurar cria a tag se o nome não existir).
export async function listarTagsCadastradas(clienteId: string): Promise<Map<string, TagIaConfig>> {
    const resposta = await requisitar<TagIaConfig[]>(clienteId, "get", "/tags", undefined, fakeCadastroTag);

    if (resposta.status !== 200) throw erroDaResposta(resposta);

    return new Map(
        resposta.data
            .filter((config) => config.clienteId === clienteId)
            .map((config) => [config.tagName.toUpperCase(), config])
    );
}

// "ja_existia": a API atualizou uma configuração que já havia (ela responde 200 nos dois casos, só a mensagem muda).
export type ResultadoCadastro = "cadastrada" | "ja_existia";

// iaAtiva false desativa, true cadastra ou reativa. Numa tag já cadastrada só o iaAtiva muda.
export async function configurarTag(clienteId: string, tagName: string, iaAtiva = true): Promise<ResultadoCadastro> {
    const resposta = await requisitar<{ mensagem?: string } | null>(
        clienteId,
        "post",
        "/tags/configurar",
        { clienteId, tagName, iaAtiva },
        fakeCadastroTag
    );

    if (resposta.status !== 200) throw erroDaResposta(resposta);
    return resposta.data?.mensagem?.includes("atualizada") ? "ja_existia" : "cadastrada";
}

// O que a tag tem e impede de apagá-la ("Perfil treinado", "Regra de faixa válida", "Usada na relação de ...").
export interface ItemUsoTag {
    tipo: string;
    quantidade: number;
    frase: string;
}

export type ResultadoRemocao =
    | { tipo: "apagada" }
    | { tipo: "nao_cadastrada" }
    // 409 tag_em_uso: nada mudou.
    | { tipo: "em_uso"; itens: ItemUsoTag[] };

// DELETE /api/tags/{clienteId}/{tagName}, com os nomes exatos de GET /api/tags. GRAVA. Antes da primeira, chamar
// conferirRemocaoSegura.
export async function removerTag(clienteId: string, tagName: string): Promise<ResultadoRemocao> {
    const resposta = await requisitar<{ motivo?: string; itens?: ItemUsoTag[] } | null>(
        clienteId,
        "delete",
        `/tags/${encodeURIComponent(clienteId)}/${encodeURIComponent(tagName)}`,
        undefined,
        fakeCadastroTag
    );

    if (resposta.status === 200) return { tipo: "apagada" };
    if (resposta.status === 404 && resposta.data?.motivo === "tag_nao_cadastrada") return { tipo: "nao_cadastrada" };
    if (resposta.status === 409 && resposta.data?.motivo === "tag_em_uso") {
        return { tipo: "em_uso", itens: resposta.data.itens ?? [] };
    }

    throw erroDaResposta(resposta);
}

// Nome que não existe em nenhum cadastro.
const TAG_DE_CONFERENCIA = "__conferencia_do_iafront__";

// A IAApi de antes da parte D do contrato apaga a tag sem conferir nada. Pergunta por uma tag que não existe (nada é
// apagado): só a versão nova responde 404 com o motivo. Qualquer outra resposta lança erro, e nada é removido.
export async function conferirRemocaoSegura(clienteId: string): Promise<void> {
    const resposta = await requisitar<{ motivo?: string } | null>(
        clienteId,
        "delete",
        `/tags/${encodeURIComponent(clienteId)}/${TAG_DE_CONFERENCIA}`,
        undefined,
        fakeCadastroTag
    );

    if (resposta.status === 404 && resposta.data?.motivo === "tag_nao_cadastrada") return;
    if (resposta.status === 404) {
        throw new Error(
            "esta versão da IAApi apaga a tag sem conferir o que ela tem. Atualize e reinicie a IAApi antes de remover"
        );
    }
    throw erroDaResposta(resposta);
}
