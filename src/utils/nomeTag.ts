// Nome de tag na tela, igual em todo o IAFront: curto, sem o prefixo do cliente ("PK2.TAG28" → "TAG28"),
// já que o cliente está escolhido no topo. O nome completo fica só na dica do mouse (componente NomeTag).
// Só para mostrar: o que vai para a API continua com o nome completo.

export function tagCurta(tag: string): string {
    const partes = tag.trim().split(".");
    return partes[partes.length - 1];
}

// Nomes completos do cliente dentro de um texto vindo da API (ex.: a mensagem da IA):
// "... PK2.TAG25 ficou ..." → "... TAG25 ficou ...". Não mexe em outro cliente (PK29.TAG1 fica).
export function textoComTagsCurtas(texto: string, clienteId: string): string {
    const cliente = clienteId.trim();
    if (!cliente) return texto;

    const escapado = cliente.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    return texto.replace(new RegExp(`\\b${escapado}\\.(?=\\w)`, "gi"), "");
}
