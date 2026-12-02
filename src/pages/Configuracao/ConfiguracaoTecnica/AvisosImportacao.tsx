import { useState } from "react";
import { Box, Button, Tooltip, Typography } from "@mui/material";

import type { AvisoImportacao } from "../../../services/importacaoTecnica";
import type { AvisoAgrupado } from "./textosImportacao";
import { agruparAvisos, nomeDaSecao } from "./textosImportacao";

const semQuebra = { overflowWrap: "anywhere" } as const;

// Até 3 nomes vão inteiros; mais que isso, "(TAG22 … TAG45)" com a lista na dica e em "ver tags".
const NOMES_INTEIROS = 3;

function LinhaAviso({ aviso, mostrarSecao }: { aviso: AvisoAgrupado; mostrarSecao: boolean }) {
    const [aberta, setAberta] = useState(false);
    const { nomes } = aviso;
    const todos = nomes.join(", ");
    const curta = nomes.length <= NOMES_INTEIROS;

    return (
        <Typography component="li" sx={{ mb: 0.5, ...semQuebra }}>
            {mostrarSecao && aviso.secao && <b>{nomeDaSecao(aviso.secao)}: </b>}
            {aviso.antes}
            {nomes.length > 0 &&
                (curta ? (
                    ` (${todos})`
                ) : (
                    <>
                        {" ("}
                        <Tooltip title={todos} arrow>
                            <Box component="span" sx={{ textDecoration: "underline dotted", cursor: "help" }}>
                                {nomes[0]} … {nomes[nomes.length - 1]}
                            </Box>
                        </Tooltip>
                        {")"}
                    </>
                ))}
            {aviso.depois}
            {nomes.length > 0 && !curta && (
                <>
                    {" "}
                    <Button
                        size="small"
                        color="inherit"
                        onClick={() => setAberta((valor) => !valor)}
                        sx={{ py: 0, px: 0.5, minWidth: 0, verticalAlign: "baseline", textDecoration: "underline" }}
                    >
                        {aberta ? "ocultar" : aviso.tipoNomes === "secoes" ? "ver seções" : "ver tags"}
                    </Button>
                    {aberta && (
                        <Box component="span" sx={{ display: "block", color: "text.secondary", fontSize: 14 }}>
                            {todos}
                        </Box>
                    )}
                </>
            )}
        </Typography>
    );
}

interface AvisosImportacaoProps {
    avisos: AvisoImportacao[];
    // "Faixa válida: ..." antes da frase (padrão: sim).
    mostrarSecao?: boolean;
}

// Avisos da prévia e do resultado: os repetidos viram uma linha só (textosImportacao.agruparAvisos).
function AvisosImportacao({ avisos, mostrarSecao = true }: AvisosImportacaoProps) {
    return (
        <Box component="ul" sx={{ m: 0, pl: 2.5 }}>
            {agruparAvisos(avisos).map((aviso) => (
                <LinhaAviso key={aviso.chave} aviso={aviso} mostrarSecao={mostrarSecao} />
            ))}
        </Box>
    );
}

export default AvisosImportacao;
