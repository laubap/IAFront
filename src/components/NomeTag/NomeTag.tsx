import { Box, Chip, Tooltip } from "@mui/material";
import type { ChipProps } from "@mui/material";

import { tagCurta } from "../../utils/nomeTag";

// Nome de tag na tela: curto ("TAG28"), com o nome completo ("PK2.TAG28") na dica do mouse.
// Padrão do IAFront (ver utils/nomeTag). Só mostra; não muda o que vai para a API.

function NomeTag({ tag }: { tag: string }) {
    const completo = tag.trim();
    const curta = tagCurta(completo);
    if (curta === completo) return <>{curta}</>;

    return (
        <Tooltip title={completo}>
            <Box component="span">{curta}</Box>
        </Tooltip>
    );
}

// O mesmo, como Chip (entradas das relações). Os demais props vão para o Chip.
export function ChipNomeTag({ tag, ...props }: { tag: string } & Omit<ChipProps, "label">) {
    const completo = tag.trim();

    return (
        <Tooltip title={completo}>
            <Chip {...props} label={tagCurta(completo)} />
        </Tooltip>
    );
}

export default NomeTag;
