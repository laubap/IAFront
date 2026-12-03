import { Box, Button, CircularProgress, TextField, Typography } from "@mui/material";

import type { Periodo } from "./formatar";
import { campoValido, duracaoEmHoras, ultimas24Horas } from "./formatar";

interface SeletorPeriodoProps {
    periodo: Periodo;
    periodoValidado: Periodo | null;
    simulando: boolean;
    aoMudar: (periodo: Periodo) => void;
    aoSimular: () => void;
    // Opcionais (Relações entre tags): texto do botão. Padrão: "Ver prévia".
    textoBotao?: string;
    // Opcionais (treino em lote): texto durante a prévia e botão desabilitado (ex.: nenhuma tag escolhida).
    textoProcessando?: string;
    botaoDesabilitado?: boolean;
    // Opcionais (IA × Alarmes do CLP): legenda embaixo do botão (null = nenhuma) e um atalho a mais.
    legenda?: string | null;
    atalho?: { rotulo: string; periodo: Periodo } | null;
}

// Início e fim em horário local (datetime-local), com atalhos. Recorte [início, fim).
function SeletorPeriodo({
    periodo,
    periodoValidado,
    simulando,
    aoMudar,
    aoSimular,
    textoBotao = "Ver prévia",
    textoProcessando = "Preparando a prévia…",
    botaoDesabilitado = false,
    legenda = "A prévia não muda nada na detecção.",
    atalho = null,
}: SeletorPeriodoProps) {
    const preenchido = campoValido(periodo.inicio) && campoValido(periodo.fim);
    const horas = duracaoEmHoras(periodo);
    const invertido = horas !== null && horas <= 0;

    return (
        <Box>
            <Box sx={{ display: "flex", gap: 1, flexWrap: "wrap", mb: 2 }}>
                <Button size="small" variant="outlined" disabled={simulando} onClick={() => aoMudar(ultimas24Horas())}>
                    Últimas 24 horas
                </Button>

                {periodoValidado && (
                    <Button size="small" variant="outlined" disabled={simulando} onClick={() => aoMudar(periodoValidado)}>
                        Período validado
                    </Button>
                )}

                {atalho && (
                    <Button size="small" variant="outlined" disabled={simulando} onClick={() => aoMudar(atalho.periodo)}>
                        {atalho.rotulo}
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
                <Typography variant="body2" sx={{ mb: 2, color: "text.secondary" }}>
                    Duração: {horas.toLocaleString("pt-BR", { maximumFractionDigits: 1 })} horas
                </Typography>
            )}

            <Button
                variant="contained"
                disabled={simulando || botaoDesabilitado || !preenchido || invertido}
                onClick={aoSimular}
                startIcon={simulando ? <CircularProgress size={16} color="inherit" /> : undefined}
            >
                {simulando ? textoProcessando : textoBotao}
            </Button>

            {legenda && (
                <Typography variant="caption" sx={{ display: "block", mt: 1, color: "text.secondary" }}>
                    {legenda}
                </Typography>
            )}
        </Box>
    );
}

export default SeletorPeriodo;
