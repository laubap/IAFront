import type { ReactNode } from "react";
import CircleIcon from "@mui/icons-material/Circle";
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

import type { RelacaoTagResumo, TagEstadoCadastrada } from "../../../services/relacoesTags";
import NomeTag from "../../../components/NomeTag/NomeTag";
import Ajuda from "../TreinoPerfil/Ajuda";
import { formatarDataHora } from "../TreinoPerfil/formatar";
import { lerPares, r2EmTexto, tagsDasEntradas } from "./formatarRelacao";
import { estadoEmTexto } from "../../../utils/rotulosEstado";
import { AJUDA } from "./textosAjuda";

interface ListaRelacoesProps {
    relacoes: RelacaoTagResumo[];
    // Para os rótulos dos estados na condição (null = ainda lendo: mostra o número).
    tagsEstado: TagEstadoCadastrada[] | null;
    // Relação em recalibração ou duplicação (linha destacada).
    selecionada: number | null;
    // Motivo para as ações desabilitadas; null = habilitadas.
    motivoAcoesDesabilitadas: string | null;
    aoSelecionar: (relacao: RelacaoTagResumo) => void;
    aoRecalibrar: (relacao: RelacaoTagResumo) => void;
    aoDuplicar: (relacao: RelacaoTagResumo) => void;
    // Selo "ao vivo" da relação, embaixo do nome (sem status: nada).
    seloDe?: (relacao: RelacaoTagResumo) => ReactNode;
}

// Janela estreita (notebook ou projetor, ~1280 px): colunas mais justas, para a tabela caber sem rolar.
const JANELA_ESTREITA = "@media (max-width: 1420px)";

// Títulos podem quebrar em duas linhas ("Última / alteração"): a tabela cabe na tela com os rótulos dos estados.
const celulaCabecalho = { lineHeight: 1.3 };

// Ponto da pílula de situação, na mesma cor do texto dela.
const ponto = <CircleIcon sx={{ fontSize: 9, "&&": { color: "inherit" } }} />;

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

// Botão pequeno com dica; desabilitado, a dica explica o motivo.
function Acao({
    texto,
    ajuda,
    motivo,
    aoClicar,
}: {
    texto: string;
    ajuda: string;
    motivo: string | null;
    aoClicar: () => void;
}) {
    const botao: ReactNode = (
        <Button
            size="small"
            variant="outlined"
            disabled={Boolean(motivo)}
            onClick={(evento) => {
                // Não escolhe a linha de novo (a ação já escolhe).
                evento.stopPropagation();
                aoClicar();
            }}
        >
            {texto}
        </Button>
    );

    return (
        <Tooltip title={motivo ?? ajuda} arrow>
            <span>{botao}</span>
        </Tooltip>
    );
}

// Relações do cliente. Clicar na linha escolhe a relação (voltar, ativar, desativar no resumo);
// Recalibrar e Duplicar abrem os passos.
function ListaRelacoes({
    relacoes,
    tagsEstado,
    selecionada,
    motivoAcoesDesabilitadas,
    aoSelecionar,
    aoRecalibrar,
    aoDuplicar,
    seloDe,
}: ListaRelacoesProps) {
    return (
        <Box sx={{ overflowX: "auto" }}>
            <Table size="small" sx={{ [JANELA_ESTREITA]: { "& .MuiTableCell-root": { px: 1 } } }}>
                <TableHead>
                    <TableRow>
                        <Cabecalho texto="Relação" ajuda={AJUDA.relacao} />
                        <Cabecalho texto="Tag prevista" ajuda={AJUDA.tagPrevista} />
                        <Cabecalho texto="Entradas" ajuda={AJUDA.entradas} />
                        <Cabecalho texto="Condição" ajuda={AJUDA.condicao} />
                        <Cabecalho texto="Situação" ajuda={AJUDA.ativa} />
                        <Cabecalho texto="R²" ajuda={AJUDA.r2} />
                        <Cabecalho texto="Última alteração" ajuda={AJUDA.ultimaAlteracao} />
                        <TableCell sx={celulaCabecalho} />
                    </TableRow>
                </TableHead>

                <TableBody>
                    {relacoes.map((relacao) => (
                        <TableRow
                            key={relacao.id}
                            hover
                            selected={relacao.id === selecionada}
                            onClick={() => aoSelecionar(relacao)}
                            sx={{ cursor: "pointer" }}
                        >
                            <TableCell sx={{ minWidth: 150, [JANELA_ESTREITA]: { minWidth: 110 } }}>
                                <Typography sx={{ fontWeight: 600, color: "text.primary" }}>{relacao.nome}</Typography>
                                {seloDe && <Box sx={{ mt: 0.5 }}>{seloDe(relacao)}</Box>}
                            </TableCell>
                            <TableCell sx={{ minWidth: 150, [JANELA_ESTREITA]: { minWidth: 110 } }}>
                                <NomeTag tag={relacao.tagPrevista} duasLinhas />
                            </TableCell>
                            <TableCell sx={{ minWidth: 170, [JANELA_ESTREITA]: { minWidth: 130 } }}>
                                <Box sx={{ display: "flex", flexDirection: "column", gap: 0.75 }}>
                                    {tagsDasEntradas(relacao.entradas).map((tag) => (
                                        <Box key={tag}>
                                            <NomeTag tag={tag} duasLinhas />
                                        </Box>
                                    ))}
                                </Box>
                            </TableCell>
                            <TableCell sx={{ color: relacao.condicaoEstado ? "text.primary" : "text.secondary" }}>
                                {/* Um par por linha, sem quebrar no meio ("TAG42 = 1"). */}
                                {lerPares(relacao.condicaoEstado).length === 0
                                    ? "qualquer estado"
                                    : lerPares(relacao.condicaoEstado).map((par) => (
                                          <Box key={par.tag} sx={{ whiteSpace: "nowrap" }}>
                                              {estadoEmTexto(par.tag, par.numero, tagsEstado)}
                                          </Box>
                                      ))}
                            </TableCell>
                            <TableCell>
                                {relacao.ativo ? (
                                    <Chip size="small" color="success" icon={ponto} label="ativa" />
                                ) : (
                                    <Chip size="small" icon={ponto} label="inativa" />
                                )}
                            </TableCell>
                            <TableCell>{r2EmTexto(relacao.r2)}</TableCell>
                            <TableCell sx={{ color: "text.secondary" }}>
                                {formatarDataHora(relacao.dataCalibracao)}
                            </TableCell>
                            <TableCell align="right">
                                {/* Ações empilhadas: a tabela cabe na largura da tela sem rolar. */}
                                <Box sx={{ display: "flex", flexDirection: "column", alignItems: "flex-end", gap: 0.5 }}>
                                    <Acao
                                        texto="Recalibrar"
                                        ajuda={AJUDA.recalibrar}
                                        motivo={motivoAcoesDesabilitadas}
                                        aoClicar={() => aoRecalibrar(relacao)}
                                    />
                                    <Acao
                                        texto="Duplicar"
                                        ajuda={AJUDA.duplicar}
                                        motivo={motivoAcoesDesabilitadas}
                                        aoClicar={() => aoDuplicar(relacao)}
                                    />
                                </Box>
                            </TableCell>
                        </TableRow>
                    ))}
                </TableBody>
            </Table>
        </Box>
    );
}

export default ListaRelacoes;
