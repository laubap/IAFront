// Leitura das colunas de texto da relação para a tela. Formatos da IAApi:
// Entradas "tag=coeficiente;..." e CondicaoEstado "tag=valor;..." (nula = qualquer estado).
// lerPares fica em utils (também serve ao balanço de massa); reexportado aqui para a tela.
import { tagCurta } from "../../../utils/nomeTag";
import { lerPares } from "../../../utils/paresTagNumero";
import type { ParTagNumero } from "../../../utils/paresTagNumero";

export { lerPares };
export type { ParTagNumero };

// Só as tags das entradas (os coeficientes ficam para a prévia).
export function tagsDasEntradas(entradas: string): string[] {
    return lerPares(entradas).map((par) => par.tag);
}

// "TAG42 = 1 · TAG43 = 0"; sem condição: "qualquer estado".
export function condicaoEmTexto(condicao: string | null | undefined): string {
    const pares = lerPares(condicao);
    if (pares.length === 0) return "qualquer estado";

    return pares
        .map(({ tag, numero }) => `${tagCurta(tag)} = ${Number.isFinite(numero) ? numero.toLocaleString("pt-BR") : "?"}`)
        .join(" · ");
}

export function r2EmTexto(r2: number | null | undefined): string {
    if (r2 === null || r2 === undefined || !Number.isFinite(r2)) return "—";
    return r2.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 3 });
}

// Número curto para a conta (até 4 algarismos significativos).
function numeroCurto(valor: number): string {
    return valor.toLocaleString("pt-BR", { maximumSignificantDigits: 4 });
}

// "TAG25 ≈ 4,1 + 0,82 × TAG33 − 0,37 × TAG24" (tags sem o prefixo do cliente).
export function contaEmTexto(prevista: string, intercepto: number, coeficientes: ParTagNumero[]): string {
    let texto = `${tagCurta(prevista)} ≈ ${numeroCurto(intercepto)}`;
    for (const { tag, numero } of coeficientes) {
        texto += ` ${numero < 0 ? "−" : "+"} ${numeroCurto(Math.abs(numero))} × ${tagCurta(tag)}`;
    }
    return texto;
}
