// Busca por texto nas listas de tags: todas as palavras digitadas, em qualquer ordem, sem diferença de
// maiúsculas nem de acentos ("recalque vazão" acha "Vazao de Recalque").

// O catálogo do Bridge tem milhares de tags: as listas mostram no máximo 100 por vez.
export const LIMITE_TAGS = 100;

function normalizar(texto: string): string {
    return texto
        .normalize("NFD")
        .replace(/\p{M}/gu, "")
        .toLowerCase();
}

// Todas as opções que combinam com o texto, na ordem recebida. textoDe: tudo o que a busca olha em cada opção
// (código, descrição, unidade...).
export function criarBuscaTags<T>(textoDe: (opcao: T) => string) {
    return (opcoes: T[], digitado: string): T[] => {
        const palavras = normalizar(digitado).split(/\s+/).filter(Boolean);
        if (palavras.length === 0) return opcoes;

        return opcoes.filter((opcao) => {
            const texto = normalizar(textoDe(opcao));
            return palavras.every((palavra) => texto.includes(palavra));
        });
    };
}

// A mesma busca, para o Autocomplete: só as 100 primeiras; o resto, pela busca.
export function criarFiltroTags<T>(textoDe: (opcao: T) => string) {
    const buscar = criarBuscaTags(textoDe);
    return (opcoes: T[], { inputValue }: { inputValue: string }): T[] => buscar(opcoes, inputValue).slice(0, LIMITE_TAGS);
}
