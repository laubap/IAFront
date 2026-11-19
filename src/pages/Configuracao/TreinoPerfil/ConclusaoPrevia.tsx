import { Box, Typography } from "@mui/material";

import type { SimulacaoPerfil } from "../../../services/treinoPerfil";
import { faixaEmTexto, faixaNormal } from "./faixaNormal";

interface ConclusaoPreviaProps {
    simulacao: SimulacaoPerfil;
    unidade?: string;
    cortarEmZero: boolean;
}

// Uma frase em português simples com o resultado da prévia. "Passaria": nada foi aplicado ainda.
function ConclusaoPrevia({ simulacao, unidade, cortarEmZero }: ConclusaoPreviaProps) {
    if (!simulacao.candidato) return null;

    const nova = faixaEmTexto(faixaNormal(simulacao.candidato, cortarEmZero), unidade);
    const atual = simulacao.perfilAtual
        ? faixaEmTexto(faixaNormal(simulacao.perfilAtual, cortarEmZero), unidade)
        : null;
    const comRegime = simulacao.informacoes.some((informacao) => informacao.codigo === "regime_ativo");

    return (
        <Box
            sx={{
                borderLeft: "6px solid #22C55E",
                backgroundColor: "#1F2937",
                borderRadius: 3,
                px: 3,
                py: 2,
            }}
        >
            <Typography variant="h6" sx={{ fontWeight: 500 }}>
                Com este período, a IA passaria a considerar normal{" "}
                <b>entre {nova}</b>
                {atual ? ` (hoje: entre ${atual})` : " (hoje a tag não tem perfil)"}.
            </Typography>

            <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
                Valores aproximados
                {comRegime ? "; como a tag usa regime operacional, esta faixa vale só quando o regime não se aplica" : ""}.
                {simulacao.avisos.length > 0
                    ? ` ${simulacao.avisos.length === 1 ? "Há 1 ponto de atenção" : `Há ${simulacao.avisos.length} pontos de atenção`} abaixo.`
                    : " Nenhum ponto de atenção."}
            </Typography>
        </Box>
    );
}

export default ConclusaoPrevia;
