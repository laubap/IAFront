import { Chip, Tooltip } from "@mui/material";
import CircleIcon from "@mui/icons-material/Circle";

import type { SituacaoAoVivo } from "./statusAoVivo";

const COR_DO_CHIP = { verde: "success", cinza: "default", amarelo: "warning" } as const;

// Selo "Rodando ao vivo" / "Ainda não avaliada" / "Não está rodando", com os contadores na dica.
function SeloAoVivo({ situacao }: { situacao: SituacaoAoVivo }) {
    return (
        <Tooltip title={situacao.dica} arrow>
            <Chip
                size="small"
                color={COR_DO_CHIP[situacao.cor]}
                icon={<CircleIcon sx={{ fontSize: 9, "&&": { color: "inherit" } }} />}
                label={situacao.texto}
                sx={{
                    height: "auto",
                    maxWidth: "100%",
                    color: situacao.cor === "cinza" ? "text.secondary" : undefined,
                    "& .MuiChip-label": { whiteSpace: "normal", py: 0.25 },
                }}
            />
        </Tooltip>
    );
}

export default SeloAoVivo;
