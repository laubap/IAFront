import type { ReactNode } from "react";
import { Box, Typography } from "@mui/material";

import NomeTag from "../../components/NomeTag/NomeTag";

interface GrupoTagsProps {
    titulo: string;
    nomes: string[];
    // Depois do nome da tag (ex.: o motivo do erro).
    detalheDe?: (indice: number) => ReactNode;
}

// "Cadastradas: 2" e as tags, uma por linha; nada quando a lista é vazia. Resumos de cadastrar e de remover.
function GrupoTags({ titulo, nomes, detalheDe }: GrupoTagsProps) {
    if (nomes.length === 0) return null;

    return (
        <Box sx={{ mt: 1.5 }}>
            <Typography sx={{ fontWeight: 600 }}>
                {titulo}: {nomes.length.toLocaleString("pt-BR")}
            </Typography>
            <Box component="ul" sx={{ m: 0, pl: 2.5, maxHeight: 200, overflowY: "auto", colorScheme: "dark" }}>
                {nomes.map((nome, indice) => (
                    <li key={nome}>
                        <NomeTag tag={nome} />
                        {detalheDe?.(indice)}
                    </li>
                ))}
            </Box>
        </Box>
    );
}

export default GrupoTags;
