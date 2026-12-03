// Número de processo na tela (valores, faixas, médias, desvios, tolerâncias). Regra pelo tamanho, sem zeros
// à direita (a IAApi vai usar a mesma regra nos textos dela):
//   |valor| >= 100      → até 1 casa             1.223,2
//   1 <= |valor| < 100  → até 2 casas            87,1 · 3,53
//   |valor| < 1         → 3 algarismos signif.   0,0412
// Coeficientes, R², percentuais e contagens têm formatos próprios.
export function formatarValor(valor: number | null | undefined): string {
    if (valor === null || valor === undefined || !Number.isFinite(valor)) return "—";

    const absoluto = Math.abs(valor);
    const opcoes: Intl.NumberFormatOptions =
        absoluto >= 100
            ? { maximumFractionDigits: 1 }
            : absoluto >= 1
              ? { maximumFractionDigits: 2 }
              : { maximumSignificantDigits: 3 };

    // -0 vira 0 (senão sai "-0").
    return (valor === 0 ? 0 : valor).toLocaleString("pt-BR", opcoes);
}
