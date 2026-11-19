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

// Tags configuradas do cliente juntadas com os perfis (só leitura).
function ListaTagsTreino({ tags, selecionada, desabilitada, descricaoDe, aoSelecionar }: ListaTagsTreinoProps) {
    return (
        <Box sx={{ overflowX: "auto" }}>
            <Table size="small">
                <TableHead>
                    <TableRow>
                        <TableCell>Tag</TableCell>
                        <TableCell>Hoje é normal entre (aprox.)</TableCell>
                        <TableCell>Perfil de</TableCell>
                        <TableCell>Situação</TableCell>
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
                                    <Typography sx={{ fontWeight: 600 }}>{tag.tagName}</Typography>
                                    {descricao && (
                                        <Typography variant="body2" color="text.secondary">
                                            {descricao}
                                        </Typography>
                                    )}
                                </TableCell>
                                <TableCell>
                                    {tag.perfil
                                        ? faixaEmTexto(faixaNormal(tag.perfil, perfilSemNegativos(tag.perfil)), unidade)
                                        : "—"}
                                </TableCell>
                                <TableCell>{formatarDataHora(tag.perfil?.dataTreinamento)}</TableCell>
                                <TableCell>
                                    <Box sx={{ display: "flex", gap: 0.5, flexWrap: "wrap" }}>
                                        {!tag.perfil && <Chip size="small" color="warning" label="sem perfil" />}
                                        {!tag.configurada && <Chip size="small" label="não configurada" />}
                                        {tag.iaAtiva === false && <Chip size="small" label="IA desligada" />}
                                    </Box>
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
