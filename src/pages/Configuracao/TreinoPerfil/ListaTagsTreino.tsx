import {
    Box,
    Chip,
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableRow,
    Typography,
} from "@mui/material";

import ChevronRightIcon from "@mui/icons-material/ChevronRight";

import type { TagTreino } from "../../../services/treinoPerfil";
import { faixaEmTexto, faixaNormal, perfilSemNegativos } from "./faixaNormal";
import { formatarDataHora } from "./formatar";

export interface DescricaoTag {
    descricao?: string;
    unidade?: string;
}

interface ListaTagsTreinoProps {
    tags: TagTreino[];
    selecionada: string | null;
    desabilitada: boolean;
    descricaoDe: (tagName: string) => DescricaoTag;
    aoSelecionar: (tagName: string) => void;
}

const celulaCabecalho = { color: "text.secondary", fontWeight: 500 };

// Tags configuradas do cliente juntadas com os perfis (só leitura). A linha inteira é clicável.
function ListaTagsTreino({ tags, selecionada, desabilitada, descricaoDe, aoSelecionar }: ListaTagsTreinoProps) {
    return (
        <Box sx={{ overflowX: "auto" }}>
            <Table size="small">
                <TableHead>
                    <TableRow>
                        <TableCell sx={celulaCabecalho}>Tag</TableCell>
                        <TableCell sx={celulaCabecalho}>Hoje é normal entre (aprox.)</TableCell>
                        <TableCell sx={celulaCabecalho}>Perfil de</TableCell>
                        <TableCell sx={celulaCabecalho} />
                    </TableRow>
                </TableHead>

                <TableBody>
                    {tags.map((tag) => {
                        const { descricao, unidade } = descricaoDe(tag.tagName);

                        return (
                            <TableRow
                                key={tag.tagName}
                                hover={!desabilitada}
                                selected={tag.tagName === selecionada}
                                onClick={() => !desabilitada && aoSelecionar(tag.tagName)}
                                sx={{ cursor: desabilitada ? "default" : "pointer" }}
                            >
                                <TableCell>
                                    <Typography sx={{ fontWeight: 600, color: "text.primary" }}>{tag.tagName}</Typography>
                                    {descricao && (
                                        <Typography variant="body2" sx={{ color: "text.secondary" }}>
                                            {descricao}
                                        </Typography>
                                    )}
                                    <Box sx={{ display: "flex", gap: 0.5, flexWrap: "wrap", mt: 0.5 }}>
                                        {!tag.perfil && <Chip size="small" color="warning" variant="outlined" label="sem perfil" />}
                                        {!tag.configurada && <Chip size="small" variant="outlined" label="não configurada" />}
                                        {tag.iaAtiva === false && <Chip size="small" variant="outlined" label="IA desligada" />}
                                    </Box>
                                </TableCell>
                                <TableCell>
                                    {tag.perfil
                                        ? faixaEmTexto(faixaNormal(tag.perfil, perfilSemNegativos(tag.perfil)), unidade)
                                        : "—"}
                                </TableCell>
                                <TableCell sx={{ color: "text.secondary" }}>
                                    {formatarDataHora(tag.perfil?.dataTreinamento)}
                                </TableCell>
                                <TableCell align="right" sx={{ width: 40, color: "text.secondary" }}>
                                    <ChevronRightIcon fontSize="small" />
                                </TableCell>
                            </TableRow>
                        );
                    })}
                </TableBody>
            </Table>
        </Box>
    );
}

export default ListaTagsTreino;
