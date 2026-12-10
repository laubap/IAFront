import { useEffect, useState } from "react";
import {
    Box,
    Chip,
    Grid,
    Typography,
} from "@mui/material";

import StatusCard from "../../components/StatusCard/StatusCard";
import InfoCard from "../../components/InfoCard/InfoCard";
import HealthChart from "../../components/Charts/HealthChart";
import AnomalyChart from "../../components/Charts/AnomalyChart";
import EquipmentChart from "../../components/Charts/EquipmentChart";
import SectionTitle from "../../components/SectionTitle/SectionTitle";
import DashboardIcon from "@mui/icons-material/Dashboard";
import QuickActions from "../../components/QuickActions/QuickActions";
import PriorityPanel from "../../components/PriorityPanel/PriorityPanel";
import NomeTag from "../../components/NomeTag/NomeTag";
import PontoPilula from "../../components/PontoPilula/PontoPilula";
import { corSerie, severidade, texto } from "../../theme/theme";
import { mostrarRiscoAnomalia } from "../../services/anomalias";
import { api } from "../../services/api";
import { formatarValor } from "../../utils/numero";
import { useCliente } from "../../contexts/ClienteContext";

interface Anomalia {
    id: number;
    clienteId: string;
    tagName: string;
    valor: number;
    score: number;
    ehAnomalia: boolean;
    riscoProcesso: number;
    classificacaoRisco: string | null;
    dataDeteccao: string;
}

interface Processo {
    id: number;
    clienteId: string;
    nome: string;
    area: string | null;
    criticidade: string | null;
}

interface Equipamento {
    id: number;
    clienteId: string;
    nome: string;
    area: string | null;
    tipoEquipamento: string | null;
    criticidade: string | null;
}

interface DashboardGeral {
    saudeGeral: number;
    totalProcessos: number;
    totalEquipamentos: number;
    totalTagsConfiguradas: number;
    totalAnomalias: number;
    processos: Processo[];
    equipamentos: Equipamento[];
    ultimasAnomalias: Anomalia[];
}

// Itens das listas separados por uma linha fina.
const linhaLista = {
    py: 1.5,
    borderBottom: "1px solid",
    borderColor: "divider",
    "&:last-child": { borderBottom: 0, pb: 0 },
};

function Dashboard() {
    const { clienteId } = useCliente();
    const [dados, setDados] = useState<DashboardGeral | null>(null);

    useEffect(() => {
        api.get("/dashboard-geral")
            .then((response) => setDados(response.data))
            .catch((error) => {
                console.error("Erro ao buscar dashboard geral:", error);
            });
    }, []);

    function formatarData(data: string) {
        return new Date(data).toLocaleString("pt-BR");
    }

    return (
        <Box>
            <SectionTitle
                titulo="Dashboard Geral"
                subtitulo="Visão geral da operação industrial monitorada pela IA Marrari."
                icon={<DashboardIcon />}
            />

            <Grid container spacing={3} sx={{ mb: 3 }}>
                <Grid size={{ xs: 12, md: 3 }}>
                    <StatusCard titulo="Saúde Geral" valor={dados ? `${dados.saudeGeral}%` : "-"} cor={severidade.baixa.cor} />
                </Grid>

                <Grid size={{ xs: 12, md: 3 }}>
                    <StatusCard titulo="Processos" valor={dados?.totalProcessos ?? "-"} cor={corSerie.medido} />
                </Grid>

                <Grid size={{ xs: 12, md: 3 }}>
                    <StatusCard titulo="Equipamentos" valor={dados?.totalEquipamentos ?? "-"} cor={texto.apagado} />
                </Grid>

                <Grid size={{ xs: 12, md: 3 }}>
                    <StatusCard titulo="Anomalias" valor={dados?.totalAnomalias ?? "-"} cor={severidade.alta.cor} />
                </Grid>
            </Grid>

            <Grid container spacing={3} sx={{ mb: 3 }}>
                {/* Lista fixa de exemplo com selos de prioridade: escondida com o risco. */}
                {mostrarRiscoAnomalia && (
                    <Grid size={{ xs: 12, md: 8 }}>
                        <PriorityPanel />
                    </Grid>
                )}

                <Grid size={{ xs: 12, md: mostrarRiscoAnomalia ? 4 : 12 }}>
                    <QuickActions emLinha={!mostrarRiscoAnomalia} />
                </Grid>
            </Grid>

            <Grid container spacing={3} sx={{ mb: 3 }}>
                <Grid size={{ xs: 12, md: 4 }}>
                    <InfoCard titulo="Saúde Geral">
                        <HealthChart saude={dados?.saudeGeral ?? 0} />
                    </InfoCard>
                </Grid>

                <Grid size={{ xs: 12, md: 4 }}>
                    <InfoCard titulo="Distribuição de Anomalias">
                        <AnomalyChart
                            totalAnomalias={dados?.totalAnomalias ?? 0}
                            totalTags={dados?.totalTagsConfiguradas ?? 0}
                        />
                    </InfoCard>
                </Grid>

                <Grid size={{ xs: 12, md: 4 }}>
                    <InfoCard titulo="Criticidade dos Equipamentos">
                        <EquipmentChart equipamentos={dados?.equipamentos ?? []} />
                    </InfoCard>
                </Grid>
            </Grid>

            <Grid container spacing={3}>
                <Grid size={{ xs: 12, md: 4 }}>
                    <StatusCard titulo="Tags Configuradas" valor={dados?.totalTagsConfiguradas ?? "-"} cor={texto.apagado} />
                </Grid>

                <Grid size={{ xs: 12, md: 4 }}>
                    <StatusCard titulo="Sistema" valor="Online" cor={severidade.baixa.cor} />
                </Grid>

                <Grid size={{ xs: 12, md: 4 }}>
                    <StatusCard titulo="Cliente" valor={clienteId} cor={texto.apagado} />
                </Grid>

                <Grid size={{ xs: 12, md: 6 }}>
                    <InfoCard titulo="Últimas Anomalias">
                        {!dados || dados.ultimasAnomalias.length === 0 ? (
                            <Typography color="text.secondary">
                                Nenhuma anomalia recente encontrada.
                            </Typography>
                        ) : (
                            dados.ultimasAnomalias.map((anomalia) => (
                                <Box key={anomalia.id} sx={linhaLista}>
                                    <Box sx={{ display: "flex", gap: 1, alignItems: "center" }}>
                                        {mostrarRiscoAnomalia && (
                                            <Chip
                                                icon={<PontoPilula />}
                                                label={anomalia.classificacaoRisco ?? "sem risco"}
                                                color={
                                                    anomalia.classificacaoRisco === "alto" ||
                                                    anomalia.classificacaoRisco === "critico"
                                                        ? "error"
                                                        : "warning"
                                                }
                                                size="small"
                                            />
                                        )}

                                        <Typography component="div" sx={{ fontWeight: 700 }}>
                                            <NomeTag tag={anomalia.tagName} completo duasLinhas />
                                        </Typography>
                                    </Box>

                                    <Typography color="text.secondary" sx={{ fontSize: 14, mt: 0.5 }}>
                                        Valor: {formatarValor(anomalia.valor)}
                                        {mostrarRiscoAnomalia &&
                                            ` | Score: ${anomalia.score.toFixed(2)} | Risco: ${anomalia.riscoProcesso}/100`}
                                    </Typography>

                                    <Typography color="text.secondary" sx={{ fontSize: 13 }}>
                                        {formatarData(anomalia.dataDeteccao)}
                                    </Typography>
                                </Box>
                            ))
                        )}
                    </InfoCard>
                </Grid>

                <Grid size={{ xs: 12, md: 6 }}>
                    <InfoCard titulo="Equipamentos Recentes">
                        {!dados || dados.equipamentos.length === 0 ? (
                            <Typography color="text.secondary">
                                Nenhum equipamento cadastrado.
                            </Typography>
                        ) : (
                            dados.equipamentos.map((equipamento) => (
                                <Box key={equipamento.id} sx={linhaLista}>
                                    <Typography sx={{ fontWeight: 700 }}>
                                        {equipamento.nome}
                                    </Typography>

                                    <Typography color="text.secondary" sx={{ fontSize: 14 }}>
                                        {equipamento.area ?? "-"} • {equipamento.tipoEquipamento ?? "-"}
                                    </Typography>

                                    <Typography color="text.secondary" sx={{ fontSize: 13 }}>
                                        Criticidade: {equipamento.criticidade ?? "não informada"}
                                    </Typography>
                                </Box>
                            ))
                        )}
                    </InfoCard>
                </Grid>

                <Grid size={{ xs: 12 }}>
                    <InfoCard titulo="Processos Recentes">
                        {!dados || dados.processos.length === 0 ? (
                            <Typography color="text.secondary">
                                Nenhum processo cadastrado.
                            </Typography>
                        ) : (
                            dados.processos.map((processo) => (
                                <Box key={processo.id} sx={linhaLista}>
                                    <Typography sx={{ fontWeight: 700 }}>
                                        {processo.nome}
                                    </Typography>

                                    <Typography color="text.secondary" sx={{ fontSize: 14 }}>
                                        {processo.area ?? "-"} • Criticidade: {processo.criticidade ?? "não informada"}
                                    </Typography>
                                </Box>
                            ))
                        )}
                    </InfoCard>
                </Grid>
            </Grid>
        </Box>
    );
}

export default Dashboard;