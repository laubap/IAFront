import { Alert, Box, Button, Typography } from "@mui/material";

import type { TagEstadoCadastrada } from "../../../services/relacoesTags";
import Ajuda from "../TreinoPerfil/Ajuda";
import type { Periodo } from "../TreinoPerfil/formatar";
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
    problemas: string[];
    ocupado: boolean;
    aoMudarEntradas: (entradas: string[]) => void;
    aoMudarCondicao: (condicao: ItemCondicao[]) => void;
    aoContinuar: () => void;
}

// ② Entradas e condição. Os problemas aparecem aqui e travam o "Continuar".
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
    problemas,
    ocupado,
    aoMudarEntradas,
    aoMudarCondicao,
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
                <Button variant="contained" disabled={problemas.length > 0} onClick={aoContinuar}>
                    Continuar
                </Button>
            </Box>
        </Box>
    );
}

export default PassoEntradasCondicao;
