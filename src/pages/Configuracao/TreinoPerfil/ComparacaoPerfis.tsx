import {
    Box,
    Chip,
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableRow,
} from "@mui/material";

import type { PerfilTag } from "../../../services/treinoPerfil";
import Ajuda from "./Ajuda";
import { formatarValor } from "../../../utils/numero";
import { faixaEmTexto, faixaNormal } from "./faixaNormal";
import { formatarDataHora, formatarPercentual } from "./formatar";
import { AJUDA } from "./textosAjuda";

interface Linha {
    rotulo: string;
    ajuda?: string;
    // Campo lido pela detecção (PredictionDetectionPreparationService).
    deteccao?: boolean;
    valor: (perfil: PerfilTag, unidade?: string, cortarEmZero?: boolean) => string;
}

function comUnidade(texto: string, unidade?: string) {
    return unidade ? `${texto} ${unidade}` : texto;
}

// Visão simples: o que muda, em termos que qualquer pessoa entende.
const LINHAS_SIMPLES: Linha[] = [
    {
        rotulo: "Faixa normal",
        ajuda: AJUDA.faixaNormal,
        valor: (p, u, cortar) => `entre ${faixaEmTexto(faixaNormal(p, cortar), u)}`,
    },
    { rotulo: "Valor típico", ajuda: AJUDA.valorTipico, valor: (p, u) => comUnidade(formatarValor(p.media), u) },
    {
        rotulo: "Variação normal",
        ajuda: AJUDA.variacaoNormal,
        valor: (p, u) => comUnidade(`± ${formatarValor(p.desvioPadrao)}`, u),
    },
    { rotulo: "Tempo em zero", ajuda: AJUDA.tempoEmZero, valor: (p) => formatarPercentual(p.percentualZeros) },
];

// Visão completa ("Detalhes técnicos"): todas as colunas relevantes, com os 4 da detecção em destaque.
const LINHAS_COMPLETAS: Linha[] = [
    { rotulo: "Valor típico (média)", deteccao: true, valor: (p) => formatarValor(p.media) },
    { rotulo: "Variação normal (desvio padrão)", deteccao: true, valor: (p) => formatarValor(p.desvioPadrao) },
    { rotulo: "Variação mínima relevante (deadband)", deteccao: true, valor: (p) => formatarValor(p.variacaoMinimaRelevante) },
    { rotulo: "Confiança do deadband", deteccao: true, valor: (p) => formatarPercentual(p.confiancaDeadband) },
    { rotulo: "Mínimo", valor: (p) => formatarValor(p.minimo) },
    { rotulo: "Máximo", valor: (p) => formatarValor(p.maximo) },
    { rotulo: "% de zeros", valor: (p) => formatarPercentual(p.percentualZeros) },
    { rotulo: "Pontos recebidos", valor: (p) => String(p.totalRegistrosHistorico) },
    { rotulo: "Pontos usados", valor: (p) => String(p.totalRegistrosUsados) },
    { rotulo: "Pontos removidos (IQR)", valor: (p) => String(p.totalOutliersRemovidos) },
    { rotulo: "Data do treino", valor: (p) => formatarDataHora(p.dataTreinamento) },
];

interface ComparacaoPerfisProps {
    atual: PerfilTag | null;
    candidato: PerfilTag;
    modo: "simples" | "completo";
    unidade?: string;
    // Corta o limite de baixo da faixa normal em zero (tag sem valor negativo no período).
    cortarEmZero?: boolean;
}

const celulaCabecalho = { color: "text.secondary", fontWeight: 500 };

// Perfil de hoje × perfil que o período produziria (não gravado).
function ComparacaoPerfis({ atual, candidato, modo, unidade, cortarEmZero = false }: ComparacaoPerfisProps) {
    const linhas = modo === "simples" ? LINHAS_SIMPLES : LINHAS_COMPLETAS;

    return (
        <Box sx={{ overflowX: "auto" }}>
            <Table size="small">
                <TableHead>
                    <TableRow>
                        <TableCell sx={celulaCabecalho} />
                        <TableCell align="right" sx={celulaCabecalho}>
                            Hoje
                        </TableCell>
                        <TableCell align="right" sx={celulaCabecalho}>
                            Com este período
                        </TableCell>
                    </TableRow>
                </TableHead>

                <TableBody>
                    {linhas.map((linha) => (
                        <TableRow key={linha.rotulo}>
                            <TableCell sx={{ fontWeight: linha.deteccao ? 700 : 400 }}>
                                {linha.rotulo}
                                {linha.ajuda && <Ajuda texto={linha.ajuda} />}
                                {linha.deteccao && (
                                    <Chip size="small" label="detecção" variant="outlined" sx={{ ml: 1 }} />
                                )}
                            </TableCell>
                            <TableCell align="right" sx={{ color: "text.secondary" }}>
                                {atual ? linha.valor(atual, unidade, cortarEmZero) : "sem perfil"}
                            </TableCell>
                            <TableCell align="right" sx={{ fontWeight: 600 }}>
                                {modo === "completo" && linha.rotulo === "Data do treino"
                                    ? "hora em que for aplicado"
                                    : linha.valor(candidato, unidade, cortarEmZero)}
                            </TableCell>
                        </TableRow>
                    ))}
                </TableBody>
            </Table>
        </Box>
    );
}

export default ComparacaoPerfis;
