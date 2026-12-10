import type { ReactNode } from "react";
import { Box, Typography } from "@mui/material";

import CheckIcon from "@mui/icons-material/Check";

import Ajuda from "./Ajuda";
import { COR, RAIO } from "./estilo";

export type EstadoPasso = "atual" | "feito" | "futuro";

interface PassoGuiadoProps {
    numero: number;
    titulo: string;
    estado: EstadoPasso;
    ajuda?: string;
    // Passo feito: resumo de uma linha e ações (ex.: "trocar").
    resumo?: ReactNode;
    acoes?: ReactNode;
    // Passo feito: o que aparece logo abaixo do resumo (ex.: resultado de uma ação).
    abaixoDoResumo?: ReactNode;
    // Passo atual: o conteúdo aberto.
    children?: ReactNode;
}

function Marcador({ numero, estado }: { numero: number; estado: EstadoPasso }) {
    const base = {
        width: 28,
        height: 28,
        borderRadius: "50%",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        flexShrink: 0,
        fontSize: 14,
        fontWeight: 700,
    };

    if (estado === "feito") {
        return (
            <Box sx={{ ...base, backgroundColor: "success.main", color: "background.default" }}>
                <CheckIcon sx={{ fontSize: 18 }} />
            </Box>
        );
    }

    if (estado === "atual") {
        return <Box sx={{ ...base, backgroundColor: "primary.main", color: "#FFFFFF" }}>{numero}</Box>;
    }

    return (
        <Box sx={{ ...base, border: `1px solid ${COR.textoApagado}`, color: COR.textoApagado }}>{numero}</Box>
    );
}

// Um passo da coluna guiada: só o atual fica aberto e em destaque; os feitos viram uma linha de
// resumo; os próximos ficam apagados.
function PassoGuiado({ numero, titulo, estado, ajuda, resumo, acoes, abaixoDoResumo, children }: PassoGuiadoProps) {
    const atual = estado === "atual";
    const feito = estado === "feito";
    const futuro = estado === "futuro";

    return (
        <Box
            component="section"
            aria-current={atual ? "step" : undefined}
            sx={{
                border: `1px solid ${atual ? COR.bordaAtual : COR.borda}`,
                backgroundColor: atual ? COR.fundoBlocoAtual : COR.fundoBloco,
                borderRadius: RAIO,
                px: 3,
                py: atual ? 2.5 : 1.5,
            }}
        >
            <Box sx={{ display: "flex", alignItems: "center", gap: 1.5, minHeight: 32, flexWrap: "wrap" }}>
                <Marcador numero={numero} estado={estado} />

                <Typography
                    component="h2"
                    sx={{
                        fontWeight: 600,
                        fontSize: atual ? 18 : 15,
                        color: futuro ? COR.textoApagado : "text.primary",
                        minWidth: feito ? 72 : undefined,
                    }}
                >
                    {titulo}
                </Typography>

                {ajuda && !futuro && <Ajuda texto={ajuda} />}

                {feito && resumo && (
                    <Box sx={{ flex: 1, minWidth: 0, color: "text.secondary", fontSize: 15 }}>{resumo}</Box>
                )}

                {feito && acoes && <Box sx={{ display: "flex", gap: 1, ml: "auto" }}>{acoes}</Box>}
            </Box>

            {feito && abaixoDoResumo && <Box sx={{ mt: 1.5 }}>{abaixoDoResumo}</Box>}

            {atual && children && <Box sx={{ mt: 2.5 }}>{children}</Box>}
        </Box>
    );
}

export default PassoGuiado;
