// Leitura das colunas de texto da relação para a tela. Formatos da IAApi:
// Entradas "tag=coeficiente;..." e CondicaoEstado "tag=valor;..." (nula = qualquer estado).

export interface ParTagNumero {
    tag: string;
    numero: number;
}

export function lerPares(texto: string | null | undefined): ParTagNumero[] {
    if (!texto) return [];

    return texto
        .split(";")
        .map((parte) => parte.trim())
        .filter(Boolean)
        .map((parte) => {
            const posicao = parte.lastIndexOf("=");
            const tag = (posicao < 0 ? parte : parte.slice(0, posicao)).trim();
            const numero = posicao < 0 ? Number.NaN : Number(parte.slice(posicao + 1));
            return { tag, numero };
        });
}

// Só as tags das entradas (os coeficientes ficam para a prévia).
export function tagsDasEntradas(entradas: string): string[] {
    return lerPares(entradas).map((par) => par.tag);
}

// "TAG42 = 1 · TAG43 = 0"; sem condição: "qualquer estado".
export function condicaoEmTexto(condicao: string | null | undefined): string {
    const pares = lerPares(condicao);
    if (pares.length === 0) return "qualquer estado";

    return pares
        .map(({ tag, numero }) => `${tag} = ${Number.isFinite(numero) ? numero.toLocaleString("pt-BR") : "?"}`)
        .join(" · ");
}

export function r2EmTexto(r2: number | null | undefined): string {
    if (r2 === null || r2 === undefined || !Number.isFinite(r2)) return "—";
    return r2.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 3 });
}
