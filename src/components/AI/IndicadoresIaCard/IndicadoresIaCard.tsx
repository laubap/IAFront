import { Box, Typography } from "@mui/material";

import PsychologyIcon from "@mui/icons-material/Psychology";
import SpeedIcon from "@mui/icons-material/Speed";
import WarningAmberIcon from "@mui/icons-material/WarningAmber";
import TrendingUpIcon from "@mui/icons-material/TrendingUp";

import { leituraComUnidade, temEscala, valorConvertido } from "../../../utils/unidade";
import { mostrarRiscoAnomalia } from "../../../services/anomalias";

import { superficie, texto } from "../../../theme/theme";
interface Props {
    valor: number;
    // Unidade da tag (catálogo do Bridge). Com escala ("% x10"), mostra também o valor convertido.
    unidade?: string;
    score: number;
    risco: number;
    tendencia: string | null;
    // false: esconde o quadro "Tendência" (com o gráfico do detalhe técnico, ele pode contradizê-lo).
    mostrarTendencia?: boolean;
}

function IndicadoresIaCard({ valor, unidade, score, risco, tendencia, mostrarTendencia = true }: Props) {
    const quadros = 1 + (mostrarRiscoAnomalia ? 2 : 0) + (mostrarTendencia ? 1 : 0);

    return (
        <Box
            sx={{
                mt: 3,
                display: "grid",
                gridTemplateColumns: {
                    xs: "1fr",
                    md: `repeat(${quadros}, 1fr)`,
                },
                gap: 2,
            }}
        >
            <InfoBox
                titulo="Valor recebido"
                valor={leituraComUnidade(valor, unidade)}
                detalhe={temEscala(unidade) ? `= ${valorConvertido(valor, unidade)}` : undefined}
                icon={<SpeedIcon />}
            />

            {mostrarRiscoAnomalia && (
                <>
                    <InfoBox
                        titulo="Score IA"
                        valor={score.toFixed(2)}
                        icon={<PsychologyIcon />}
                    />

                    <InfoBox
                        titulo="Risco processo"
                        valor={`${risco}/100`}
                        icon={<WarningAmberIcon />}
                    />
                </>
            )}

            {mostrarTendencia && (
                <InfoBox
                    titulo="Tendência"
                    valor={tendencia ?? "não informada"}
                    icon={<TrendingUpIcon />}
                />
            )}
        </Box>
    );
}

function InfoBox({
    titulo,
    valor,
    detalhe,
    icon,
}: {
    titulo: string;
    valor: string | number;
    detalhe?: string;
    icon: React.ReactNode;
}) {
    return (
        <Box
            sx={{
                backgroundColor: superficie.card,
                border: `1px solid ${superficie.borda}`,
                borderRadius: 2,
                p: 2,
            }}
        >
            <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
                {icon}

                <Typography sx={{ color: texto.secundario, fontSize: 13 }}>
                    {titulo}
                </Typography>
            </Box>

            <Typography sx={{ fontWeight: 800, mt: 1 }}>
                {valor}
                {detalhe && (
                    <Box component="span" sx={{ fontWeight: 400, color: "text.secondary", ml: 1 }}>
                        {detalhe}
                    </Box>
                )}
            </Typography>
        </Box>
    );
}

export default IndicadoresIaCard;