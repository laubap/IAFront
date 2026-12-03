import { Alert, Box, Button, Typography } from "@mui/material";

import type { TagEstadoCadastrada } from "../../../services/relacoesTags";
import Ajuda from "../TreinoPerfil/Ajuda";
import type { Periodo } from "../TreinoPerfil/formatar";
import type { CamposDinamica, LeituraDinamica } from "./respostaDinamica";
import { textoDoNumero } from "./respostaDinamica";
import RespostaNoTempo from "./RespostaNoTempo";
import SugerirTau from "./SugerirTau";
import SeletorCondicao from "./SeletorCondicao";
import SeletorEntradas from "./SeletorEntradas";
import { AJUDA } from "./textosAjuda";
import type { ItemCondicao } from "./validarRelacao";

interface PassoEntradasCondicaoProps {
    clienteId: string;
    prevista: string;
    entradas: string[];
    // Tags oferecidas (a prevista é tirada aqui).
    opcoesTags: string[];
    condicao: ItemCondicao[];
    tagsEstado: TagEstadoCadastrada[] | null;
    erroTagsEstado: string | null;
    periodoEstados: Periodo;
    origemPeriodo: string;
    // Período da prévia (passo ③), usado pelo "Sugerir τ".
    periodo: Periodo;
    dinamica: CamposDinamica;
    leituraDinamica: LeituraDinamica;
    problemas: string[];
    ocupado: boolean;
    aoMudarEntradas: (entradas: string[]) => void;
    aoMudarCondicao: (condicao: ItemCondicao[]) => void;
    aoMudarDinamica: (campos: CamposDinamica) => void;
    aoLerDinamicaDeNovo: () => void;
    aoContinuar: () => void;
}

// ② Entradas, condição e resposta no tempo. Os problemas aparecem aqui e travam o "Continuar".
function PassoEntradasCondicao({
    clienteId,
    prevista,
    entradas,
    opcoesTags,
    condicao,
    tagsEstado,
    erroTagsEstado,
    periodoEstados,
    origemPeriodo,
    periodo,
    dinamica,
    leituraDinamica,
    problemas,
    ocupado,
    aoMudarEntradas,
    aoMudarCondicao,
    aoMudarDinamica,
    aoLerDinamicaDeNovo,
    aoContinuar,
}: PassoEntradasCondicaoProps) {
    return (
        <Box sx={{ display: "flex", flexDirection: "column", gap: 2.5 }}>
            <SeletorEntradas
                entradas={entradas}
                opcoes={opcoesTags.filter((tag) => tag.toUpperCase() !== prevista.trim().toUpperCase())}
                prevista={prevista}
                desabilitado={ocupado}
                aoMudar={aoMudarEntradas}
            />

            <Box>
                <Box sx={{ display: "flex", alignItems: "center", gap: 0.5, mb: 1 }}>
                    <Typography sx={{ fontWeight: 600 }}>Condição de estado (opcional)</Typography>
                    <Ajuda texto={AJUDA.condicao} />
                </Box>
                <SeletorCondicao
                    clienteId={clienteId}
                    tagsEstado={tagsEstado}
                    erroTagsEstado={erroTagsEstado}
                    condicao={condicao}
                    periodoSugerido={periodoEstados}
                    origemPeriodo={origemPeriodo}
                    desabilitado={ocupado}
                    aoMudar={aoMudarCondicao}
                />
            </Box>

            <Box>
                <Box sx={{ display: "flex", alignItems: "center", gap: 0.5, mb: 1 }}>
                    <Typography sx={{ fontWeight: 600 }}>Resposta no tempo (opcional)</Typography>
                    <Ajuda texto={AJUDA.respostaNoTempo} />
                </Box>
                <RespostaNoTempo
                    campos={dinamica}
                    leitura={leituraDinamica}
                    desabilitado={ocupado}
                    aoMudar={aoMudarDinamica}
                    aoLerDeNovo={aoLerDinamicaDeNovo}
                />
                {leituraDinamica.estado === "pronta" && (
                    <SugerirTau
                        clienteId={clienteId}
                        prevista={prevista}
                        entradas={entradas}
                        condicao={condicao}
                        periodo={periodo}
                        desabilitado={ocupado}
                        aoUsar={(tau) => aoMudarDinamica({ ...dinamica, tau: textoDoNumero(tau) })}
                    />
                )}
            </Box>

            {problemas.length > 0 && (
                <Alert variant="outlined" severity="warning" sx={{ color: "text.primary" }}>
                    {problemas.map((problema) => (
                        <Typography key={problema} variant="body2">
                            {problema}
                        </Typography>
                    ))}
                </Alert>
            )}

            <Box>
                <Button
                    variant="contained"
                    disabled={problemas.length > 0 || leituraDinamica.estado !== "pronta"}
                    onClick={aoContinuar}
                >
                    Continuar
                </Button>
            </Box>
        </Box>
    );
}

export default PassoEntradasCondicao;
