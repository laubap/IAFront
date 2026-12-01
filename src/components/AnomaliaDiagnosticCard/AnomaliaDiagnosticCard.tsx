import { useState } from "react";
import { Box } from "@mui/material";

import AnaliseInteligenteCard from "../AI/AnaliseInteligenteCard";
import ConhecimentoIaCard from "../AI/ConhecimentoIaCard";
import IndicadoresIaCard from "../AI/IndicadoresIaCard";
import TendenciaAnomaliaCard from "../AI/TendenciaAnomaliaCard";
import FeedbackHistoricoCard from "../AI/FeedbackHistoricoCard";
import DetalheTecnico from "../DetalheTecnico/DetalheTecnico";
import { useCliente } from "../../contexts/ClienteContext";

interface FeedbackSemelhante {
    totalOcorrencias: number;
    motivoMaisComum: string;
    percentual: number;
    mensagem: string;
}

export interface AnomaliaDiagnostic {
    id: number;
    clienteId: string;
    tagName: string;
    tipoTag: string;
    valor: number;
    score: number;
    mensagem: string;
    riscoProcesso: number;
    classificacaoRisco: string | null;
    tendenciaRisco: string | null;
    tendenciaValor: string | null;
    feedbackSemelhante: FeedbackSemelhante | null;
    dataDeteccao: string;
}

// Episódio da lista (leituras seguidas da mesma tag); sem ele, o diagnóstico é de uma leitura só.
export interface EpisodioDiagnostic {
    inicio: string;
    fim: string;
    leituras: number;
    // Leitura mais recente confirmada como anomalia (detalhe técnico); null = nenhuma.
    idAnomala: number | null;
}

interface Props {
    anomalia: AnomaliaDiagnostic;
    episodio?: EpisodioDiagnostic;
    onRegistrarCausa: (anomalia: AnomaliaDiagnostic) => void;
}

function AnomaliaDiagnosticCard({ anomalia, episodio, onRegistrarCausa }: Props) {
    const { dadosDaTag } = useCliente();
    const unidade = dadosDaTag(anomalia.tagName)?.unidade;
    const idDetalhe = episodio ? episodio.idAnomala : anomalia.id;
    // O Detalhe técnico desenhou o gráfico dele; null = ainda lendo. Sem ele, vale a "Tendência da Tag".
    const [temGrafico, setTemGrafico] = useState<boolean | null>(null);
    const mostrarTendencia = idDetalhe === null || temGrafico === false;

    return (
        <Box
            sx={{
                p: 3,
                backgroundColor: "#111827",
                borderLeft: "4px solid #EF4444",
            }}
        >
            <AnaliseInteligenteCard
                mensagem={anomalia.mensagem}
                clienteId={anomalia.clienteId}
                tagName={anomalia.tagName}
                classificacao={anomalia.classificacaoRisco}
                tipoTag={anomalia.tipoTag}
                data={anomalia.dataDeteccao}
                episodio={episodio}
            />

            <IndicadoresIaCard
                valor={anomalia.valor}
                unidade={unidade}
                score={anomalia.score}
                risco={anomalia.riscoProcesso}
                tendencia={anomalia.tendenciaValor}
            />

            <DetalheTecnico
                id={idDetalhe}
                clienteId={anomalia.clienteId}
                tagName={anomalia.tagName}
                escopo={episodio ? "episodio" : "leitura"}
                inicio={episodio?.inicio ?? anomalia.dataDeteccao}
                fim={episodio?.fim ?? anomalia.dataDeteccao}
                aoSaberDoGrafico={setTemGrafico}
            />

            {mostrarTendencia && (
                <TendenciaAnomaliaCard
                    clienteId={anomalia.clienteId}
                    tagName={anomalia.tagName}
                    unidade={unidade}
                    horas={6}
                    dataAnomalia={anomalia.dataDeteccao}
                />
            )}

            <ConhecimentoIaCard feedback={anomalia.feedbackSemelhante} />

            <FeedbackHistoricoCard
                anomaliaId={anomalia.id}
                onRegistrarNovo={() => onRegistrarCausa(anomalia)}
            />
        </Box>
    );
}

export default AnomaliaDiagnosticCard;