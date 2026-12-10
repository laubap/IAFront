import { useMemo } from "react";
import { Box, Typography } from "@mui/material";
import {
    CartesianGrid,
    Line,
    LineChart,
    ReferenceArea,
    ReferenceLine,
    ResponsiveContainer,
    Tooltip,
    XAxis,
    YAxis,
} from "recharts";

import type { SerieDetalhe } from "../../services/detalheTecnico";
import { formatarValor } from "../../utils/numero";

import { superficie, texto, corSerie, severidade } from "../../theme/theme";
const COR = { medido: corSerie.medido, anomalia: severidade.alta.cor, faixa: severidade.baixa.cor, inicio: severidade.media.cor, grade: superficie.borda, eixo: texto.secundario };
const MINUTO = 60_000;
// Acima disso os pontos anômalos viram só a linha vermelha.
const MAXIMO_MARCADORES = 200;
const PASSOS_MIN = [1, 2, 5, 10, 15, 30, 60, 120, 180, 360, 720, 1440];

interface PontoGrafico {
    t: number;
    valor: number | null;
    anomalo: number | null;
    leitura: number | null;
}

interface GraficoDetalheProps {
    serie: SerieDetalhe;
    // Início do episódio (ou da leitura): a marca vertical.
    inicio: string | null;
    nome: string;
    // Tag digital: em degraus, sem inclinar a linha entre um estado e outro.
    degraus: boolean;
}

const instante = (texto: string) => new Date(texto).getTime();

function hora(t: number, comDia: boolean): string {
    return new Date(t).toLocaleString("pt-BR", {
        ...(comDia ? { day: "2-digit", month: "2-digit" } : {}),
        hour: "2-digit",
        minute: "2-digit",
    });
}

// Pontos em ordem, com um buraco onde faltam leituras (mais de 3 vezes o intervalo típico).
function pontosDe(serie: SerieDetalhe): PontoGrafico[] {
    const ordenados = serie.pontos
        .map((ponto) => ({ ...ponto, t: instante(ponto.dataHora) }))
        .filter((ponto) => Number.isFinite(ponto.t))
        .sort((a, b) => a.t - b.t);
    const intervalos = ordenados
        .slice(1)
        .map((ponto, i) => ponto.t - ordenados[i].t)
        .sort((a, b) => a - b);
    const limite = 3 * Math.max(MINUTO, intervalos[Math.floor(intervalos.length / 2)] ?? MINUTO);

    return ordenados.flatMap((ponto, i): PontoGrafico[] => {
        const atual = {
            t: ponto.t,
            valor: ponto.valor,
            anomalo: ponto.anomalia ? ponto.valor : null,
            leitura: ponto.leitura,
        };
        const buraco = i > 0 && ponto.t - ordenados[i - 1].t > limite;
        return buraco ? [{ t: ordenados[i - 1].t + 1, valor: null, anomalo: null, leitura: null }, atual] : [atual];
    });
}

// Marcas do eixo em horas redondas locais, no máximo 8.
function marcas(de: number, ate: number): number[] {
    const passo = (PASSOS_MIN.find((minutos) => (ate - de) / (minutos * MINUTO) <= 8) ?? 1440) * MINUTO;
    const fuso = new Date(de).getTimezoneOffset() * MINUTO;
    const lista: number[] = [];
    for (let t = Math.ceil((de - fuso) / passo) * passo + fuso; t <= ate; t += passo) lista.push(t);
    return lista;
}

// Eixo Y em números redondos (passo 1, 2 ou 5 × potência de 10), com uma folga em volta dos valores.
function marcasY(minimo: number, maximo: number): number[] {
    const folga = (maximo - minimo || Math.abs(maximo) || 1) * 0.08;
    const bruto = (maximo - minimo + 2 * folga) / 5;
    const potencia = 10 ** Math.floor(Math.log10(bruto));
    const passo = ([1, 2, 5].find((fator) => fator * potencia >= bruto) ?? 10) * potencia;
    const primeiro = Math.floor((minimo - folga) / passo);
    const ultimo = Math.ceil((maximo + folga) / passo);
    return Array.from({ length: ultimo - primeiro + 1 }, (_, i) => Number(((primeiro + i) * passo).toPrecision(10)));
}

function Legenda({ cor, rotulo, forma }: { cor: string; rotulo: string; forma: "linha" | "area" | "marca" }) {
    return (
        <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
            <Box
                sx={
                    forma === "linha"
                        ? { width: 22, height: 3, backgroundColor: cor, borderRadius: 1 }
                        : forma === "marca"
                          ? { width: 0, height: 14, borderLeft: `2px dashed ${cor}` }
                          : { width: 22, height: 12, backgroundColor: `${cor}33`, border: `1px solid ${cor}`, borderRadius: 0.5 }
                }
            />
            <Typography variant="body2" sx={{ color: "text.secondary" }}>
                {rotulo}
            </Typography>
        </Box>
    );
}

// Série do episódio com a faixa normal sombreada (um trecho por faixa) e a marca do início.
function GraficoDetalhe({ serie, inicio, nome, degraus }: GraficoDetalheProps) {
    const dados = useMemo(() => pontosDe(serie), [serie]);
    if (dados.length === 0) return null;

    const de = dados[0].t;
    const ate = dados[dados.length - 1].t;
    const comDia = new Date(de).toDateString() !== new Date(ate).toDateString();

    // Só a parte das faixas que está no gráfico.
    const faixas = serie.faixas
        .map((faixa) => ({
            de: Math.max(de, instante(faixa.inicio)),
            ate: Math.min(ate, instante(faixa.fim)),
            minimo: faixa.minimo,
            maximo: faixa.maximo,
        }))
        .filter((faixa) => faixa.ate > faixa.de);

    const valores = [
        ...dados.flatMap((ponto) => (ponto.valor === null ? [] : [ponto.valor])),
        ...faixas.flatMap((faixa) => [faixa.minimo, faixa.maximo]),
    ];
    const eixoY = marcasY(Math.min(...valores), Math.max(...valores));

    const marcaInicio = inicio ? instante(inicio) : NaN;
    const mostrarInicio = marcaInicio >= de && marcaInicio <= ate;
    const anomalos = dados.filter((ponto) => ponto.anomalo !== null).length;
    const unidade = serie.unidade ? ` ${serie.unidade}` : "";

    return (
        <Box>
            <ResponsiveContainer width="100%" height={300}>
                <LineChart data={dados} margin={{ top: 20, right: 16, bottom: 0, left: 8 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke={COR.grade} />
                    <XAxis
                        dataKey="t"
                        type="number"
                        scale="time"
                        domain={[de, ate]}
                        ticks={marcas(de, ate)}
                        tickFormatter={(t: number) => hora(t, comDia)}
                        stroke={COR.eixo}
                    />
                    <YAxis
                        domain={[eixoY[0], eixoY[eixoY.length - 1]]}
                        ticks={eixoY}
                        tickFormatter={(valor: number) => valor.toLocaleString("pt-BR", { maximumSignificantDigits: 4 })}
                        stroke={COR.eixo}
                    />
                    <Tooltip
                        content={({ active, payload }) => {
                            const ponto = payload?.[0]?.payload as PontoGrafico | undefined;
                            if (!active || !ponto || ponto.valor === null) return null;
                            return (
                                <Box sx={{ backgroundColor: superficie.pagina, border: `1px solid ${COR.grade}`, p: 1 }}>
                                    <Typography variant="body2" sx={{ color: "text.secondary" }}>
                                        {new Date(ponto.t).toLocaleString("pt-BR")}
                                    </Typography>
                                    <Typography sx={{ fontWeight: 600 }}>
                                        {formatarValor(ponto.valor)}
                                        {unidade}
                                        {ponto.anomalo !== null && " · leitura anômala"}
                                    </Typography>
                                    {ponto.leitura !== null && ponto.leitura !== ponto.valor && (
                                        <Typography variant="body2" sx={{ color: "text.secondary" }}>
                                            Leitura: {formatarValor(ponto.leitura)}
                                        </Typography>
                                    )}
                                </Box>
                            );
                        }}
                    />

                    {faixas.map((faixa) => (
                        <ReferenceArea
                            key={`${faixa.de}-${faixa.ate}`}
                            x1={faixa.de}
                            x2={faixa.ate}
                            y1={faixa.minimo}
                            y2={faixa.maximo}
                            fill={COR.faixa}
                            fillOpacity={0.16}
                            stroke={COR.faixa}
                            strokeOpacity={0.5}
                        />
                    ))}

                    {mostrarInicio && (
                        <ReferenceLine
                            x={marcaInicio}
                            stroke={COR.inicio}
                            strokeWidth={2}
                            strokeDasharray="5 4"
                            label={{ value: "Início", position: "top", fill: texto.principal, fontSize: 12 }}
                        />
                    )}

                    <Line
                        type={degraus ? "stepAfter" : "linear"}
                        dataKey="valor"
                        stroke={COR.medido}
                        strokeWidth={2}
                        dot={false}
                        isAnimationActive={false}
                    />
                    <Line
                        type={degraus ? "stepAfter" : "linear"}
                        dataKey="anomalo"
                        stroke={COR.anomalia}
                        strokeWidth={2}
                        dot={anomalos <= MAXIMO_MARCADORES ? { r: 3, fill: COR.anomalia, strokeWidth: 0 } : false}
                        activeDot={{ r: 5 }}
                        isAnimationActive={false}
                    />
                </LineChart>
            </ResponsiveContainer>

            <Box sx={{ display: "flex", gap: 3, flexWrap: "wrap", mt: 1, justifyContent: "center" }}>
                <Legenda cor={COR.medido} rotulo={`${nome}${serie.unidade ? ` (${serie.unidade})` : ""}`} forma="linha" />
                {anomalos > 0 && <Legenda cor={COR.anomalia} rotulo="Leitura anômala" forma="linha" />}
                {faixas.length > 0 && <Legenda cor={COR.faixa} rotulo="Faixa normal" forma="area" />}
                {mostrarInicio && <Legenda cor={COR.inicio} rotulo="Início" forma="marca" />}
            </Box>
        </Box>
    );
}

export default GraficoDetalhe;
