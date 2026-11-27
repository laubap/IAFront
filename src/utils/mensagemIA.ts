// Leitura da mensagem da IA (campo Mensagem da IAApi). Quando uma regra confirma (BACKLOG 43.G1 da IAApi),
// a mensagem é "{descrição da tag}: {frase da regra} Ações recomendadas: a; b.".
// Usada pelo componente MensagemIA e pela lista de Tags (que esconde a caixa de ações do contexto
// quando a mensagem já traz as ações).

const MARCA = "Ações recomendadas:";

// Texto e ações separados; sem "Ações recomendadas:" (ou sem nenhuma ação depois), acoes vem vazia.
export function separarMensagem(mensagem: string): { texto: string; acoes: string[] } {
    const posicao = mensagem.lastIndexOf(MARCA);
    if (posicao < 0) return { texto: mensagem.trim(), acoes: [] };

    const acoes = mensagem
        .slice(posicao + MARCA.length)
        .trim()
        .replace(/\.$/, "")
        .split(";")
        .map((acao) => acao.trim())
        .filter(Boolean);

    if (acoes.length === 0) return { texto: mensagem.trim(), acoes: [] };
    return { texto: mensagem.slice(0, posicao).trim(), acoes };
}
