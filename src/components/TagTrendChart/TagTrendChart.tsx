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

import { formatarValor } from "../../utils/numero";

import { superficie, texto, corSerie, severidade } from "../../theme/theme";
interface HistoricoItem {
    dataHora: string;
    // null: minuto sem valor (a linha fica com um buraco).
    valor: number | null;
    // Só com segundaLinha (ex.: valor previsto da relação entre tags).
    valor2?: number | null;
}

// 2ª linha opcional, lida de valor2 em cada item do histórico.
export interface SegundaLinhaGrafico {
    rotulo: string;
    cor: string;
    tracejada?: boolean;
}

// Faixa desenhada como área (ex.: faixa normal do perfil atual e do candidato).
export interface FaixaGrafico {
    min: number;
    max: number;
    cor: string;
    rotulo: string;
    tracejada?: boolean;
    // false: só o contorno, sem preenchimento (não cobre a linha da tag). Padrão: true.
    preenchida?: boolean;
}

interface TagTrendChartProps {
    historico: HistoricoItem[];
    faixaEsperadaMin?: number | null;
    faixaEsperadaMax?: number | null;
    // Opcionais (Treino do perfil): faixas como áreas com legenda, data no eixo, altura e unidade.
    faixas?: FaixaGrafico[];
    mostrarData?: boolean;
    altura?: number;
    unidade?: string;
    // Opcionais (Relações entre tags): 2ª linha e nome da 1ª na legenda e na dica.
    // Sem rotuloLinha: "Valores do período" na legenda e "Valor" na dica.
    segundaLinha?: SegundaLinhaGrafico;
    rotuloLinha?: string;
    // Opcional: limites do eixo Y (ex.: ["auto", "auto"] para não começar em 0). Padrão do Recharts.
    dominioY?: [number | string, number | string];
}

const MUITOS_PONTOS = 500;

function TagTrendChart({
    historico,
    faixaEsperadaMin = null,
    faixaEsperadaMax = null,
    faixas = [],
    mostrarData = false,
    altura = 240,
    unidade,
    segundaLinha,
    rotuloLinha,
    dominioY,
}: TagTrendChartProps) {
    const dados = historico.map((item) => ({
        hora: new Date(item.dataHora).toLocaleString("pt-BR", {
            ...(mostrarData ? { day: "2-digit", month: "2-digit" } : {}),
            hour: "2-digit",
            minute: "2-digit",
        }),
        valor: item.valor,
        valor2: item.valor2 ?? null,
    }));

    const denso = dados.length > MUITOS_PONTOS;

    return (
        <Box>
            <ResponsiveContainer width="100%" height={altura}>
                <LineChart data={dados}>
                    <CartesianGrid strokeDasharray="3 3" stroke={superficie.borda} />
                    <XAxis dataKey="hora" stroke={texto.secundario} minTickGap={40} />
                    <YAxis
                        stroke={texto.secundario}
                        domain={dominioY}
                        tickFormatter={(valor: number) => valor.toLocaleString("pt-BR", { maximumSignificantDigits: 4 })}
                    />

                    <Tooltip
                        // Ordem fixa: a 1ª linha (ex.: medido) antes da 2ª (estimado).
                        itemSorter={(item) => (item.dataKey === "valor" ? 0 : 1)}
                        contentStyle={{
                            backgroundColor: superficie.pagina,
                            border: `1px solid ${superficie.borda}`,
                            color: texto.principal,
                        }}
                        formatter={(valor, nome) => [
                            valor === null || valor === undefined
                                ? "—"
                                : formatarValor(Number(valor)) +
                                  (unidade ? ` ${unidade}` : ""),
                            nome,
                        ]}
                    />

                    {faixas.map((faixa) => (
                        <ReferenceArea
                            key={faixa.rotulo}
                            y1={faixa.min}
                            y2={faixa.max}
                            fill={faixa.cor}
                            fillOpacity={faixa.preenchida === false ? 0 : 0.14}
                            stroke={faixa.cor}
                            strokeOpacity={0.8}
                            strokeWidth={faixa.preenchida === false ? 1.5 : 1}
                            strokeDasharray={faixa.tracejada ? "6 4" : undefined}
                            ifOverflow="extendDomain"
                        />
                    ))}

                    {faixaEsperadaMin !== null && (
                        <ReferenceLine y={faixaEsperadaMin} stroke={severidade.baixa.cor} strokeDasharray="4 4" />
                    )}

                    {faixaEsperadaMax !== null && (
                        <ReferenceLine y={faixaEsperadaMax} stroke={severidade.alta.cor} strokeDasharray="4 4" />
                    )}

                    <Line
                        type="monotone"
                        dataKey="valor"
                        name={rotuloLinha ?? "Valor"}
                        stroke={corSerie.medido}
                        strokeWidth={denso ? 1.5 : 3}
                        dot={false}
                        isAnimationActive={!denso}
                    />

                    {segundaLinha && (
                        <Line
                            type="monotone"
                            dataKey="valor2"
                            name={segundaLinha.rotulo}
                            stroke={segundaLinha.cor}
                            strokeWidth={denso ? 1.25 : 2}
                            strokeDasharray={segundaLinha.tracejada ? "6 4" : undefined}
                            dot={false}
                            isAnimationActive={!denso}
                        />
                    )}
                </LineChart>
            </ResponsiveContainer>

            {(faixas.length > 0 || segundaLinha) && (
                <Box sx={{ display: "flex", gap: 3, flexWrap: "wrap", mt: 1, justifyContent: "center" }}>
                    <Legenda cor={corSerie.medido} rotulo={rotuloLinha ?? "Valores do período"} linha />
                    {segundaLinha && (
                        <Legenda
                            cor={segundaLinha.cor}
                            rotulo={segundaLinha.rotulo}
                            linha
                            tracejada={segundaLinha.tracejada}
                        />
                    )}
                    {faixas.map((faixa) => (
                        <Legenda
                            key={faixa.rotulo}
                            cor={faixa.cor}
                            rotulo={faixa.rotulo}
                            tracejada={faixa.tracejada}
                            preenchida={faixa.preenchida !== false}
                        />
                    ))}
                </Box>
            )}
        </Box>
    );
}

function Legenda({
    cor,
    rotulo,
    linha = false,
    tracejada = false,
    preenchida = true,
}: {
    cor: string;
    rotulo: string;
    linha?: boolean;
    tracejada?: boolean;
    preenchida?: boolean;
}) {
    return (
        <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
            <Box
                sx={
                    linha
                        ? tracejada
                            ? { width: 22, height: 0, borderTop: `2px dashed ${cor}` }
                            : { width: 22, height: 3, backgroundColor: cor, borderRadius: 1 }
                        : {
                              width: 22,
                              height: 12,
                              backgroundColor: preenchida ? `${cor}33` : "transparent",
                              border: `1.5px ${tracejada ? "dashed" : "solid"} ${cor}`,
                              borderRadius: 0.5,
                          }
                }
            />
            <Typography variant="body2" sx={{ color: "text.secondary" }}>
                {rotulo}
            </Typography>
        </Box>
    );
}

export default TagTrendChart;
