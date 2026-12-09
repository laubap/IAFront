import { Fragment, useCallback, useEffect, useState } from "react";
import { useLocation, useSearchParams } from "react-router-dom";
import {
    Alert,
    Box,
    Button,
    Card,
    CardContent,
    Chip,
    Collapse,
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableRow,
    ToggleButton,
    ToggleButtonGroup,
    Typography,
} from "@mui/material";

import WarningAmberRoundedIcon from "@mui/icons-material/WarningAmberRounded";
import VisibilityIcon from "@mui/icons-material/Visibility";
import RefreshIcon from "@mui/icons-material/Refresh";
import CircleIcon from "@mui/icons-material/Circle";

import SectionTitle from "../../components/SectionTitle/SectionTitle";
import FeedbackAnomaliaDialog from "../../components/FeedbackAnomaliaDialog/FeedbackAnomaliaDialog";
import AnomaliaDiagnosticCard from "../../components/AnomaliaDiagnosticCard/AnomaliaDiagnosticCard";
import NomeTag from "../../components/NomeTag/NomeTag";
import { useCliente } from "../../contexts/ClienteContext";
import { HORAS_ANOMALIAS_PADRAO, listarAnomalias, mostrarRiscoAnomalia } from "../../services/anomalias";
import { ALTURA_TOPO_PX } from "../../services/modoFake";
import type { AnomaliaRegistrada } from "../../services/anomalias";
import { agruparEpisodios, episodioDoAviso, INTERVALO_EPISODIO_MIN, lerAviso } from "../../utils/episodiosAnomalia";
import { separarMensagem } from "../../utils/mensagemIA";
import { tagComDescricao, textoComTagsCurtas } from "../../utils/nomeTag";
import { indigo, severidade } from "../../theme/theme";

// Sem status (Pendente/Confirmada/Descartada) nem "Mostrar descartadas": a rota GET /api/anomalias não
// devolve o Status, então o chip ficava sempre "Pendente" e a chave não fazia nada. Voltam quando a
// IAApi devolver o campo.
type Anomalia = AnomaliaRegistrada;

// Atualização automática da lista (o sino do topo também consulta a cada 30 s).
const ATUALIZAR_A_CADA_MS = 30_000;

// Período pedido à API (?desde=): VITE_ANOMALIAS_HORAS, padrão 24 (o mesmo do sino). O seletor oferece
// 6 h, 24 h e 7 dias (e o valor da variável, se for outro).
const HORAS_PADRAO = HORAS_ANOMALIAS_PADRAO;
const PERIODOS_HORAS = [...new Set([6, 24, 168, HORAS_PADRAO])].sort((a, b) => a - b);

// 6 → "6 h"; 24 → "24 h"; 168 → "7 dias" (dias só a partir de 48 h, inteiros).
function periodoCurto(horas: number) {
    return horas >= 48 && horas % 24 === 0 ? `${horas / 24} dias` : `${horas.toLocaleString("pt-BR")} h`;
}

// "últimas 24 h" / "últimos 7 dias".
function periodoEmTexto(horas: number) {
    const curto = periodoCurto(horas);
    return curto.endsWith("dias") ? `últimos ${curto}` : `últimas ${curto}`;
}

// Aviso do sino fora do período selecionado: o menor período do seletor que inclui a leitura avisada
// (1 min de folga). Dentro do período, ou mais antigo que todos, o período não muda.
function periodoQueInclui(instante: number, atual: number): number {
    const horasAtras = (Date.now() - instante) / 3_600_000 + 1 / 60;
    if (horasAtras <= atual) return atual;
    return PERIODOS_HORAS.find((opcao) => opcao >= horasAtras) ?? atual;
}

const idLinhaEpisodio = (chave: string) => `episodio-${chave}`;

function Anomalias() {
    const [anomalias, setAnomalias] = useState<Anomalia[]>([]);
    // Chave do episódio com o diagnóstico aberto.
    const [diagnosticoAberto, setDiagnosticoAberto] = useState<string | null>(
        null
    );
    const [dialogFeedback, setDialogFeedback] = useState(false);
    const [anomaliaSelecionada, setAnomaliaSelecionada] =
        useState<Anomalia | null>(null);
    const { clienteId, dadosDaTag } = useCliente();
    const [atualizadaEm, setAtualizadaEm] = useState<Date | null>(null);
    const [atualizando, setAtualizando] = useState(false);
    const [horas, setHoras] = useState(HORAS_PADRAO);

    // Aviso do sino na URL (?tag=&leitura=, utils/episodiosAnomalia). Cada clique no sino é uma navegação
    // nova (location.key), mesmo com a mesma URL: o episódio volta a ser procurado.
    const location = useLocation();
    const [parametros, setParametros] = useSearchParams();
    const aviso = lerAviso(parametros);
    // Navegação cujo aviso já ajustou o período / já foi procurado na lista.
    const [avisoComPeriodo, setAvisoComPeriodo] = useState<string | null>(null);
    const [avisoProcurado, setAvisoProcurado] = useState<string | null>(null);
    const [episodioDestacado, setEpisodioDestacado] = useState<string | null>(null);
    const [avisoAusente, setAvisoAusente] = useState(false);
    // Para qual cliente, período e navegação a lista atual foi lida.
    const [listaLidaPara, setListaLidaPara] = useState<string | null>(null);
    const leituraAtual = `${clienteId}|${horas}|${location.key}`;

    // Só o cliente da tela: a API filtra por ?clienteId= e a tela confere de novo
    // (sem diferença de maiúsculas; PK29 não entra no PK2).
    const carregarAnomalias = useCallback(() => {
        return listarAnomalias(clienteId, new Date(Date.now() - horas * 3_600_000))
            .then((lista) => {
                setAnomalias(
                    lista.filter((anomalia) => anomalia.clienteId.toUpperCase() === clienteId.toUpperCase())
                );
                setAtualizadaEm(new Date());
                setListaLidaPara(leituraAtual);
            })
            .catch((error) =>
                console.error("Erro ao buscar anomalias:", error)
            );
    }, [clienteId, horas, leituraAtual]);

    // Aviso novo do sino: troca o período, se a leitura avisada estiver fora dele (antes da leitura da lista).
    if (aviso && avisoComPeriodo !== location.key) {
        setAvisoComPeriodo(location.key);
        setHoras(periodoQueInclui(aviso.instante, horas));
        setEpisodioDestacado(null);
        setAvisoAusente(false);
    }

    // Sem aviso na URL (menu, ou o aviso de ausente fechado): nada destacado.
    if (!aviso && (episodioDestacado !== null || avisoAusente)) {
        setEpisodioDestacado(null);
        setAvisoAusente(false);
    }

    // Ao abrir, a cada 30 s e a cada aviso do sino (leituraAtual inclui a navegação): uma anomalia nova
    // aparece sem recarregar a página.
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

        return (
            anomalia.ehAnomalia ||
            risco === "alto" ||
            risco === "critico" ||
            risco === "crítico" ||
            anomalia.score >= 3
        );
    });

    // Leituras seguidas da mesma tag viram um episódio (utils/episodiosAnomalia).
    const episodios = agruparEpisodios(problematicas);

    // Lista lida já com o período do aviso: abre e destaca o episódio dele, ou avisa que sumiu.
    if (aviso && avisoComPeriodo === location.key && avisoProcurado !== location.key && listaLidaPara === leituraAtual) {
        setAvisoProcurado(location.key);
        const episodio = episodioDoAviso(episodios, aviso);
        if (episodio) {
            setDiagnosticoAberto(episodio.chave);
            setEpisodioDestacado(episodio.chave);
        } else {
            // A lista normal, sem diagnóstico aberto de um aviso anterior.
            setDiagnosticoAberto(null);
            setAvisoAusente(true);
        }
    }

    // Leva o episódio destacado para a vista (a barra do topo é fixa: scrollMarginTop na linha). De novo
    // depois que os diagnósticos terminam de abrir/fechar: um que fecha acima empurraria a linha para cima.
    useEffect(() => {
        if (!episodioDestacado) return;
        const rolar = () =>
            document.getElementById(idLinhaEpisodio(episodioDestacado))?.scrollIntoView({ behavior: "smooth", block: "start" });
        rolar();
        const depoisDaAnimacao = setTimeout(rolar, 700);
        return () => clearTimeout(depoisDaAnimacao);
    }, [episodioDestacado]);

    function fecharAvisoAusente() {
        setParametros({}, { replace: true });
    }

    // Referência de "agora": o horário da última leitura da lista (atualiza a cada 30 s).
    const referencia = atualizadaEm?.getTime() ?? null;

    function formatarHora(data: string) {
        const quando = new Date(data);
        const mesmoDia = atualizadaEm !== null && quando.toDateString() === atualizadaEm.toDateString();
        return mesmoDia
            ? quando.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })
            : quando.toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
    }

    function duracaoEmTexto(inicio: string, fim: string) {
        const minutos = Math.round((new Date(fim).getTime() - new Date(inicio).getTime()) / 60_000);
        return minutos < 1 ? "menos de 1 min" : `${minutos} min`;
    }

    // Ainda acontecendo: a última leitura anômala está dentro do intervalo do episódio.
    function emAndamento(fim: string) {
        return referencia !== null && referencia - new Date(fim).getTime() <= INTERVALO_EPISODIO_MIN * 60_000;
    }

    // Texto da mensagem mais recente, sem as ações (que ficam no diagnóstico), com nomes de tag curtos.
    function resumoMensagem(anomalia: Anomalia) {
        return separarMensagem(textoComTagsCurtas(anomalia.mensagem ?? "", anomalia.clienteId));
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

    // Cor da barra vertical da linha: a mesma classificação do selo de risco.
    function corBarraRisco(risco: string | null) {
        const cor = corRisco(risco);

        if (cor === "error") return severidade.alta.cor;
        if (cor === "warning") return severidade.media.cor;

        return severidade.baixa.cor;
    }

    function alternarDiagnostico(chave: string) {
        setDiagnosticoAberto((atual) =>
            atual === chave ? null : chave
        );
    }

    function abrirFeedback(anomalia: Anomalia) {
        setAnomaliaSelecionada(anomalia);
        setDialogFeedback(true);
    }

    function fecharFeedback() {
        setDialogFeedback(false);
        setAnomaliaSelecionada(null);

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
                    justifyContent: "space-between",
                    alignItems: "center",
                    flexWrap: "wrap",
                    gap: 2,
                    mb: 2,
                }}
            >
                <Typography color="text.secondary" sx={{ fontSize: 13 }}>
                    Período: <b>{periodoEmTexto(horas)}</b>. Leituras anômalas seguidas da mesma tag formam um
                    episódio; mais de{" "}
                    {INTERVALO_EPISODIO_MIN.toLocaleString("pt-BR")} min sem anomalia começa outro.
                </Typography>

                <Box sx={{ display: "flex", alignItems: "center", gap: 2, flexWrap: "wrap" }}>
                    <ToggleButtonGroup
                        size="small"
                        exclusive
                        value={horas}
                        onChange={(_evento, valor: number | null) => {
                            if (valor !== null) setHoras(valor);
                        }}
                        aria-label="Período"
                    >
                        {PERIODOS_HORAS.map((opcao) => (
                            <ToggleButton key={opcao} value={opcao} sx={{ px: 1.5, py: 0.25, textTransform: "none" }}>
                                {periodoCurto(opcao)}
                            </ToggleButton>
                        ))}
                    </ToggleButtonGroup>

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
                </Box>
            </Box>

            {avisoAusente && aviso && (
                <Alert severity="info" variant="outlined" onClose={fecharAvisoAusente} sx={{ mb: 2 }}>
                    Este alerta não está mais na lista.
                    <Typography component="span" color="text.secondary" sx={{ fontSize: 13, ml: 1 }}>
                        ({tagComDescricao(aviso.tag, dadosDaTag(aviso.tag))}, leitura de {formatarHora(aviso.leitura)})
                    </Typography>
                </Alert>
            )}

            <Card>
                <CardContent>
                    <Table>
                        <TableHead>
                            <TableRow>
                                <TableCell>Tag</TableCell>
                                <TableCell>Início</TableCell>
                                <TableCell>Fim</TableCell>
                                <TableCell>Leituras</TableCell>
                                <TableCell>Mensagem (mais recente)</TableCell>
                                {mostrarRiscoAnomalia && <TableCell>Risco</TableCell>}
                                <TableCell align="right">
                                    Ação
                                </TableCell>
                            </TableRow>
                        </TableHead>

                        <TableBody>
                            {episodios.map((episodio) => {
                                const anomalia = episodio.maisRecente;
                                const { texto, acoes } = resumoMensagem(anomalia);
                                const andamento = emAndamento(episodio.fim);
                                const destacado = episodio.chave === episodioDestacado;

                                return (
                                    <Fragment key={episodio.chave}>
                                        <TableRow
                                            hover
                                            id={idLinhaEpisodio(episodio.chave)}
                                            sx={{
                                                scrollMarginTop: `${ALTURA_TOPO_PX + 24}px`,
                                                ...(destacado && {
                                                    backgroundColor: "rgba(91, 95, 214, 0.16)",
                                                    boxShadow: `inset 4px 0 0 ${indigo.claro}`,
                                                }),
                                            }}
                                        >
                                            <TableCell
                                                sx={{
                                                    minWidth: 180,
                                                    maxWidth: 260,
                                                    // Barra vertical na cor do risco (só quando o Risco aparece na tela).
                                                    ...(mostrarRiscoAnomalia && {
                                                        boxShadow: `inset 4px 0 0 ${corBarraRisco(anomalia.classificacaoRisco)}`,
                                                    }),
                                                }}
                                            >
                                                <NomeTag tag={anomalia.tagName} duasLinhas />
                                            </TableCell>

                                            <TableCell sx={{ whiteSpace: "nowrap" }}>
                                                {formatarHora(episodio.inicio)}
                                            </TableCell>

                                            <TableCell sx={{ whiteSpace: "nowrap" }}>
                                                {formatarHora(episodio.fim)}
                                                {andamento && (
                                                    <Box>
                                                        <Chip
                                                            label="em andamento"
                                                            color="error"
                                                            variant="outlined"
                                                            size="small"
                                                            sx={{ mt: 0.5 }}
                                                        />
                                                    </Box>
                                                )}
                                            </TableCell>

                                            <TableCell sx={{ whiteSpace: "nowrap" }}>
                                                {episodio.leituras.length}
                                                <Typography color="text.secondary" sx={{ fontSize: 13 }}>
                                                    {duracaoEmTexto(episodio.inicio, episodio.fim)}
                                                </Typography>
                                            </TableCell>

                                            <TableCell sx={{ minWidth: 280 }}>
                                                <Typography
                                                    color="text.secondary"
                                                    sx={{ fontSize: 14, overflowWrap: "anywhere" }}
                                                >
                                                    {texto}
                                                </Typography>
                                                {acoes.length > 0 && (
                                                    <Typography sx={{ fontSize: 13, color: "warning.main", mt: 0.5 }}>
                                                        {acoes.length === 1
                                                            ? "1 ação recomendada no diagnóstico"
                                                            : `${acoes.length} ações recomendadas no diagnóstico`}
                                                    </Typography>
                                                )}
                                            </TableCell>

                                            {mostrarRiscoAnomalia && (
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
                                                        icon={<CircleIcon sx={{ fontSize: 9, "&&": { color: "inherit" } }} />}
                                                    />
                                                </TableCell>
                                            )}

                                            <TableCell align="right">
                                                <Button
                                                    size="small"
                                                    variant="outlined"
                                                    startIcon={
                                                        <VisibilityIcon />
                                                    }
                                                    onClick={() =>
                                                        alternarDiagnostico(
                                                            episodio.chave
                                                        )
                                                    }
                                                    sx={{ whiteSpace: "nowrap" }}
                                                >
                                                    Ver diagnóstico
                                                </Button>
                                            </TableCell>
                                        </TableRow>

                                        <TableRow>
                                            <TableCell
                                                colSpan={mostrarRiscoAnomalia ? 7 : 6}
                                                sx={{
                                                    py: 0,
                                                    borderBottom: 0,
                                                }}
                                            >
                                                <Collapse
                                                    in={
                                                        diagnosticoAberto ===
                                                        episodio.chave
                                                    }
                                                    timeout="auto"
                                                    unmountOnExit
                                                >
                                                    {/* Um diagnóstico por episódio, da leitura mais recente. */}
                                                    <AnomaliaDiagnosticCard
                                                        anomalia={
                                                            anomalia
                                                        }
                                                        episodio={{
                                                            inicio: episodio.inicio,
                                                            fim: episodio.fim,
                                                            leituras: episodio.leituras.length,
                                                            idAnomala:
                                                                episodio.leituras.find((l) => l.ehAnomalia)?.id ?? null,
                                                        }}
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
                                );
                            })}
                        </TableBody>
                    </Table>

                    {episodios.length === 0 && (
                        <Typography
                            color="text.secondary"
                            sx={{ mt: 3 }}
                        >
                            Nenhuma anomalia nas {periodoEmTexto(horas)}.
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
