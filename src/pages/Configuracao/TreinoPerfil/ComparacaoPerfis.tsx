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
import { faixaEmTexto, faixaNormal, numeroSimples } from "./faixaNormal";
import { formatarDataHora, formatarNumero, formatarPercentual } from "./formatar";

interface Linha {
    rotulo: string;
    // Campo lido pela detecção (PredictionDetectionPreparationService).
    deteccao?: boolean;
    valor: (perfil: PerfilTag, unidade?: string, cortarEmZero?: boolean) => string;
}

function comUnidade(texto: string, unidade?: string) {
    return unidade ? `${texto} ${unidade}` : texto;
}

// Visão simples: o que muda para quem não é técnico.
const LINHAS_SIMPLES: Linha[] = [
    {
        rotulo: "Faixa normal (aproximada)",
        valor: (p, u, cortar) => `entre ${faixaEmTexto(faixaNormal(p, cortar), u)}`,
    },
    { rotulo: "Valor típico", valor: (p, u) => comUnidade(numeroSimples(p.media), u) },
    { rotulo: "Variação normal", valor: (p, u) => comUnidade(`± ${numeroSimples(p.desvioPadrao)}`, u) },
    { rotulo: "Tempo em zero", valor: (p) => formatarPercentual(p.percentualZeros) },
];

// Visão completa ("Detalhes técnicos"): todas as colunas relevantes, com os 4 da detecção em destaque.
const LINHAS_COMPLETAS: Linha[] = [
    { rotulo: "Valor típico (média)", deteccao: true, valor: (p) => formatarNumero(p.media) },
    { rotulo: "Variação normal (desvio padrão)", deteccao: true, valor: (p) => formatarNumero(p.desvioPadrao) },
    { rotulo: "Variação mínima relevante (deadband)", deteccao: true, valor: (p) => formatarNumero(p.variacaoMinimaRelevante) },
    { rotulo: "Confiança do deadband", deteccao: true, valor: (p) => formatarPercentual(p.confiancaDeadband) },
    { rotulo: "Mínimo", valor: (p) => formatarNumero(p.minimo) },
    { rotulo: "Máximo", valor: (p) => formatarNumero(p.maximo) },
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

// Perfil de hoje × perfil que o período produziria (não gravado).
function ComparacaoPerfis({ atual, candidato, modo, unidade, cortarEmZero = false }: ComparacaoPerfisProps) {
    const linhas = modo === "simples" ? LINHAS_SIMPLES : LINHAS_COMPLETAS;

    return (
        <Box sx={{ overflowX: "auto" }}>
            <Table size="small">
                <TableHead>
                    <TableRow>
                        <TableCell />
                        <TableCell align="right">Hoje</TableCell>
                        <TableCell align="right">Com este período</TableCell>
                    </TableRow>
                </TableHead>

                <TableBody>
                    {linhas.map((linha) => (
                        <TableRow key={linha.rotulo}>
                            <TableCell sx={{ fontWeight: linha.deteccao ? 700 : 400 }}>
                                {linha.rotulo}
                                {linha.deteccao && (
                                    <Chip size="small" label="detecção" color="primary" variant="outlined" sx={{ ml: 1 }} />
                                )}
                            </TableCell>
                            <TableCell align="right">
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
