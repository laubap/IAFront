import { Alert, Box, Button } from "@mui/material";

import type { SimulacaoRelacao } from "../../../services/relacoesTags";
import { BloqueiosSimulacao } from "../TreinoPerfil/AvisosSimulacao";
import type { Periodo } from "../TreinoPerfil/formatar";
import SeletorPeriodo from "../TreinoPerfil/SeletorPeriodo";

const DICA_BLOQUEIO = "Ajuste o que a mensagem pede (tags, nome, condição, resposta no tempo ou período) e gere de novo.";

interface PassoPeriodoRelacaoProps {
    periodo: Periodo;
    periodoValidado: Periodo | null;
    simulando: boolean;
    simulacao: SimulacaoRelacao | null;
    erroSimulacao: string | null;
    // Há prévia sem bloqueios para este período.
    temPrevia: boolean;
    aoMudarPeriodo: (periodo: Periodo) => void;
    aoGerarPrevia: () => void;
    aoVerPrevia: () => void;
}

// ③ Período: "Gerar prévia" chama a API; com bloqueio, o motivo aparece aqui.
function PassoPeriodoRelacao({
    periodo,
    periodoValidado,
    simulando,
    simulacao,
    erroSimulacao,
    temPrevia,
    aoMudarPeriodo,
    aoGerarPrevia,
    aoVerPrevia,
}: PassoPeriodoRelacaoProps) {
    return (
        <Box sx={{ display: "flex", flexDirection: "column", gap: 2 }}>
            <SeletorPeriodo
                periodo={periodo}
                periodoValidado={periodoValidado}
                simulando={simulando}
                textoBotao="Gerar prévia"
                aoMudar={aoMudarPeriodo}
                aoSimular={aoGerarPrevia}
            />

            {erroSimulacao && (
                <Alert variant="outlined" severity="error" sx={{ color: "text.primary" }}>
                    Não foi possível gerar a prévia: {erroSimulacao}
                </Alert>
            )}

            {simulacao && simulacao.bloqueios.length > 0 && (
                <BloqueiosSimulacao
                    bloqueios={simulacao.bloqueios.map((bloqueio) => bloqueio.mensagem)}
                    detalheBridge={simulacao.detalheBridge}
                    titulo="Não foi possível fazer a prévia"
                    dica={DICA_BLOQUEIO}
                />
            )}

            {temPrevia && (
                <Box>
                    <Button color="inherit" onClick={aoVerPrevia}>
                        Ver a prévia gerada
                    </Button>
                </Box>
            )}
        </Box>
    );
}

export default PassoPeriodoRelacao;
