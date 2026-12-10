import { Box, Typography } from "@mui/material";

import type { SimulacaoPerfil } from "../../../services/treinoPerfil";
import Ajuda from "./Ajuda";
import { faixaEmTexto, faixaNormal } from "./faixaNormal";
import { AJUDA } from "./textosAjuda";

interface ConclusaoPreviaProps {
    simulacao: SimulacaoPerfil;
    unidade?: string;
    cortarEmZero: boolean;
}

// A frase que resume a prévia, em português simples. "Passaria": nada foi aplicado ainda.
function ConclusaoPrevia({ simulacao, unidade, cortarEmZero }: ConclusaoPreviaProps) {
    if (!simulacao.candidato) return null;

    const nova = faixaEmTexto(faixaNormal(simulacao.candidato, cortarEmZero), unidade);
    const atual = simulacao.perfilAtual
        ? faixaEmTexto(faixaNormal(simulacao.perfilAtual, cortarEmZero), unidade)
        : null;
    const comRegime = simulacao.informacoes.some((informacao) => informacao.codigo === "regime_ativo");
    const quantidade = simulacao.avisos.length;

    return (
        <Box>
            <Typography sx={{ fontSize: 20, lineHeight: 1.45, color: "text.primary" }}>
                Com este período, a IA passaria a considerar normal{" "}
                <Box component="b" sx={{ color: "text.primary" }}>
                    entre {nova}
                </Box>
                {atual ? ` (hoje: entre ${atual})` : " (hoje a tag não tem perfil)"}.
                <Ajuda texto={AJUDA.faixaNormal} />
            </Typography>

            <Typography variant="body2" sx={{ mt: 0.5, color: "text.secondary" }}>
                Valores aproximados
                {comRegime ? "; como a tag usa regime operacional, a faixa vale só quando o regime não se aplica" : ""}.{" "}
                {quantidade === 0
                    ? "Nenhum ponto de atenção."
                    : quantidade === 1
                      ? "Há 1 ponto de atenção abaixo."
                      : `Há ${quantidade} pontos de atenção abaixo.`}
            </Typography>
        </Box>
    );
}

export default ConclusaoPrevia;
