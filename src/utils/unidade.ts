// Unidade com escala no texto do catálogo: "% x10" = a leitura vem multiplicada por 10 (1000 = 100 %).
// Só para mostrar: a leitura, as regras e o que vai para a API continuam na escala original.

export interface UnidadeComEscala {
    // Unidade sem a escala ("%"); pode vir vazia ("x10").
    base: string;
    // Por quanto a leitura vem multiplicada (1 = sem escala).
    fator: number;
}

// "x10", "x 100", "×10", "*10" ou "x0,1" no fim, depois de espaço (ou sozinho). Outra coisa: sem escala.
const ESCALA = /^(?:(.*\S)\s+)?[x×*]\s*(\d+|0[.,]\d+)$/i;

export function lerUnidade(unidade: string | null | undefined): UnidadeComEscala {
    const texto = unidade?.trim() ?? "";
    const escala = texto.match(ESCALA);
    const fator = escala ? Number(escala[2].replace(",", ".")) : 1;
    return escala && fator > 0 ? { base: escala[1] ?? "", fator } : { base: texto, fator: 1 };
}

const numero = (valor: number) => valor.toLocaleString("pt-BR", { maximumFractionDigits: 3 });

// "628 % x10": a leitura como veio, com a unidade do catálogo.
export function leituraComUnidade(valor: number, unidade: string | null | undefined): string {
    const texto = unidade?.trim();
    return texto ? `${numero(valor)} ${texto}` : numero(valor);
}

// "62,8 %": já dividida pela escala da unidade; sem escala, igual à leitura.
export function valorConvertido(valor: number, unidade: string | null | undefined): string {
    const { base, fator } = lerUnidade(unidade);
    return leituraComUnidade(valor / fator, base);
}

export function temEscala(unidade: string | null | undefined): boolean {
    return lerUnidade(unidade).fator !== 1;
}
