// Nome de tag na tela, igual em todo o IAFront: curto, sem o prefixo do cliente ("PK2.TAG28" → "TAG28"),
// já que o cliente está escolhido no topo. O nome completo fica só na dica do mouse (componente NomeTag).
// Só para mostrar: o que vai para a API continua com o nome completo.

export function tagCurta(tag: string): string {
    const partes = tag.trim().split(".");
    return partes[partes.length - 1];
}

// Descrição e unidade da tag (catálogo do Bridge, ClienteContext); podem vir vazias.
export interface DadosDescricaoTag {
    descricao?: string | null;
    unidade?: string | null;
}

// A descrição já termina com a unidade entre parênteses ("Nivel (% x10)", "Pressao (mbar abs)").
function terminaComUnidade(descricao: string, unidade: string): boolean {
    const fim = descricao.match(/\(([^()]*)\)$/)?.[1].trim().toLowerCase();
    const alvo = unidade.toLowerCase();
    return fim !== undefined && (fim === alvo || fim.startsWith(`${alvo} `));
}

// "Pressão de recalque (bar)": descrição e unidade, sem repetir a unidade. Sem descrição: "(bar)"; sem nada: "".
export function descricaoComUnidade(dados: DadosDescricaoTag | null | undefined): string {
    const descricao = dados?.descricao?.trim() ?? "";
    const unidade = dados?.unidade?.trim() ?? "";
    if (!unidade || terminaComUnidade(descricao, unidade)) return descricao;
    return `${descricao} (${unidade})`.trim();
}

// "Vazao de Entrada" de "Vazao de Entrada (m3/h x10)": a descrição sem a unidade do fim. Vazia sem descrição.
export function descricaoSemUnidade(dados: DadosDescricaoTag | null | undefined): string {
    const descricao = dados?.descricao?.trim() ?? "";
    const unidade = dados?.unidade?.trim() ?? "";
    return unidade && terminaComUnidade(descricao, unidade) ? descricao.replace(/\s*\([^()]*\)$/, "") : descricao;
}

// "TAG32 · Pressão de recalque (bar)"; sem descrição nem unidade, só o código.
export function tagComDescricao(tag: string, dados: DadosDescricaoTag | null | undefined): string {
    const texto = descricaoComUnidade(dados);
    return texto ? `${tagCurta(tag)} · ${texto}` : tagCurta(tag);
}

// Nomes completos do cliente dentro de um texto vindo da API (ex.: a mensagem da IA):
// "... PK2.TAG25 ficou ..." → "... TAG25 ficou ...". Não mexe em outro cliente (PK29.TAG1 fica).
export function textoComTagsCurtas(texto: string, clienteId: string): string {
    const cliente = clienteId.trim();
    if (!cliente) return texto;

    const escapado = cliente.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    return texto.replace(new RegExp(`\\b${escapado}\\.(?=\\w)`, "gi"), "");
}
