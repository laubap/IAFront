import type { ReactNode } from "react";
import {
    Box,
    Button,
    Chip,
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableRow,
    Tooltip,
    Typography,
} from "@mui/material";

import type { RelacaoTagResumo } from "../../../services/relacoesTags";
import Ajuda from "../TreinoPerfil/Ajuda";
import { formatarDataHora } from "../TreinoPerfil/formatar";
import { condicaoEmTexto, r2EmTexto, tagsDasEntradas } from "./formatarRelacao";
import { AJUDA } from "./textosAjuda";

interface ListaRelacoesProps {
    relacoes: RelacaoTagResumo[];
    // Motivo para as ações ainda desabilitadas; null = habilitadas.
    motivoAcoesDesabilitadas: string | null;
    aoRecalibrar: (relacao: RelacaoTagResumo) => void;
    aoDuplicar: (relacao: RelacaoTagResumo) => void;
}

const celulaCabecalho = { color: "text.secondary", fontWeight: 500, whiteSpace: "nowrap" };

function Cabecalho({ texto, ajuda }: { texto: string; ajuda?: string }) {
    return (
        <TableCell sx={celulaCabecalho}>
            <Box sx={{ display: "inline-flex", alignItems: "center", gap: 0.25 }}>
                {texto}
                {ajuda && <Ajuda texto={ajuda} />}
            </Box>
        </TableCell>
    );
}

// Botão pequeno; desabilitado, explica o motivo ao passar o mouse.
function Acao({ texto, motivo, aoClicar }: { texto: string; motivo: string | null; aoClicar: () => void }) {
    const botao: ReactNode = (
        <Button size="small" color="inherit" disabled={Boolean(motivo)} onClick={aoClicar}>
            {texto}
        </Button>
    );

    return motivo ? (
        <Tooltip title={motivo} arrow>
            <span>{botao}</span>
        </Tooltip>
    ) : (
        botao
    );
}

// Relações do cliente (só leitura). Uma linha por relação; ações por linha.
function ListaRelacoes({ relacoes, motivoAcoesDesabilitadas, aoRecalibrar, aoDuplicar }: ListaRelacoesProps) {
    return (
        <Box sx={{ overflowX: "auto" }}>
            <Table size="small">
                <TableHead>
                    <TableRow>
                        <Cabecalho texto="Relação" ajuda={AJUDA.relacao} />
                        <Cabecalho texto="Tag prevista" ajuda={AJUDA.tagPrevista} />
                        <Cabecalho texto="Entradas" ajuda={AJUDA.entradas} />
                        <Cabecalho texto="Condição" ajuda={AJUDA.condicao} />
                        <Cabecalho texto="Situação" ajuda={AJUDA.ativa} />
                        <Cabecalho texto="R²" ajuda={AJUDA.r2} />
                        <Cabecalho texto="Calibrada em" />
                        <TableCell sx={celulaCabecalho} />
                    </TableRow>
                </TableHead>

                <TableBody>
                    {relacoes.map((relacao) => (
                        <TableRow key={relacao.id}>
                            <TableCell>
                                <Typography sx={{ fontWeight: 600, color: "text.primary" }}>{relacao.nome}</Typography>
                            </TableCell>
                            <TableCell sx={{ whiteSpace: "nowrap" }}>{relacao.tagPrevista}</TableCell>
                            <TableCell>
                                <Box sx={{ display: "flex", gap: 0.5, flexWrap: "wrap" }}>
                                    {tagsDasEntradas(relacao.entradas).map((tag) => (
                                        <Chip key={tag} size="small" variant="outlined" label={tag} />
                                    ))}
                                </Box>
                            </TableCell>
                            <TableCell sx={{ color: relacao.condicaoEstado ? "text.primary" : "text.secondary" }}>
                                {condicaoEmTexto(relacao.condicaoEstado)}
                            </TableCell>
                            <TableCell>
                                {relacao.ativo ? (
                                    <Chip size="small" color="success" variant="outlined" label="ativa" />
                                ) : (
                                    <Chip size="small" variant="outlined" label="inativa" />
                                )}
                            </TableCell>
                            <TableCell>{r2EmTexto(relacao.r2)}</TableCell>
                            <TableCell sx={{ color: "text.secondary", whiteSpace: "nowrap" }}>
                                {formatarDataHora(relacao.dataCalibracao)}
                            </TableCell>
                            <TableCell align="right" sx={{ whiteSpace: "nowrap" }}>
                                <Acao
                                    texto="Recalibrar"
                                    motivo={motivoAcoesDesabilitadas}
                                    aoClicar={() => aoRecalibrar(relacao)}
                                />
                                <Acao
                                    texto="Duplicar"
                                    motivo={motivoAcoesDesabilitadas}
                                    aoClicar={() => aoDuplicar(relacao)}
                                />
                            </TableCell>
                        </TableRow>
                    ))}
                </TableBody>
            </Table>
        </Box>
    );
}

export default ListaRelacoes;
