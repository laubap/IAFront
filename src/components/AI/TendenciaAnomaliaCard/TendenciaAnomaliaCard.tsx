import { useEffect, useState } from "react";
import { Box, Typography } from "@mui/material";
import TrendingUpIcon from "@mui/icons-material/TrendingUp";

import {
    CartesianGrid,
    Line,
    LineChart,
    ReferenceLine,
    ResponsiveContainer,
    Tooltip,
    XAxis,
    YAxis,
} from "recharts";

import { lerHistoricoTag } from "../../../services/anomalias";
import type { PontoHistorico } from "../../../services/anomalias";
import { formatarValor } from "../../../utils/numero";

import { superficie, texto, corSerie, severidade } from "../../../theme/theme";
// GET /api/tags/historico/{clienteId}/{tagName} (services/anomalias; modo falso VITE_ANOMALIAS_FAKE).
type HistoricoItem = PontoHistorico;

interface Props {
    // Cliente da própria anomalia (a lista pode trazer outros clientes; a API procura o perfil por cliente + tag).
    clienteId: string;
    tagName: string;
    // Unidade da tag (catálogo do Bridge).
    unidade?: string;
    // Janela mínima, em horas.
    horas?: number;
    dataAnomalia?: string;
}

// A IAApi conta a janela do histórico a partir de AGORA (?horas=). Com a janela fixa, uma anomalia mais
// antiga que ela caía fora do histórico e o "ponto mais próximo" virava o primeiro da janela (ex.: leitura
// das 06:11 vista às 14:11 com 6 h → 08:11). Agora a janela vai até a anomalia, com 1 h antes dela.
// A IAApi não devolve mais que o histórico que busca no Bridge (Bridge:HorasHistorico): mais antiga que
// isso, a anomalia fica fora do gráfico e o cartão diz isso, sem marcar ponto errado.
const HORAS_ANTES_DA_ANOMALIA = 1;

function horasParaAlcancar(dataAnomalia: string | undefined, horasMinimas: number): number {
    const instante = dataAnomalia ? new Date(dataAnomalia).getTime() : NaN;
    if (Number.isNaN(instante)) return horasMinimas;

    const horasAtras = (Date.now() - instante) / 3_600_000;
    return Math.max(horasMinimas, Math.ceil(horasAtras + HORAS_ANTES_DA_ANOMALIA));
}

// Distância máxima entre a anomalia e o ponto marcado: o dobro do intervalo típico entre leituras
// (mediana), e pelo menos 1 min.
function tolerancia(historico: HistoricoItem[]): number {
    const intervalos = historico
        .slice(1)
        .map((item, i) => new Date(item.dataHora).getTime() - new Date(historico[i].dataHora).getTime())
        .filter((ms) => ms > 0)
        .sort((a, b) => a - b);
    const mediana = intervalos.length > 0 ? intervalos[Math.floor(intervalos.length / 2)] : 0;
    return Math.max(60_000, 2 * mediana);
}

function TendenciaAnomaliaCard({ clienteId, tagName, unidade, horas = 6, dataAnomalia }: Props) {
    const [historico, setHistorico] = useState<HistoricoItem[]>([]);
    const [carregando, setCarregando] = useState(false);
    const [erro, setErro] = useState("");

    useEffect(() => {
        if (!tagName) return;

        setCarregando(true);
        setErro("");

        lerHistoricoTag(clienteId, tagName, horasParaAlcancar(dataAnomalia, horas))
            .then(setHistorico)
            .catch((error) => {
                console.error("Erro ao buscar histórico da tag:", error);
                setErro("Não foi possível carregar a tendência da tag.");
            })
            .finally(() => setCarregando(false));
    }, [clienteId, tagName, horas, dataAnomalia]);

    const pontoAnomalia = encontrarPontoDaAnomalia();

    // Janela de mais de um dia: o eixo mostra o dia também.
    const variosDias =
        historico.length > 0 &&
        new Date(historico[0].dataHora).toDateString() !==
            new Date(historico[historico.length - 1].dataHora).toDateString();

    const dadosGrafico = historico.map((item) => ({
        dataHora: item.dataHora,
        valor: item.valor,
        ehAnomalia: pontoAnomalia?.dataHora === item.dataHora,
    }));

    function formatarEixo(dataHora: string) {
        const data = new Date(dataHora);
        const hora = data.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
        return variosDias ? `${data.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" })} ${hora}` : hora;
    }

    // O ponto do histórico mais próximo da anomalia, só se estiver perto dela (senão, null).
    function encontrarPontoDaAnomalia() {
        if (!dataAnomalia || historico.length === 0) return null;

        const dataAlvo = new Date(dataAnomalia).getTime();
        if (Number.isNaN(dataAlvo)) return null;

        const maisProximo = historico.reduce((maisProximo, atual) => {
            const diffAtual = Math.abs(new Date(atual.dataHora).getTime() - dataAlvo);
            const diffMaisProximo = Math.abs(new Date(maisProximo.dataHora).getTime() - dataAlvo);

            return diffAtual < diffMaisProximo ? atual : maisProximo;
        });

        const distancia = Math.abs(new Date(maisProximo.dataHora).getTime() - dataAlvo);
        return distancia <= tolerancia(historico) ? maisProximo : null;
    }

    function renderDot(props: any) {
        const { cx, cy, payload } = props;

        if (!payload.ehAnomalia) return null;

        return (
            <circle
                cx={cx}
                cy={cy}
                r={7}
                fill={severidade.alta.cor}
                stroke="#FEE2E2"
                strokeWidth={3}
            />
        );
    }

    return (
        <Box
            sx={{
                mt: 3,
                p: 3,
                borderRadius: 3,
                backgroundColor: superficie.card,
                border: `1px solid ${superficie.borda}`,
            }}
        >
            <Box sx={{ display: "flex", alignItems: "center", gap: 1, mb: 2 }}>
                <TrendingUpIcon color="primary" />

                <Typography variant="h6" sx={{ fontWeight: 800 }}>
                    Tendência da Tag
                </Typography>
            </Box>

            <Typography color="text.secondary" sx={{ mb: 2 }}>
                Histórico próximo ao momento em que a anomalia foi detectada.
            </Typography>

            {carregando && (
                <Typography color="text.secondary">
                    Carregando tendência da tag...
                </Typography>
            )}

            {erro && <Typography color="error">{erro}</Typography>}

            {!carregando && !erro && historico.length > 0 && (
                <>
                    <ResponsiveContainer width="100%" height={260}>
                        <LineChart data={dadosGrafico}>
                            <CartesianGrid strokeDasharray="3 3" stroke={superficie.borda} />

                            <XAxis dataKey="dataHora" tickFormatter={formatarEixo} stroke={texto.secundario} />

                            <YAxis stroke={texto.secundario} />

                            <Tooltip
                                labelFormatter={(rotulo) => new Date(String(rotulo)).toLocaleString("pt-BR")}
                                formatter={(valor, nome) => [formatarValor(Number(valor)) + (unidade ? ` ${unidade}` : ""), nome]}
                                contentStyle={{
                                    backgroundColor: superficie.pagina,
                                    border: `1px solid ${superficie.borda}`,
                                    color: texto.principal,
                                }}
                            />

                            {pontoAnomalia && (
                                <ReferenceLine
                                    x={pontoAnomalia.dataHora}
                                    stroke={severidade.alta.cor}
                                    strokeDasharray="4 4"
                                    label={{
                                        value: "Anomalia",
                                        fill: severidade.alta.cor,
                                        fontSize: 12,
                                    }}
                                />
                            )}

                            <Line
                                type="monotone"
                                dataKey="valor"
                                stroke={corSerie.medido}
                                strokeWidth={3}
                                dot={renderDot}
                                activeDot={{ r: 6 }}
                            />
                        </LineChart>
                    </ResponsiveContainer>

                    {dataAnomalia && (
                        <Box
                            sx={{
                                mt: 2,
                                p: 2,
                                borderRadius: 2,
                                backgroundColor: superficie.pagina,
                                border: `1px solid ${superficie.borda}`,
                            }}
                        >
                            <Typography sx={{ fontWeight: 800, color: severidade.alta.cor }}>
                                Momento da anomalia
                            </Typography>

                            {pontoAnomalia ? (
                                <Typography color="text.secondary">
                                    {new Date(pontoAnomalia.dataHora).toLocaleString("pt-BR")} — valor{" "}
                                    {formatarValor(pontoAnomalia.valor)}
                                    {unidade ? ` ${unidade}` : ""}
                                </Typography>
                            ) : (
                                <Typography color="text.secondary">
                                    {new Date(dataAnomalia).toLocaleString("pt-BR")}: fora do histórico disponível
                                    (de {new Date(historico[0].dataHora).toLocaleString("pt-BR")} a{" "}
                                    {new Date(historico[historico.length - 1].dataHora).toLocaleString("pt-BR")}).
                                </Typography>
                            )}
                        </Box>
                    )}
                </>
            )}
        </Box>
    );
}

export default TendenciaAnomaliaCard;
