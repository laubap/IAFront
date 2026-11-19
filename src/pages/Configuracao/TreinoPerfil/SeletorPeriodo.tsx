import { Box, Button, CircularProgress, TextField, Typography } from "@mui/material";

import type { Periodo } from "./formatar";
import { campoValido, duracaoEmHoras, ultimas24Horas } from "./formatar";

interface SeletorPeriodoProps {
    periodo: Periodo;
    periodoValidado: Periodo | null;
    simulando: boolean;
    aoMudar: (periodo: Periodo) => void;
    aoSimular: () => void;
}

// Início e fim em horário local (datetime-local), com atalhos. Recorte [início, fim).
function SeletorPeriodo({ periodo, periodoValidado, simulando, aoMudar, aoSimular }: SeletorPeriodoProps) {
    const preenchido = campoValido(periodo.inicio) && campoValido(periodo.fim);
    const horas = duracaoEmHoras(periodo);
    const invertido = horas !== null && horas <= 0;

    return (
        <Box>
            <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
                Escolha um período em que a tag funcionou normalmente, de preferência com 24 horas ou mais.
            </Typography>

            <Box sx={{ display: "flex", gap: 1, flexWrap: "wrap", mb: 2 }}>
                <Button size="small" variant="outlined" disabled={simulando} onClick={() => aoMudar(ultimas24Horas())}>
                    Últimas 24 horas
                </Button>

                {periodoValidado && (
                    <Button size="small" variant="outlined" disabled={simulando} onClick={() => aoMudar(periodoValidado)}>
                        Período validado
                    </Button>
                )}
            </Box>

            <Box sx={{ display: "flex", gap: 2, flexWrap: "wrap", mb: 1 }}>
                <TextField
                    label="De"
                    type="datetime-local"
                    size="small"
                    value={periodo.inicio}
                    disabled={simulando}
                    onChange={(evento) => aoMudar({ ...periodo, inicio: evento.target.value })}
                    slotProps={{ inputLabel: { shrink: true } }}
                />

                <TextField
                    label="Até"
                    type="datetime-local"
                    size="small"
                    value={periodo.fim}
                    disabled={simulando}
                    error={invertido}
                    helperText={invertido ? "O fim deve ser depois do início." : undefined}
                    onChange={(evento) => aoMudar({ ...periodo, fim: evento.target.value })}
                    slotProps={{ inputLabel: { shrink: true } }}
                />
            </Box>

            {horas !== null && horas > 0 && (
                <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
                    Duração: {horas.toLocaleString("pt-BR", { maximumFractionDigits: 1 })} horas
                </Typography>
            )}

            <Button
                variant="contained"
                disabled={simulando || !preenchido || invertido}
                onClick={aoSimular}
                startIcon={simulando ? <CircularProgress size={16} color="inherit" /> : undefined}
            >
                {simulando ? "Preparando a prévia…" : "Ver prévia"}
            </Button>

            <Typography variant="caption" color="text.secondary" sx={{ display: "block", mt: 1 }}>
                A prévia não muda nada na detecção.
            </Typography>
        </Box>
    );
}

export default SeletorPeriodo;
