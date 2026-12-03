import type { ItemStatusRelacao } from "../../../services/relacoesTags";

// Avaliada há no máximo isto: está rodando ao vivo.
export const MINUTOS_AO_VIVO = 5;

export interface SituacaoAoVivo {
    cor: "verde" | "cinza" | "amarelo";
    texto: string;
    // Dica do mouse: os contadores (e o último motivo, se houver).
    dica: string;
}

// "16:28" no mesmo dia de agora; senão "02/12 16:28".
function hora(texto: string, agora: number): string {
    const data = new Date(texto);
    if (Number.isNaN(data.getTime())) return texto;
    const mesmoDia = data.toDateString() === new Date(agora).toDateString();
    const so = data.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
    return mesmoDia ? so : `${data.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" })} ${so}`;
}

// Selo de uma relação (ou do balanço) pelo item do status. agora = quando o status foi lido.
//   cinza    sem item, ou nenhuma avaliada;
//   amarelo  o último resultado não foi avaliável, ou a última avaliação tem mais de 5 min;
//   verde    avaliada nos últimos 5 min.
export function situacaoAoVivo(item: ItemStatusRelacao | undefined, desde: string, agora: number): SituacaoAoVivo {
    const inicio = hora(desde, agora);
    const contadores = item
        ? `${item.avaliadas.toLocaleString("pt-BR")} avaliadas / ${item.naoAvaliaveis.toLocaleString("pt-BR")} ` +
          `não avaliáveis desde ${inicio}.`
        : `Nenhuma avaliação desde ${inicio}.`;
    const ultimoMotivo = item?.ultimoDetalhe ? ` Último motivo: ${item.ultimoDetalhe}` : "";
    const dica = contadores + ultimoMotivo;

    if (!item || item.avaliadas === 0) {
        return { cor: "cinza", texto: `Ainda não avaliada desde ${inicio}`, dica };
    }

    if (item.ultimoResultado === "nao_avaliavel") {
        return {
            cor: "amarelo",
            texto: `Não está rodando: ${item.ultimoDetalhe ?? "a última avaliação não foi possível"}`,
            dica: contadores,
        };
    }

    const ultima = item.ultimaAvaliacao ? new Date(item.ultimaAvaliacao).getTime() : Number.NaN;
    if (!(agora - ultima <= MINUTOS_AO_VIVO * 60_000)) {
        const quando = item.ultimaAvaliacao ? `sem avaliação desde ${hora(item.ultimaAvaliacao, agora)}` : "sem avaliação recente";
        return { cor: "amarelo", texto: `Não está rodando: ${quando}`, dica };
    }

    return {
        cor: "verde",
        texto: `Rodando ao vivo · última avaliação ${hora(item.ultimaAvaliacao ?? "", agora)}`,
        dica,
    };
}
