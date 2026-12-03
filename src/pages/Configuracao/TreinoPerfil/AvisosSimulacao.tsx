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

import InfoOutlinedIcon from "@mui/icons-material/InfoOutlined";

import type { AvisoTreinoPerfil } from "../../../services/treinoPerfil";
import { COR } from "./estilo";
import type { ContextoAviso } from "./textosAvisos";
import Ajuda from "./Ajuda";
import { dicaAviso, textoAviso, tituloAviso } from "./textosAvisos";

// Aviso com a tag a que se refere (relação entre tags: buraco, valor_congelado); opcional.
type AvisoComTag = AvisoTreinoPerfil & { tag?: string | null };

interface AvisosProps {
    avisos: AvisoComTag[];
    informacoes: AvisoTreinoPerfil[];
}

interface AvisosSimulacaoProps extends AvisosProps {
    // Textos da tela: "perfil" (padrão) ou "relacao".
    contexto?: ContextoAviso;
}

// (?) ao lado do título, com a frase que explica o que ele quer dizer; nada se o aviso não tiver dica.
function DicaDoTitulo({ aviso, contexto }: { aviso: AvisoTreinoPerfil; contexto: ContextoAviso }) {
    const dica = dicaAviso(aviso, contexto);
    return dica ? (
        <Box component="span" sx={{ ml: 0.5, verticalAlign: "middle" }}>
            <Ajuda texto={dica} />
        </Box>
    ) : null;
}

// Pontos de atenção em linguagem simples. Não impedem aplicar nem mudam a detecção.
// Amarelo = atenção; verde = nada a observar; informações em cinza (não são alerta).
export function AvisosSimulacao({ avisos, informacoes, contexto = "perfil" }: AvisosSimulacaoProps) {
    return (
        <Box sx={{ display: "flex", flexDirection: "column", gap: 1 }}>
            {avisos.length === 0 && (
                <Alert variant="outlined" severity="success">
                    Nenhum ponto de atenção sobre o período escolhido.
                </Alert>
            )}

            {avisos.map((aviso, indice) => (
                <Alert
                    key={`${aviso.codigo}-${indice}`}
                    variant="outlined"
                    severity="warning"
                    sx={{ color: "text.primary" }}
                >
                    <AlertTitle sx={{ color: "warning.main" }}>
                        {tituloAviso(aviso, contexto)}
                        {aviso.tag ? ` · ${aviso.tag}` : ""}
                        <DicaDoTitulo aviso={aviso} contexto={contexto} />
                    </AlertTitle>
                    {textoAviso(aviso, contexto)}
                </Alert>
            ))}

            {informacoes.map((informacao, indice) => (
                <Alert
                    key={`${informacao.codigo}-${indice}`}
                    variant="outlined"
                    severity="info"
                    icon={<InfoOutlinedIcon fontSize="inherit" />}
                    sx={{
                        color: "text.primary",
                        borderColor: COR.borda,
                        "& .MuiAlert-icon": { color: "text.secondary" },
                    }}
                >
                    <AlertTitle sx={{ color: "text.primary" }}>
                        {tituloAviso(informacao, contexto)}
                        <DicaDoTitulo aviso={informacao} contexto={contexto} />
                    </AlertTitle>
                    {textoAviso(informacao, contexto)}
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
                    {todos.map((item, indice) => (
                        <TableRow key={`${item.tipo}-${item.codigo}-${indice}`}>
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
    // Opcionais (Relações entre tags): título e o que fazer. Padrão: textos do treino (período).
    titulo?: string;
    dica?: string;
}

// Bloqueios (400 da API): não há prévia para este período.
export function BloqueiosSimulacao({
    bloqueios,
    detalheBridge,
    titulo = "Não foi possível fazer a prévia com este período",
    dica = "Escolha outro período e tente de novo.",
}: BloqueiosSimulacaoProps) {
    const [mostrarDetalhe, setMostrarDetalhe] = useState(false);

    return (
        <Alert variant="outlined" severity="error" sx={{ color: "text.primary" }}>
            <AlertTitle sx={{ color: "error.main" }}>{titulo}</AlertTitle>

            {bloqueios.map((bloqueio, indice) => (
                <Typography key={`${indice}-${bloqueio}`} variant="body2">
                    {bloqueio}
                </Typography>
            ))}

            <Typography variant="body2" sx={{ mt: 1 }}>
                {dica}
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
