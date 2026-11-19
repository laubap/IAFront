import { useState } from "react";
import {
    Alert,
    AlertTitle,
    Box,
    Button,
    Collapse,
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableRow,
    Typography,
} from "@mui/material";

import type { AvisoTreinoPerfil } from "../../../services/treinoPerfil";
import { textoAviso, tituloAviso } from "./textosAvisos";

interface AvisosProps {
    avisos: AvisoTreinoPerfil[];
    informacoes: AvisoTreinoPerfil[];
}

// Pontos de atenção em linguagem simples. Não impedem aplicar nem mudam a detecção.
export function AvisosSimulacao({ avisos, informacoes }: AvisosProps) {
    return (
        <Box sx={{ display: "flex", flexDirection: "column", gap: 1 }}>
            {avisos.length === 0 && (
                <Alert severity="success">Nenhum ponto de atenção sobre o período escolhido.</Alert>
            )}

            {avisos.map((aviso) => (
                <Alert key={aviso.codigo} severity="warning">
                    <AlertTitle>{tituloAviso(aviso)}</AlertTitle>
                    {textoAviso(aviso)}
                </Alert>
            ))}

            {informacoes.map((informacao) => (
                <Alert key={informacao.codigo} severity="info">
                    <AlertTitle>{tituloAviso(informacao)}</AlertTitle>
                    {textoAviso(informacao)}
                </Alert>
            ))}
        </Box>
    );
}

function numero(valor: number | null): string {
    return valor === null ? "—" : valor.toLocaleString("pt-BR", { maximumFractionDigits: 3 });
}

// Para "Detalhes técnicos": código, texto original da API, valor e limite.
export function AvisosTecnicos({ avisos, informacoes }: AvisosProps) {
    const todos = [
        ...avisos.map((aviso) => ({ ...aviso, tipo: "aviso" })),
        ...informacoes.map((informacao) => ({ ...informacao, tipo: "informação" })),
    ];

    if (todos.length === 0) {
        return (
            <Typography variant="body2" color="text.secondary">
                A API não devolveu avisos nem informações.
            </Typography>
        );
    }

    return (
        <Box sx={{ overflowX: "auto" }}>
            <Table size="small">
                <TableHead>
                    <TableRow>
                        <TableCell>Código</TableCell>
                        <TableCell>Tipo</TableCell>
                        <TableCell>Texto da API</TableCell>
                        <TableCell align="right">Valor</TableCell>
                        <TableCell align="right">Limite</TableCell>
                    </TableRow>
                </TableHead>
                <TableBody>
                    {todos.map((item) => (
                        <TableRow key={`${item.tipo}-${item.codigo}`}>
                            <TableCell sx={{ fontFamily: "monospace" }}>{item.codigo}</TableCell>
                            <TableCell>{item.tipo}</TableCell>
                            <TableCell>{item.mensagem}</TableCell>
                            <TableCell align="right">{numero(item.valor)}</TableCell>
                            <TableCell align="right">{numero(item.limite)}</TableCell>
                        </TableRow>
                    ))}
                </TableBody>
            </Table>
        </Box>
    );
}

interface BloqueiosSimulacaoProps {
    bloqueios: string[];
    detalheBridge: string | null;
}

// Bloqueios (400 da API): não há prévia para este período.
export function BloqueiosSimulacao({ bloqueios, detalheBridge }: BloqueiosSimulacaoProps) {
    const [mostrarDetalhe, setMostrarDetalhe] = useState(false);

    return (
        <Alert severity="error">
            <AlertTitle>Não foi possível fazer a prévia com este período</AlertTitle>

            {bloqueios.map((bloqueio) => (
                <Typography key={bloqueio} variant="body2">
                    {bloqueio}
                </Typography>
            ))}

            <Typography variant="body2" sx={{ mt: 1 }}>
                Escolha outro período e tente de novo.
            </Typography>

            {detalheBridge && (
                <>
                    <Button size="small" color="inherit" sx={{ mt: 1, px: 0 }} onClick={() => setMostrarDetalhe((v) => !v)}>
                        {mostrarDetalhe ? "Ocultar detalhe técnico" : "Ver detalhe técnico"}
                    </Button>

                    <Collapse in={mostrarDetalhe}>
                        <Typography variant="body2" sx={{ fontFamily: "monospace", whiteSpace: "pre-wrap" }}>
                            {detalheBridge}
                        </Typography>
                    </Collapse>
                </>
            )}
        </Alert>
    );
}
