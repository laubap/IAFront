import { Box, Table, TableBody, TableCell, TableHead, TableRow } from "@mui/material";

import type { CandidatoRelacao, RelacaoTag, TagEstadoCadastrada } from "../../../services/relacoesTags";
import Ajuda from "../TreinoPerfil/Ajuda";
import { numeroSimples } from "../TreinoPerfil/faixaNormal";
import { formatarDataHora } from "../TreinoPerfil/formatar";
import { contaEmTexto, lerPares, r2EmTexto } from "./formatarRelacao";
import { condicaoEmTextoRotulada } from "../../../utils/rotulosEstado";
import { descontinuidadeEmTexto, respostaEmTexto } from "./respostaDinamica";
import { AJUDA } from "./textosAjuda";

interface ComparacaoRelacoesProps {
    atual: RelacaoTag;
    candidato: CandidatoRelacao;
    tagsEstado: TagEstadoCadastrada[];
    unidade?: string;
}

interface Linha {
    rotulo: string;
    ajuda?: string;
    hoje: string;
    nova: string;
}

function comUnidade(texto: string, unidade?: string) {
    return unidade ? `${texto} ${unidade}` : texto;
}

function periodoEmTexto(inicio: string | null, fim: string | null): string {
    return inicio && fim ? `${formatarDataHora(inicio)} a ${formatarDataHora(fim)}` : "—";
}

function minutos(valor: number | null | undefined): string {
    return valor === null || valor === undefined ? "padrão" : `${valor} min`;
}

// Recalibrar: a relação gravada hoje ao lado da que o período escolhido daria. Linhas que mudam
// ficam em negrito.
function ComparacaoRelacoes({ atual, candidato, tagsEstado, unidade }: ComparacaoRelacoesProps) {
    const linhas: Linha[] = [
        {
            rotulo: "Conta",
            ajuda: AJUDA.conta,
            hoje: contaEmTexto(atual.tagName, atual.intercepto, lerPares(atual.entradas)),
            nova: contaEmTexto(
                candidato.tagPrevista,
                candidato.intercepto,
                candidato.coeficientes.map((c) => ({ tag: c.tag, numero: c.coeficiente }))
            ),
        },
        {
            rotulo: "Tolerância",
            ajuda: AJUDA.tolerancia,
            hoje: comUnidade(`± ${numeroSimples(atual.toleranciaDesvio)}`, unidade),
            nova: comUnidade(`± ${numeroSimples(candidato.toleranciaDesvio)}`, unidade),
        },
        { rotulo: "R²", ajuda: AJUDA.r2, hoje: r2EmTexto(atual.r2), nova: r2EmTexto(candidato.r2) },
        {
            rotulo: "Minutos usados",
            ajuda: AJUDA.pontos,
            hoje: atual.pontos === null ? "—" : `${atual.pontos.toLocaleString("pt-BR")} min`,
            nova: `${candidato.pontos.toLocaleString("pt-BR")} min`,
        },
        {
            rotulo: "Condição",
            ajuda: AJUDA.condicao,
            hoje: condicaoEmTextoRotulada(atual.condicaoEstado, tagsEstado),
            nova: condicaoEmTextoRotulada(candidato.condicaoEstado, tagsEstado),
        },
        {
            rotulo: "Tempo de resposta",
            ajuda: AJUDA.tau,
            hoje: respostaEmTexto(atual.tauMinutos),
            nova: respostaEmTexto(candidato.tauMinutos),
        },
        {
            rotulo: "Descontinuidade",
            ajuda: AJUDA.sentido,
            hoje: descontinuidadeEmTexto(atual.sentidoDescontinuidade, atual.multiplicadorDescontinuidade),
            nova: descontinuidadeEmTexto(candidato.sentidoDescontinuidade, candidato.multiplicadorDescontinuidade),
        },
        {
            rotulo: "Janela / persistência",
            hoje: `${minutos(atual.janelaMinutos)} / ${minutos(atual.persistenciaMinutos)}`,
            nova: `${minutos(candidato.janelaMinutos)} / ${minutos(candidato.persistenciaMinutos)}`,
        },
        {
            rotulo: "Período da calibração",
            hoje: periodoEmTexto(atual.periodoInicio, atual.periodoFim),
            nova: periodoEmTexto(candidato.periodoInicio, candidato.periodoFim),
        },
    ];

    return (
        <Box sx={{ overflowX: "auto" }}>
            <Table size="small">
                <TableHead>
                    <TableRow>
                        <TableCell sx={{ color: "text.secondary" }} />
                        <TableCell sx={{ color: "text.secondary" }}>Hoje</TableCell>
                        <TableCell sx={{ color: "text.secondary" }}>Com este período</TableCell>
                    </TableRow>
                </TableHead>
                <TableBody>
                    {linhas.map((linha) => {
                        const mudou = linha.hoje !== linha.nova;
                        return (
                            <TableRow key={linha.rotulo}>
                                <TableCell sx={{ color: "text.secondary", whiteSpace: "nowrap" }}>
                                    <Box sx={{ display: "inline-flex", alignItems: "center", gap: 0.25 }}>
                                        {linha.rotulo}
                                        {linha.ajuda && <Ajuda texto={linha.ajuda} />}
                                    </Box>
                                </TableCell>
                                <TableCell>{linha.hoje}</TableCell>
                                <TableCell sx={{ fontWeight: mudou ? 600 : 400 }}>{linha.nova}</TableCell>
                            </TableRow>
                        );
                    })}
                </TableBody>
            </Table>
        </Box>
    );
}

export default ComparacaoRelacoes;
