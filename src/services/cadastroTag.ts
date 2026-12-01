// Cadastro de tags (tela Cadastrar tags) e catálogo de tags do Bridge (ClienteContext).
//   GET  /api/tags/bridge/{clienteId}  catálogo do Bridge (filtra pelo começo do nome)
//   GET  /api/tags                     tags já configuradas (de todos os clientes)
//   POST /api/tags/configurar          cria ou atualiza a configuração da tag (TagConfigController)
//
// VITE_CADASTRO_TAG_FAKE=1: respostas montadas no navegador, sem nenhuma chamada à API. Usa a mesma
// memória falsa do treino do perfil (treinoPerfil.fake.ts), para a tag cadastrada aparecer no treino.

import type { BridgeTag } from "../contexts/ClienteContext";
import { erroDaResposta, requisitar } from "./treinoPerfil";
import type { CarregarFake, TagIaConfig } from "./treinoPerfil";

export const cadastroTagModoFake = import.meta.env.VITE_CADASTRO_TAG_FAKE === "1";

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

// Nomes (em maiúsculas) das tags já configuradas para este cliente.
export async function listarTagsCadastradas(clienteId: string): Promise<Set<string>> {
    const resposta = await requisitar<TagIaConfig[]>(clienteId, "get", "/tags", undefined, fakeCadastroTag);

    if (resposta.status !== 200) throw erroDaResposta(resposta);

    return new Set(
        resposta.data
            .filter((config) => config.clienteId === clienteId)
            .map((config) => config.tagName.toUpperCase())
    );
}

// "ja_existia": a API atualizou uma configuração que já havia (ela responde 200 nos dois casos, só a mensagem muda).
export type ResultadoCadastro = "cadastrada" | "ja_existia";

export async function configurarTag(clienteId: string, tagName: string): Promise<ResultadoCadastro> {
    const resposta = await requisitar<{ mensagem?: string } | null>(
        clienteId,
        "post",
        "/tags/configurar",
        { clienteId, tagName, iaAtiva: true },
        fakeCadastroTag
    );

    if (resposta.status !== 200) throw erroDaResposta(resposta);
    return resposta.data?.mensagem?.includes("atualizada") ? "ja_existia" : "cadastrada";
}
