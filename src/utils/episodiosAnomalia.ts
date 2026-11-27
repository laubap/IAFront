// Episódios da lista de Anomalias: leituras anômalas seguidas da mesma tag (mesmo cliente) viram uma
// linha só. Mais de N minutos entre uma leitura anômala e a próxima da mesma tag começa outro episódio
// (N = VITE_EPISODIO_INTERVALO_MIN; padrão 5). Só na tela: a IAApi continua gravando uma linha por leitura.

export const INTERVALO_EPISODIO_PADRAO_MIN = 5;

function lerIntervalo(texto: string | undefined): number {
    const numero = Number(texto?.trim().replace(",", "."));
    return Number.isFinite(numero) && numero > 0 ? numero : INTERVALO_EPISODIO_PADRAO_MIN;
}

export const INTERVALO_EPISODIO_MIN = lerIntervalo(import.meta.env.VITE_EPISODIO_INTERVALO_MIN);

interface LeituraBase {
    id: number;
    clienteId: string;
    tagName: string;
    dataDeteccao: string;
}

export interface EpisodioAnomalia<T extends LeituraBase> {
    // Estável enquanto o episódio cresce (cliente + tag + id da 1ª leitura): o diagnóstico aberto continua
    // aberto quando a lista se atualiza.
    chave: string;
    inicio: string;
    fim: string;
    // Da mais recente para a mais antiga.
    leituras: T[];
    maisRecente: T;
}

const instante = (leitura: LeituraBase) => new Date(leitura.dataDeteccao).getTime();

export function agruparEpisodios<T extends LeituraBase>(
    leituras: T[],
    intervaloMin: number = INTERVALO_EPISODIO_MIN
): EpisodioAnomalia<T>[] {
    const limiteMs = intervaloMin * 60_000;
    const porTag = new Map<string, T[]>();

    for (const leitura of leituras) {
        const grupo = `${leitura.clienteId.toUpperCase()}|${leitura.tagName.toUpperCase()}`;
        const lista = porTag.get(grupo);
        if (lista) lista.push(leitura);
        else porTag.set(grupo, [leitura]);
    }

    const episodios: EpisodioAnomalia<T>[] = [];

    for (const [grupo, lista] of porTag) {
        const ordenadas = [...lista].sort((a, b) => instante(a) - instante(b) || a.id - b.id);
        let atual: T[] = [];

        const fechar = () => {
            if (atual.length === 0) return;
            const primeira = atual[0];
            const ultima = atual[atual.length - 1];
            episodios.push({
                chave: `${grupo}|${primeira.id}`,
                inicio: primeira.dataDeteccao,
                fim: ultima.dataDeteccao,
                leituras: [...atual].reverse(),
                maisRecente: ultima,
            });
            atual = [];
        };

        for (const leitura of ordenadas) {
            const anterior = atual[atual.length - 1];
            if (anterior && instante(leitura) - instante(anterior) > limiteMs) fechar();
            atual.push(leitura);
        }
        fechar();
    }

    // O mais recente primeiro (pelo fim; empate, pelo início).
    return episodios.sort(
        (a, b) => new Date(b.fim).getTime() - new Date(a.fim).getTime() || new Date(b.inicio).getTime() - new Date(a.inicio).getTime()
    );
}

// Link do sino para o episódio de um aviso: /anomalias?tag=<tag>&leitura=<DataDeteccao>&id=<id da leitura>.
// O aviso (GET /api/notificacoes) é uma leitura, sem o início do episódio; a tela procura o episódio
// que tem essa leitura (pelo id; sem ele, o da mesma tag que contém o horário). O horário também escolhe
// o período. Na URL, para valer também ao recarregar a página.
export interface AvisoAnomalia {
    tag: string;
    leitura: string;
    instante: number;
    id: number | null;
}

export function enderecoDoAviso(tag: string, leitura: string, id: number): string {
    return `/anomalias?${new URLSearchParams({ tag, leitura, id: String(id) })}`;
}

export function lerAviso(parametros: URLSearchParams): AvisoAnomalia | null {
    const tag = parametros.get("tag")?.trim();
    const leitura = parametros.get("leitura")?.trim();
    if (!tag || !leitura) return null;

    const instante = new Date(leitura).getTime();
    const id = Number(parametros.get("id"));
    return Number.isNaN(instante) ? null : { tag, leitura, instante, id: Number.isInteger(id) && id > 0 ? id : null };
}

export function episodioDoAviso<T extends LeituraBase>(
    episodios: EpisodioAnomalia<T>[],
    aviso: AvisoAnomalia
): EpisodioAnomalia<T> | undefined {
    const tag = aviso.tag.toUpperCase();
    const daTag = episodios.filter((episodio) => episodio.maisRecente.tagName.toUpperCase() === tag);

    return (
        (aviso.id !== null ? daTag.find((episodio) => episodio.leituras.some((l) => l.id === aviso.id)) : undefined) ??
        daTag.find(
            (episodio) =>
                new Date(episodio.inicio).getTime() <= aviso.instante &&
                aviso.instante <= new Date(episodio.fim).getTime()
        )
    );
}
