import type { ReactNode } from "react";
import { Alert, Box, Button, CircularProgress, MenuItem, TextField, Typography } from "@mui/material";

import type { SentidoDescontinuidade } from "../../../services/relacoesTags";
import Ajuda from "../TreinoPerfil/Ajuda";
import type { CamposDinamica, LeituraDinamica } from "./respostaDinamica";
import {
    problemaDoMultiplicador,
    problemaDoTau,
    ROTULOS_SENTIDO,
    TAU_MAXIMO,
    TAU_MINIMO,
    temSentido,
    temTau,
} from "./respostaDinamica";
import { AJUDA } from "./textosAjuda";

interface RespostaNoTempoProps {
    campos: CamposDinamica;
    leitura: LeituraDinamica;
    desabilitado: boolean;
    aoMudar: (campos: CamposDinamica) => void;
    aoLerDeNovo: () => void;
}

// Campo com o ícone (?) ao lado.
function ComAjuda({ ajuda, children }: { ajuda: string; children: ReactNode }) {
    return (
        <Box sx={{ display: "flex", alignItems: "flex-start", gap: 0.5 }}>
            {children}
            <Box sx={{ pt: 1 }}>
                <Ajuda texto={ajuda} />
            </Box>
        </Box>
    );
}

// Tempo de resposta τ e descontinuidade (opcionais). Sem τ, a relação responde na hora e a
// descontinuidade não se aplica; o que foi escolhido nela volta se o τ for informado de novo.
function RespostaNoTempo({ campos, leitura, desabilitado, aoMudar, aoLerDeNovo }: RespostaNoTempoProps) {
    if (leitura.estado === "lendo") {
        return (
            <Box sx={{ display: "flex", alignItems: "center", gap: 1, color: "text.secondary" }}>
                <CircularProgress size={16} color="inherit" /> Lendo o tempo de resposta da relação…
            </Box>
        );
    }

    if (leitura.estado === "erro") {
        return (
            <Alert
                variant="outlined"
                severity="error"
                sx={{ color: "text.primary" }}
                action={
                    <Button color="inherit" size="small" onClick={aoLerDeNovo}>
                        Tentar de novo
                    </Button>
                }
            >
                Não foi possível ler o tempo de resposta da relação, e sem ele a prévia poderia apagar o que está
                gravado. Motivo: {leitura.mensagem}
            </Alert>
        );
    }

    const comTau = temTau(campos);
    const comSentido = temSentido(campos);

    return (
        <Box>
            <Box sx={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))", gap: 2 }}>
                <ComAjuda ajuda={AJUDA.tau}>
                    <TextField
                        fullWidth
                        size="small"
                        label="Tempo de resposta τ (minutos)"
                        value={campos.tau}
                        disabled={desabilitado}
                        error={problemaDoTau(campos) !== null}
                        helperText={`De ${TAU_MINIMO} a ${TAU_MAXIMO}. Vazio: responde na hora.`}
                        onChange={(evento) => aoMudar({ ...campos, tau: evento.target.value })}
                        slotProps={{ htmlInput: { inputMode: "decimal" } }}
                    />
                </ComAjuda>

                <ComAjuda ajuda={AJUDA.sentido}>
                    <TextField
                        select
                        fullWidth
                        size="small"
                        label="Descontinuidade: sentido"
                        value={comTau ? campos.sentido : ""}
                        disabled={desabilitado || !comTau}
                        helperText={
                            comTau
                                ? "Para que lado o processo não varia tão rápido."
                                : "Preencha antes o tempo de resposta."
                        }
                        onChange={(evento) =>
                            aoMudar({ ...campos, sentido: evento.target.value as SentidoDescontinuidade | "" })
                        }
                        slotProps={{ select: { displayEmpty: true }, inputLabel: { shrink: true } }}
                    >
                        <MenuItem value="">Desligada</MenuItem>
                        {Object.entries(ROTULOS_SENTIDO).map(([valor, rotulo]) => (
                            <MenuItem key={valor} value={valor}>
                                {rotulo}
                            </MenuItem>
                        ))}
                    </TextField>
                </ComAjuda>

                <ComAjuda ajuda={AJUDA.multiplicador}>
                    <TextField
                        fullWidth
                        size="small"
                        label="Descontinuidade: multiplicador"
                        value={comSentido ? campos.multiplicador : ""}
                        disabled={desabilitado || !comSentido}
                        error={problemaDoMultiplicador(campos) !== null}
                        helperText={
                            comSentido ? "Maior que zero. Vazio: padrão da IAApi." : "Escolha antes o sentido."
                        }
                        onChange={(evento) => aoMudar({ ...campos, multiplicador: evento.target.value })}
                        slotProps={{ htmlInput: { inputMode: "decimal" } }}
                    />
                </ComAjuda>
            </Box>

            {comSentido && (
                <Typography variant="body2" sx={{ color: "text.secondary", mt: 1 }}>
                    Atenção: uma falha de verdade que varie rápido nesse sentido também fica escondida por alguns
                    minutos.
                </Typography>
            )}
        </Box>
    );
}

export default RespostaNoTempo;
