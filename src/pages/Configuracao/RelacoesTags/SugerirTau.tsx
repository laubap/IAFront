import { useState } from "react";
import { Alert, Box, Button, CircularProgress, Typography } from "@mui/material";
import {
    CartesianGrid,
    Line,
    LineChart,
    ReferenceDot,
    ReferenceLine,
    ResponsiveContainer,
    Tooltip,
    XAxis,
    YAxis,
} from "recharts";

import type { PontoCurvaTau, SugestaoTau } from "../../../services/relacoesTags";
import { sugerirTau, sugerirTauModoFake } from "../../../services/relacoesTags";
import { mensagemDeErro } from "../../../services/treinoPerfil";
import { formatarValor } from "../../../utils/numero";
import { COR } from "../TreinoPerfil/estilo";
import { superficie, texto } from "../../../theme/theme";
import type { Periodo } from "../TreinoPerfil/formatar";
import { campoValido, duracaoEmHoras, formatarDataHora } from "../TreinoPerfil/formatar";
import { TAU_MAXIMO, TAU_MINIMO } from "./respostaDinamica";
import type { ItemCondicao } from "./validarRelacao";
import { condicaoParaApi } from "./validarRelacao";

const COR_SUGERIDO = COR.faixaNova;

interface SugerirTauProps {
    clienteId: string;
    prevista: string;
    entradas: string[];
    condicao: ItemCondicao[];
    // O período da prévia (passo ③).
    periodo: Periodo;
    desabilitado: boolean;
    // Só preenche o campo; nada é gravado.
    aoUsar: (tauMin: number) => void;
}

type Consulta =
    | { chave: string; estado: "lendo" }
    | { chave: string; estado: "pronta"; sugestao: SugestaoTau }
    // recusado: 400 da API (mostra o texto dela como veio).
    | { chave: string; estado: "erro"; mensagem: string; recusado: boolean };

// O que impede pedir a sugestão; null = pode.
function impedimento(prevista: string, entradas: string[], condicao: ItemCondicao[], periodo: Periodo): string | null {
    if (!prevista.trim()) return "Escolha a tag prevista.";
    if (entradas.length === 0) return "Escolha pelo menos uma entrada.";
    if (condicaoParaApi(condicao).some((item) => !item.tag || Number.isNaN(item.valor))) {
        return "Complete a condição de estado.";
    }
    const horas = duracaoEmHoras(periodo);
    if (!campoValido(periodo.inicio) || !campoValido(periodo.fim) || horas === null || horas <= 0) {
        return "Ajuste o período no passo ③.";
    }
    return null;
}

// Erro da curva no τ (entre dois pontos, em linha reta), para marcar o sugerido em cima da linha.
function erroNoTau(curva: PontoCurvaTau[], tau: number): number | null {
    const ordenada = [...curva].sort((a, b) => a.tauMin - b.tauMin);
    for (let indice = 0; indice < ordenada.length; indice++) {
        const ponto = ordenada[indice];
        if (ponto.tauMin === tau) return ponto.erro;
        const proximo = ordenada[indice + 1];
        if (proximo && ponto.tauMin < tau && tau < proximo.tauMin) {
            const fracao = (tau - ponto.tauMin) / (proximo.tauMin - ponto.tauMin);
            return ponto.erro + fracao * (proximo.erro - ponto.erro);
        }
    }
    return null;
}

function GraficoCurva({ sugestao }: { sugestao: SugestaoTau }) {
    const tau = sugestao.confiavel ? sugestao.tauSugeridoMin : null;
    const erroSugerido = tau === null ? null : erroNoTau(sugestao.curva, tau);
    const unidade = sugestao.unidade?.trim();
    const comUnidade = (valor: number) => formatarValor(valor) + (unidade ? ` ${unidade}` : "");
    const rotuloErro = unidade ? `erro médio (${unidade})` : "erro médio";

    return (
        <Box sx={{ maxWidth: 480 }}>
            <Typography variant="body2" sx={{ fontWeight: 600, mb: 0.5 }}>
                Erro médio da previsão × τ
            </Typography>
            <Box sx={{ height: 170 }}>
                <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={sugestao.curva} margin={{ top: 16, right: 16, bottom: 16, left: 0 }}>
                        <CartesianGrid stroke={COR.borda} strokeOpacity={0.5} vertical={false} />
                        <XAxis
                            dataKey="tauMin"
                            type="number"
                            domain={["dataMin", "dataMax"]}
                            stroke={COR.textoApagado}
                            tick={{ fontSize: 12 }}
                            label={{ value: "τ (min)", position: "insideBottom", offset: -8, fontSize: 12, fill: texto.secundario }}
                        />
                        <YAxis
                            stroke={COR.textoApagado}
                            tick={{ fontSize: 12 }}
                            width={56}
                            tickFormatter={(valor: number) => formatarValor(valor)}
                            label={{
                                value: rotuloErro,
                                angle: -90,
                                position: "insideLeft",
                                offset: 8,
                                fontSize: 12,
                                fill: texto.secundario,
                                style: { textAnchor: "middle" },
                            }}
                        />
                        <Tooltip
                            contentStyle={{ backgroundColor: superficie.elevada, border: `1px solid ${COR.borda}`, color: texto.principal }}
                            labelFormatter={(valor) => `τ ${formatarValor(Number(valor))} min`}
                            formatter={(valor) => [comUnidade(Number(valor)), "erro médio"]}
                        />
                        <Line
                            type="monotone"
                            dataKey="erro"
                            stroke={COR.linhaSerie}
                            strokeWidth={2}
                            dot={false}
                            isAnimationActive={false}
                        />
                        {tau !== null && (
                            <ReferenceLine x={tau} stroke={COR_SUGERIDO} strokeDasharray="4 4" />
                        )}
                        {tau !== null && erroSugerido !== null && (
                            <ReferenceDot
                                x={tau}
                                y={erroSugerido}
                                r={5}
                                fill={COR_SUGERIDO}
                                stroke={superficie.pagina}
                                strokeWidth={2}
                                label={{
                                    value: `τ sugerido ${formatarValor(tau)} min`,
                                    position: "top",
                                    fill: texto.principal,
                                    fontSize: 12,
                                }}
                            />
                        )}
                    </LineChart>
                </ResponsiveContainer>
            </Box>
        </Box>
    );
}

// "Sugerir τ": a IAApi calcula o erro médio da previsão para vários τ no período da prévia e sugere o de menor erro.
// Só preenche o campo com "Usar este τ"; nada é gravado (a relação só muda ao aplicar, como sempre).
function SugerirTau({ clienteId, prevista, entradas, condicao, periodo, desabilitado, aoUsar }: SugerirTauProps) {
    const [consulta, setConsulta] = useState<Consulta | null>(null);
    const [usado, setUsado] = useState<string | null>(null);

    const motivoBloqueio = impedimento(prevista, entradas, condicao, periodo);
    // Mudou a prevista, as entradas, a condição ou o período: a sugestão anterior não vale mais.
    const chave = JSON.stringify([prevista.trim(), entradas, condicao, periodo]);
    const atual = consulta?.chave === chave ? consulta : null;

    async function pedir() {
        setConsulta({ chave, estado: "lendo" });
        setUsado(null);
        try {
            const resultado = await sugerirTau(clienteId, {
                tagPrevista: prevista.trim(),
                entradas,
                condicao: condicaoParaApi(condicao),
                inicio: `${periodo.inicio}:00`,
                fim: `${periodo.fim}:00`,
            });
            setConsulta(
                resultado.tipo === "lida"
                    ? { chave, estado: "pronta", sugestao: resultado.sugestao }
                    : { chave, estado: "erro", mensagem: resultado.erro, recusado: true }
            );
        } catch (error) {
            console.error("Erro ao sugerir o τ:", error);
            setConsulta({ chave, estado: "erro", mensagem: mensagemDeErro(error), recusado: false });
        }
    }

    const sugestao = atual?.estado === "pronta" ? atual.sugestao : null;
    const tau = sugestao?.confiavel ? sugestao.tauSugeridoMin : null;
    const tauNoLimite = tau !== null && tau >= TAU_MINIMO && tau <= TAU_MAXIMO;

    return (
        <Box sx={{ mt: 1.5, display: "flex", flexDirection: "column", gap: 1.5 }}>
            <Box sx={{ display: "flex", alignItems: "center", gap: 1.5, flexWrap: "wrap" }}>
                <Button
                    size="small"
                    variant="outlined"
                    disabled={desabilitado || motivoBloqueio !== null || atual?.estado === "lendo"}
                    onClick={() => void pedir()}
                    startIcon={atual?.estado === "lendo" ? <CircularProgress size={14} color="inherit" /> : undefined}
                >
                    {atual?.estado === "lendo" ? "Calculando…" : "Sugerir τ"}
                </Button>
                <Typography variant="caption" sx={{ color: "text.secondary" }}>
                    {motivoBloqueio ??
                        `Usa o período do passo ③: ${formatarDataHora(`${periodo.inicio}:00`)} até ` +
                            `${formatarDataHora(`${periodo.fim}:00`)}.`}
                    {sugerirTauModoFake && " (dados falsos)"}
                </Typography>
            </Box>

            {atual?.estado === "erro" && (
                <Alert variant="outlined" severity="error" sx={{ color: "text.primary" }}>
                    {atual.recusado ? atual.mensagem : `Não foi possível sugerir o τ: ${atual.mensagem}`}
                </Alert>
            )}

            {sugestao && (
                <Box sx={{ p: 2, borderRadius: 2, border: `1px solid ${COR.borda}`, backgroundColor: COR.fundoBloco }}>
                    <GraficoCurva sugestao={sugestao} />

                    {sugestao.confiavel ? (
                        <>
                            <Typography variant="body2" sx={{ mt: 1 }}>
                                {sugestao.motivo}
                            </Typography>
                            {tau !== null && tauNoLimite && (
                                <Box sx={{ display: "flex", alignItems: "center", gap: 1.5, mt: 1.5, flexWrap: "wrap" }}>
                                    <Button
                                        size="small"
                                        variant="contained"
                                        disabled={desabilitado}
                                        onClick={() => {
                                            aoUsar(tau);
                                            setUsado(chave);
                                        }}
                                    >
                                        Usar este τ ({formatarValor(tau)} min)
                                    </Button>
                                    <Typography variant="caption" sx={{ color: "text.secondary" }}>
                                        {usado === chave
                                            ? "Campo preenchido. Nada foi gravado: siga para a prévia e aplique, como sempre."
                                            : "Só preenche o campo; nada é gravado."}
                                    </Typography>
                                </Box>
                            )}
                            {tau !== null && !tauNoLimite && (
                                <Typography variant="body2" sx={{ color: "text.secondary", mt: 1 }}>
                                    O τ sugerido ({formatarValor(tau)} min) está fora do que o campo aceita ({TAU_MINIMO}{" "}
                                    a {TAU_MAXIMO} min).
                                </Typography>
                            )}
                        </>
                    ) : (
                        <Alert variant="outlined" severity="info" sx={{ mt: 1, color: "text.primary" }}>
                            {sugestao.motivo}
                        </Alert>
                    )}
                </Box>
            )}
        </Box>
    );
}

export default SugerirTau;
