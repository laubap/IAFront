import type { SimulacaoPerfil } from "../../../services/treinoPerfil";

// Linha da tabela do treino em lote: uma por tag. Gerar de novo a mesma tag troca a linha (o período é por linha).
export type SituacaoLinha =
    | "na_fila"
    | "gerando"
    | "previa"
    | "bloqueada"
    | "erro"
    | "aplicando"
    | "aplicada"
    // 409 da API: a prévia venceu ou se perdeu / o perfil mudou depois dela. As duas pedem uma prévia nova.
    | "vencida"
    | "mudou";

export interface LinhaLote {
    tagName: string;
    // Período da prévia, como foi para a API ("YYYY-MM-DDTHH:mm:ss").
    inicio: string;
    fim: string;
    situacao: SituacaoLinha;
    // Sem a série (só a tabela; o gráfico fica no treino de uma tag).
    simulacao: SimulacaoPerfil | null;
    // A tag não teve valor negativo no período: a faixa não passa de zero (faixaNormal).
    cortarEmZero: boolean;
    aprovada: boolean;
    // Erro da prévia, ou de aplicar (a prévia continua valendo).
    mensagem: string | null;
    aplicadaEm: string | null;
}

// Prévia que já passou da validade (15 min na API) ou que a API recusou como vencida.
export function previaVencida(linha: LinhaLote, agora: number): boolean {
    if (linha.situacao === "vencida") return true;
    if (linha.situacao !== "previa") return false;
    const validaAte = linha.simulacao?.validaAte ? new Date(linha.simulacao.validaAte).getTime() : Number.NaN;
    return !(validaAte > agora);
}

// Pode ser aplicada agora (se estiver aprovada).
export function podeAplicar(linha: LinhaLote, agora: number): boolean {
    return linha.situacao === "previa" && !previaVencida(linha, agora);
}

// Precisa de uma prévia nova com o mesmo período.
export function precisaRefazer(linha: LinhaLote, agora: number): boolean {
    return linha.situacao === "mudou" || linha.situacao === "erro" || previaVencida(linha, agora);
}

// Treino de uma tag (com gráfico) já com a tag e o período da linha (?tag&inicio&fim, como nos campos).
export function caminhoTreinoComGrafico(linha: LinhaLote): string {
    const parametros = new URLSearchParams({
        tag: linha.tagName,
        inicio: linha.inicio.slice(0, 16),
        fim: linha.fim.slice(0, 16),
    });
    return `/configuracao/treino-perfil?${parametros.toString()}`;
}

// Treino em lote com estas tags já marcadas (?tag=A&tag=B): fim do cadastro e da configuração técnica.
export function caminhoTreinoLote(tags: string[]): string {
    const parametros = new URLSearchParams();
    for (const tag of new Set(tags)) parametros.append("tag", tag);
    const texto = parametros.toString();
    return `/configuracao/treino-perfil/lote${texto ? `?${texto}` : ""}`;
}
