import type { DetalheTecnico, FaixaNormalDetalhe, Medida } from "../../services/detalheTecnico";
import { tagCurta } from "../../utils/nomeTag";

// Uma linha de "O que a IA viu".
export interface LinhaViu {
    chave: string;
    // Detector, Regra ou Relação.
    tipo: string;
    nome: string;
    disparou: boolean;
    frase: string;
    // Números de apoio, um por item ("Esperado: 118,65 m3/h").
    detalhes: { texto: string; leitura: number | null }[];
    nota: number | null;
    leiturasQueDisparou: number | null;
    primeiroDisparo: string | null;
}

const igual = (a: string, b: string) => a.trim().toUpperCase() === b.trim().toUpperCase();

function comMedida(rotulo: string, medida: Medida | null): LinhaViu["detalhes"] {
    return medida ? [{ texto: `${rotulo}: ${medida.texto}`, leitura: medida.leitura }] : [];
}

// Detectores, regras e relações numa lista só, sem repetir: a mesma regra vem em "detectores" (o episódio) e em
// "regras" ou "relacoes" (os números da leitura). Quem disparou vem primeiro, na ordem da API.
export function linhasDoQueViu(detalhe: DetalheTecnico): LinhaViu[] {
    const linhas: LinhaViu[] = [];
    const temRelacoes = detalhe.relacoes.length > 0;
    const detectorRelacao = detalhe.detectores.find((detector) => detector.id === "relacaoTags");
    const usadas = new Set<string>();

    const incluirRelacoes = () => {
        for (const relacao of detalhe.relacoes) {
            const decisiva = relacao.decisiva ? detectorRelacao : undefined;
            linhas.push({
                chave: `relacao-${relacao.relacaoId}`,
                tipo: "Relação",
                nome: relacao.nome,
                disparou: relacao.confirmada || Boolean(decisiva?.disparou),
                frase: relacao.frase,
                detalhes: [
                    ...comMedida("Esperado", relacao.esperado),
                    ...comMedida("Medido", relacao.medido),
                    ...comMedida("Desvio médio", relacao.desvioMedio),
                    ...comMedida("Tolerância", relacao.tolerancia),
                    ...relacao.entradas.flatMap((entrada) =>
                        comMedida(
                            entrada.descricao
                                ? `${tagCurta(entrada.tagName)} · ${entrada.descricao}`
                                : tagCurta(entrada.tagName),
                            entrada.medido
                        )
                    ),
                    ...relacao.condicao.map((c) => ({
                        texto: `${c.equipamento ?? tagCurta(c.tagName)}: ${c.rotulo ?? c.leitura ?? "sem leitura"}`,
                        leitura: c.leitura,
                    })),
                ],
                nota: decisiva?.nota ?? null,
                leiturasQueDisparou: decisiva?.leiturasQueDisparou ?? null,
                primeiroDisparo: decisiva?.primeiroDisparo ?? null,
            });
        }
    };

    for (const detector of detalhe.detectores) {
        if (detector.id === "relacaoTags" && temRelacoes) {
            incluirRelacoes();
            continue;
        }
        const regra = detalhe.regras.find((item) => item.regra === detector.id);
        if (regra) usadas.add(regra.regra);
        linhas.push({
            chave: `detector-${detector.id}`,
            tipo: detector.grupo === "regra" ? "Regra" : "Detector",
            nome: detector.nome,
            disparou: detector.disparou,
            frase: detector.frase,
            detalhes: (regra?.limites ?? []).map((limite) => ({
                texto: `${limite.nome}: ${limite.texto}`,
                leitura: limite.leitura,
            })),
            nota: detector.nota,
            leiturasQueDisparou: detector.leiturasQueDisparou,
            primeiroDisparo: detector.primeiroDisparo,
        });
    }

    if (temRelacoes && !detectorRelacao) incluirRelacoes();

    for (const regra of detalhe.regras.filter((item) => !usadas.has(item.regra))) {
        linhas.push({
            chave: `regra-${regra.regra}`,
            tipo: "Regra",
            nome: regra.nome,
            disparou: regra.disparou,
            frase: regra.frase,
            detalhes: regra.limites.map((limite) => ({
                texto: `${limite.nome}: ${limite.texto}`,
                leitura: limite.leitura,
            })),
            nota: null,
            leiturasQueDisparou: null,
            primeiroDisparo: null,
        });
    }

    // sort estável: dentro de cada grupo fica a ordem da API.
    return linhas.sort((a, b) => Number(b.disparou) - Number(a.disparou));
}

// O detalhe desenha o gráfico: só com detalhe gravado (anomalia nova) e com histórico.
export function temGraficoNoDetalhe(detalhe: DetalheTecnico): boolean {
    return detalhe.detalheDisponivel && detalhe.serie.disponivel && detalhe.serie.pontos.length > 0;
}

// Frase da faixa normal, com a situação da planta no fim só se a frase ainda não a trouxer.
export function fraseDaFaixa(faixa: FaixaNormalDetalhe): string {
    const simples = (texto: string) => texto.trim().replace(/\s+/g, " ").toLocaleLowerCase("pt-BR");
    const situacao = faixa.estado?.texto?.trim().replace(/[.]$/, "") ?? "";
    if (!situacao || simples(faixa.frase).includes(simples(situacao))) return faixa.frase;
    return `${faixa.frase} Situação: ${situacao}.`;
}

// Equipamento da tag: o que a API manda nela; senão o da tag de estado, quando é a própria; senão null (reserva:
// o contexto da tag).
export function equipamentoDoDetalhe(detalhe: DetalheTecnico): string | null {
    const daTag = detalhe.tag.equipamento?.trim();
    if (daTag) return daTag;
    return detalhe.equipamentos.find((item) => igual(item.tagName, detalhe.tag.tagName))?.equipamento ?? null;
}

export function duracaoEmTexto(inicio: string, fim: string): string {
    const minutos = Math.round((new Date(fim).getTime() - new Date(inicio).getTime()) / 60_000);
    if (!Number.isFinite(minutos)) return "—";
    if (minutos < 1) return "menos de 1 min";
    if (minutos < 60) return `${minutos} min`;
    const resto = minutos % 60;
    return resto === 0 ? `${Math.floor(minutos / 60)} h` : `${Math.floor(minutos / 60)} h ${resto} min`;
}
