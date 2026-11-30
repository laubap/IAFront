// Busca por texto nas listas de tags (Autocomplete): todas as palavras digitadas, em qualquer ordem, sem
// diferença de maiúsculas nem de acentos ("recalque vazão" acha "Vazao de Recalque").
// O catálogo do Bridge tem milhares de tags: mostra no máximo 100 por vez; o resto, pela busca.

const LIMITE = 100;

function normalizar(texto: string): string {
    return texto
        .normalize("NFD")
        .replace(/\p{M}/gu, "")
        .toLowerCase();
}

// textoDe: tudo o que a busca olha em cada opção (código, descrição, unidade...).
export function criarFiltroTags<T>(textoDe: (opcao: T) => string) {
    return (opcoes: T[], { inputValue }: { inputValue: string }): T[] => {
        const palavras = normalizar(inputValue).split(/\s+/).filter(Boolean);
        const achadas: T[] = [];

        for (const opcao of opcoes) {
            if (palavras.length > 0) {
                const texto = normalizar(textoDe(opcao));
                if (!palavras.every((palavra) => texto.includes(palavra))) continue;
            }
            achadas.push(opcao);
            if (achadas.length === LIMITE) break;
        }

        return achadas;
    };
}
