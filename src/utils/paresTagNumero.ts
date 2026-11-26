// Colunas de texto da IAApi no formato "tag=número;tag=número": entradas e condição da relação
// entre tags ("tag=coeficiente", "tag=valor") e vazões do balanço de massa ("tag=fator").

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
