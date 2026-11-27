import { Fragment, useCallback, useEffect, useState } from "react";
import {
    Box,
    Button,
    Card,
    CardContent,
    Chip,
    Collapse,
    FormControlLabel,
    Switch,
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableRow,
    Typography,
} from "@mui/material";

import WarningAmberRoundedIcon from "@mui/icons-material/WarningAmberRounded";
import VisibilityIcon from "@mui/icons-material/Visibility";
import RefreshIcon from "@mui/icons-material/Refresh";

import SectionTitle from "../../components/SectionTitle/SectionTitle";
import FeedbackAnomaliaDialog from "../../components/FeedbackAnomaliaDialog/FeedbackAnomaliaDialog";
import AnomaliaDiagnosticCard from "../../components/AnomaliaDiagnosticCard/AnomaliaDiagnosticCard";
import NomeTag from "../../components/NomeTag/NomeTag";
import { useCliente } from "../../contexts/ClienteContext";
import { listarAnomalias } from "../../services/anomalias";
import type { AnomaliaRegistrada } from "../../services/anomalias";

// status: a rota GET /api/anomalias não devolve (fica sempre vazio).
type Anomalia = AnomaliaRegistrada & { status?: number };

// Atualização automática da lista (o sino do topo também consulta a cada 30 s).
const ATUALIZAR_A_CADA_MS = 30_000;

function Anomalias() {
    const [anomalias, setAnomalias] = useState<Anomalia[]>([]);
    const [diagnosticoAberto, setDiagnosticoAberto] = useState<number | null>(
        null
    );
    const [dialogFeedback, setDialogFeedback] = useState(false);
    const [anomaliaSelecionada, setAnomaliaSelecionada] =
        useState<Anomalia | null>(null);
    const [mostrarDescartadas, setMostrarDescartadas] = useState(false);
    const { clienteId } = useCliente();
    const [atualizadaEm, setAtualizadaEm] = useState<Date | null>(null);
    const [atualizando, setAtualizando] = useState(false);

    // Só o cliente da tela: a API filtra por ?clienteId= e a tela confere de novo
    // (sem diferença de maiúsculas; PK29 não entra no PK2).
    const carregarAnomalias = useCallback(() => {
        return listarAnomalias(clienteId)
            .then((lista) => {
                setAnomalias(
                    lista.filter((anomalia) => anomalia.clienteId.toUpperCase() === clienteId.toUpperCase())
                );
                setAtualizadaEm(new Date());
            })
            .catch((error) =>
                console.error("Erro ao buscar anomalias:", error)
            );
    }, [clienteId]);

    // Ao abrir e a cada 30 s: uma anomalia nova aparece sem recarregar a página.
    useEffect(() => {
        carregarAnomalias();
        const intervalo = setInterval(carregarAnomalias, ATUALIZAR_A_CADA_MS);
        return () => clearInterval(intervalo);
    }, [carregarAnomalias]);

    function atualizarAgora() {
        setAtualizando(true);
        carregarAnomalias().finally(() => setAtualizando(false));
    }

    const problematicas = anomalias.filter((anomalia) => {
        const risco = anomalia.classificacaoRisco?.toLowerCase();

        const ehProblematica =
            anomalia.ehAnomalia ||
            risco === "alto" ||
            risco === "critico" ||
            risco === "crítico" ||
            anomalia.score >= 3;

        const estaDescartada = anomalia.status === 2;

        return (
            ehProblematica &&
            (mostrarDescartadas || !estaDescartada)
        );
    });

    function formatarData(data: string) {
        return new Date(data).toLocaleString("pt-BR");
    }

    function corRisco(risco: string | null) {
        const valor = risco?.toLowerCase();

        if (
            valor === "critico" ||
            valor === "crítico" ||
            valor === "alto"
        ) {
            return "error";
        }

        if (
            valor === "medio" ||
            valor === "médio" ||
            valor === "moderado"
        ) {
            return "warning";
        }

        return "success";
    }

    function textoStatus(status: number | undefined) {
        if (status === 2) return "Descartada";
        if (status === 1) return "Confirmada";

        return "Pendente";
    }

    function corStatus(status: number | undefined) {
        if (status === 2) return "error";
        if (status === 1) return "success";

        return "warning";
    }

    function alternarDiagnostico(id: number) {
        setDiagnosticoAberto((atual) =>
            atual === id ? null : id
        );
    }

    function abrirFeedback(anomalia: Anomalia) {
        setAnomaliaSelecionada(anomalia);
        setDialogFeedback(true);
    }

    function fecharFeedback() {
        setDialogFeedback(false);
        setAnomaliaSelecionada(null);

        // Atualiza os status depois que o feedback foi registrado.
        carregarAnomalias();
    }

    return (
        <Box>
            <SectionTitle
                titulo="Anomalias"
                subtitulo="Tags problemáticas detectadas automaticamente pela IA Marrari."
                icon={<WarningAmberRoundedIcon />}
            />

            <Box
                sx={{
                    display: "flex",
                    justifyContent: "flex-end",
                    alignItems: "center",
                    flexWrap: "wrap",
                    gap: 2,
                    mb: 2,
                }}
            >
                <Typography color="text.secondary" sx={{ fontSize: 13 }}>
                    {atualizadaEm
                        ? `Atualizada às ${atualizadaEm.toLocaleTimeString("pt-BR")} · atualiza sozinha a cada 30 s`
                        : "Lendo as anomalias…"}
                </Typography>

                <Button
                    size="small"
                    variant="outlined"
                    startIcon={<RefreshIcon />}
                    disabled={atualizando}
                    onClick={atualizarAgora}
                >
                    Atualizar
                </Button>

                <FormControlLabel
                    control={
                        <Switch
                            checked={mostrarDescartadas}
                            onChange={(event) =>
                                setMostrarDescartadas(
                                    event.target.checked
                                )
                            }
                        />
                    }
                    label="Mostrar descartadas"
                />
            </Box>

            <Card
                sx={{
                    backgroundColor: "#1F2937",
                    borderRadius: 3,
                }}
            >
                <CardContent>
                    <Table>
                        <TableHead>
                            <TableRow>
                                <TableCell>Tag</TableCell>
                                <TableCell>Valor</TableCell>
                                <TableCell>Score</TableCell>
                                <TableCell>Risco</TableCell>
                                <TableCell>Tendência</TableCell>
                                <TableCell>Status</TableCell>
                                <TableCell>Data</TableCell>
                                <TableCell align="right">
                                    Ação
                                </TableCell>
                            </TableRow>
                        </TableHead>

                        <TableBody>
                            {problematicas.map((anomalia) => (
                                <Fragment key={anomalia.id}>
                                    <TableRow hover>
                                        <TableCell>
                                            <Typography
                                                sx={{
                                                    fontWeight: 700,
                                                }}
                                            >
                                                <NomeTag tag={anomalia.tagName} />
                                            </Typography>
                                        </TableCell>

                                        <TableCell>
                                            {anomalia.valor}
                                        </TableCell>

                                        <TableCell>
                                            {anomalia.score.toFixed(2)}
                                        </TableCell>

                                        <TableCell>
                                            <Chip
                                                label={
                                                    anomalia.classificacaoRisco ??
                                                    "sem risco"
                                                }
                                                color={corRisco(
                                                    anomalia.classificacaoRisco
                                                )}
                                                size="small"
                                            />
                                        </TableCell>

                                        <TableCell>
                                            {anomalia.tendenciaValor ??
                                                "-"}
                                        </TableCell>

                                        <TableCell>
                                            <Chip
                                                label={textoStatus(
                                                    anomalia.status
                                                )}
                                                color={corStatus(
                                                    anomalia.status
                                                )}
                                                size="small"
                                            />
                                        </TableCell>

                                        <TableCell>
                                            {formatarData(
                                                anomalia.dataDeteccao
                                            )}
                                        </TableCell>

                                        <TableCell align="right">
                                            <Button
                                                size="small"
                                                variant="outlined"
                                                startIcon={
                                                    <VisibilityIcon />
                                                }
                                                onClick={() =>
                                                    alternarDiagnostico(
                                                        anomalia.id
                                                    )
                                                }
                                            >
                                                Ver diagnóstico
                                            </Button>
                                        </TableCell>
                                    </TableRow>

                                    <TableRow>
                                        <TableCell
                                            colSpan={8}
                                            sx={{
                                                py: 0,
                                                borderBottom: 0,
                                            }}
                                        >
                                            <Collapse
                                                in={
                                                    diagnosticoAberto ===
                                                    anomalia.id
                                                }
                                                timeout="auto"
                                                unmountOnExit
                                            >
                                                <AnomaliaDiagnosticCard
                                                    anomalia={
                                                        anomalia
                                                    }
                                                    onRegistrarCausa={() =>
                                                        abrirFeedback(
                                                            anomalia
                                                        )
                                                    }
                                                />
                                            </Collapse>
                                        </TableCell>
                                    </TableRow>
                                </Fragment>
                            ))}
                        </TableBody>
                    </Table>

                    {problematicas.length === 0 && (
                        <Typography
                            color="text.secondary"
                            sx={{ mt: 3 }}
                        >
                            {mostrarDescartadas
                                ? "Nenhuma anomalia encontrada."
                                : "Nenhuma anomalia pendente ou confirmada encontrada no momento."}
                        </Typography>
                    )}
                </CardContent>
            </Card>

            {anomaliaSelecionada && (
                <FeedbackAnomaliaDialog
                    open={dialogFeedback}
                    onClose={fecharFeedback}
                    anomaliaId={anomaliaSelecionada.id}
                    tagName={anomaliaSelecionada.tagName}
                />
            )}
        </Box>
    );
}

export default Anomalias;