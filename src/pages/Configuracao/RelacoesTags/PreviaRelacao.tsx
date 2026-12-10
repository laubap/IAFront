import { useMemo } from "react";
import { Alert, Box, Button, Table, TableBody, TableCell, TableHead, TableRow, Typography } from "@mui/material";

import NomeTag, { LegendaTags } from "../../../components/NomeTag/NomeTag";
import TagTrendChart from "../../../components/TagTrendChart/TagTrendChart";
import { tagCurta } from "../../../utils/nomeTag";
import type { CandidatoRelacao, SimulacaoRelacao, TagEstadoCadastrada } from "../../../services/relacoesTags";
import Ajuda from "../TreinoPerfil/Ajuda";
import { AvisosSimulacao, AvisosTecnicos } from "../TreinoPerfil/AvisosSimulacao";
import DetalhesTecnicos from "../TreinoPerfil/DetalhesTecnicos";
import { COR, RAIO } from "../TreinoPerfil/estilo";
import { severidade } from "../../../theme/theme";
import { formatarValor } from "../../../utils/numero";
import { reduzirSerie } from "../TreinoPerfil/faixaNormal";
import { formatarDataHora, formatarNumero, formatarPercentual } from "../TreinoPerfil/formatar";
import ComparacaoRelacoes from "./ComparacaoRelacoes";
import { contaEmTexto, r2EmTexto } from "./formatarRelacao";
import { descontinuidadeEmTexto } from "./respostaDinamica";
import { AJUDA, ajudaGraficoDesvio } from "./textosAjuda";
import { estadoEmTexto } from "../../../utils/rotulosEstado";

// Cor da 2ª linha (valor estimado): lilás tracejado, por cima do medido (azul aparece entre os traços);
// sem significado de ok/atenção/erro.
const COR_PREVISTO = "#C4B5FD";

// Quantas descontinuidades a prévia lista por extenso.
const DESCONTINUIDADES_NA_TELA = 5;

interface PreviaRelacaoProps {
    // Prévia sem bloqueios (candidato preenchido).
    previa: SimulacaoRelacao & { candidato: CandidatoRelacao };
    tagsEstado: TagEstadoCadastrada[];
    unidade?: string;
    restanteMs: number | null;
    desabilitado: boolean;
    aoGerarDeNovo: () => void;
    aoEscolherOutroPeriodo: () => void;
    aoContinuar: () => void;
}

function Subtitulo({ texto, ajuda }: { texto: string; ajuda?: string }) {
    return (
        <Box sx={{ display: "flex", alignItems: "center", gap: 0.5, mb: 1 }}>
            <Typography sx={{ fontWeight: 600, color: "text.primary" }}>{texto}</Typography>
            {ajuda && <Ajuda texto={ajuda} />}
        </Box>
    );
}

// Um número da prévia. Amarelo só quando há aviso da API sobre ele.
function Numero({
    rotulo,
    ajuda,
    valor,
    atencao = false,
}: {
    rotulo: string;
    ajuda: string;
    valor: string;
    atencao?: boolean;
}) {
    return (
        <Box
            sx={{
                border: `1px solid ${atencao ? severidade.media.borda : COR.borda}`,
                borderRadius: RAIO,
                px: 1.5,
                py: 1,
            }}
        >
            <Box sx={{ display: "flex", alignItems: "center", gap: 0.25 }}>
                <Typography variant="body2" sx={{ color: "text.secondary" }}>
                    {rotulo}
                </Typography>
                <Ajuda texto={ajuda} />
            </Box>
            <Typography sx={{ fontWeight: 600, fontSize: 18, color: atencao ? "warning.main" : "text.primary" }}>
                {valor}
            </Typography>
        </Box>
    );
}

// Próximo número "redondo" (1, 2 ou 5 × potência de 10), para o eixo ter marcas simples
// (ex.: ±2 → −2, −1, 0, 1, 2).
function limiteRedondo(valor: number): number {
    if (!(valor > 0) || !Number.isFinite(valor)) return 1;
    const potencia = 10 ** Math.floor(Math.log10(valor));
    const fator = valor / potencia;
    return (fator <= 1 ? 1 : fator <= 2 ? 2 : fator <= 5 ? 5 : 10) * potencia;
}

function formatarRestante(ms: number): string {
    const segundos = Math.max(0, Math.floor(ms / 1000));
    return `${Math.floor(segundos / 60)}:${String(segundos % 60).padStart(2, "0")}`;
}

function comUnidade(texto: string, unidade?: string) {
    return unidade ? `${texto} ${unidade}` : texto;
}

// ④ Prévia da relação (nada é gravado): conta, números, gráficos, avisos e comparação.
function PreviaRelacao({
    previa,
    tagsEstado,
    unidade,
    restanteMs,
    desabilitado,
    aoGerarDeNovo,
    aoEscolherOutroPeriodo,
    aoContinuar,
}: PreviaRelacaoProps) {
    const candidato = previa.candidato;
    const codigos = new Set(previa.avisos.map((aviso) => aviso.codigo));
    const tolerancia = candidato.toleranciaDesvio;
    const vencida = restanteMs === null || restanteMs <= 0;
    // Eixo do desvio simétrico, com margem acima da tolerância e do maior desvio (a faixa não ocupa tudo).
    const maiorDesvio = Math.max(0, ...previa.serie.map((p) => (p.desvio === null ? 0 : Math.abs(p.desvio))));
    const limiteDesvio = limiteRedondo(Math.max(tolerancia, maiorDesvio) * 1.3);

    // Só para desenhar: até ~10 mil minutos viram ~1500 pontos, guardando mínimo e máximo de cada trecho
    // (o real no 1º gráfico, o desvio no 2º), para nenhum pico sumir.
    const serieReal = useMemo(
        () =>
            reduzirSerie(previa.serie, (ponto) => ponto.real).map((ponto) => ({
                dataHora: ponto.dataHora,
                valor: ponto.real,
                valor2: ponto.previsto,
            })),
        [previa.serie]
    );
    const serieDesvio = useMemo(
        () =>
            reduzirSerie(previa.serie, (ponto) => ponto.desvio).map((ponto) => ({
                dataHora: ponto.dataHora,
                valor: ponto.desvio,
            })),
        [previa.serie]
    );

    const variosDias =
        previa.serie.length > 1 &&
        previa.serie[0].dataHora.slice(0, 10) !== previa.serie[previa.serie.length - 1].dataHora.slice(0, 10);

    const conta = contaEmTexto(
        candidato.tagPrevista,
        candidato.intercepto,
        candidato.coeficientes.map((c) => ({ tag: c.tag, numero: c.coeficiente }))
    );
    const tau = candidato.tauMinutos ?? null;
    const descontinuidades = candidato.sentidoDescontinuidade ? (previa.descontinuidades ?? []) : null;
    const textoTolerancia = comUnidade(`± ${formatarValor(tolerancia)}`, unidade);

    return (
        <Box sx={{ display: "flex", flexDirection: "column", gap: 3 }}>
            {/* 1º a conclusão */}
            <Box>
                <Subtitulo texto="A conta" ajuda={AJUDA.conta} />
                <Typography sx={{ fontFamily: "monospace", fontSize: 17, color: "text.primary" }}>{conta}</Typography>
                <LegendaTags tags={[candidato.tagPrevista, ...candidato.coeficientes.map((c) => c.tag)]} />
                <Typography variant="body2" sx={{ color: "text.secondary", mt: 0.5 }}>
                    Se a diferença média entre o medido e o estimado passar de <b>{textoTolerancia}</b> por{" "}
                    {candidato.persistenciaMinutos} minutos seguidos, a IA avisa na tag <NomeTag tag={candidato.tagPrevista} />.
                </Typography>
                {tau !== null && (
                    <Typography variant="body2" sx={{ color: "text.secondary", mt: 0.5 }}>
                        Com tempo de resposta de {formatarNumero(tau)} min, o estimado caminha aos poucos até o valor
                        da conta.
                    </Typography>
                )}
            </Box>

            {/* 2º os números */}
            <Box sx={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(170px, 1fr))", gap: 1.5 }}>
                <Numero rotulo="Tolerância" ajuda={AJUDA.tolerancia} valor={textoTolerancia} />
                <Numero
                    rotulo="R²"
                    ajuda={AJUDA.r2}
                    valor={r2EmTexto(candidato.r2)}
                    atencao={codigos.has("r2_baixo")}
                />
                <Numero
                    rotulo="Aplicabilidade"
                    ajuda={AJUDA.aplicabilidade}
                    valor={formatarPercentual(previa.aplicabilidade)}
                    atencao={codigos.has("pouco_aplicavel")}
                />
                <Numero
                    rotulo="Folga"
                    ajuda={AJUDA.folga}
                    valor={
                        previa.folgaPeriodo === null
                            ? "—"
                            : `${formatarPercentual(previa.folgaPeriodo * 100)} da tolerância`
                    }
                    atencao={codigos.has("folga_baixa")}
                />
                <Numero
                    rotulo="Minutos usados"
                    ajuda={AJUDA.pontos}
                    valor={`${candidato.pontos.toLocaleString("pt-BR")} min`}
                />
                <Numero rotulo="Janela" ajuda={AJUDA.janela} valor={`${candidato.janelaMinutos} min`} />
                <Numero
                    rotulo="Persistência"
                    ajuda={AJUDA.persistencia}
                    valor={`${candidato.persistenciaMinutos} min seguidos`}
                />
                {tau !== null && (
                    <Numero rotulo="Tempo de resposta" ajuda={AJUDA.tau} valor={`${formatarNumero(tau)} min`} />
                )}
                {descontinuidades && (
                    <Numero
                        rotulo="Descontinuidades"
                        ajuda={AJUDA.descontinuidades}
                        valor={descontinuidades.length.toLocaleString("pt-BR")}
                    />
                )}
            </Box>

            {descontinuidades && descontinuidades.length > 0 && (
                <Typography variant="body2" sx={{ color: "text.secondary" }}>
                    Descontinuidades no período:{" "}
                    {descontinuidades
                        .slice(0, DESCONTINUIDADES_NA_TELA)
                        .map((d) => `${formatarDataHora(d.dataHora)} (${formatarValor(d.passo)} em 1 min)`)
                        .join("; ")}
                    {descontinuidades.length > DESCONTINUIDADES_NA_TELA &&
                        `; e mais ${descontinuidades.length - DESCONTINUIDADES_NA_TELA}`}
                    . Nelas, o estimado recomeça no medido e a relação não avisa por alguns minutos.
                </Typography>
            )}

            {/* 3º os gráficos */}
            <Box>
                <Subtitulo texto="Medido × estimado" ajuda={AJUDA.graficoReal} />
                <TagTrendChart
                    historico={serieReal}
                    altura={300}
                    mostrarData={variosDias}
                    unidade={unidade}
                    rotuloLinha={`Medido (${tagCurta(candidato.tagPrevista)})`}
                    segundaLinha={{ rotulo: "Estimado pela conta", cor: COR_PREVISTO, tracejada: true }}
                    dominioY={["auto", "auto"]}
                />
            </Box>

            <Box>
                <Subtitulo
                    texto="Desvio"
                    ajuda={ajudaGraficoDesvio(candidato.janelaMinutos, candidato.persistenciaMinutos)}
                />
                <TagTrendChart
                    historico={serieDesvio}
                    altura={240}
                    mostrarData={variosDias}
                    unidade={unidade}
                    rotuloLinha="Desvio"
                    dominioY={[-limiteDesvio, limiteDesvio]}
                    faixas={[
                        {
                            min: -tolerancia,
                            max: tolerancia,
                            cor: COR.faixaNova,
                            rotulo: `Tolerância (${textoTolerancia})`,
                        },
                    ]}
                />
            </Box>

            {/* 4º os avisos */}
            <Box>
                <Subtitulo texto="Pontos de atenção" />
                <AvisosSimulacao avisos={previa.avisos} informacoes={previa.informacoes} contexto="relacao" />
            </Box>

            {previa.estadosObservados.length > 0 && (
                <Box>
                    <Subtitulo texto="Situações no período" ajuda={AJUDA.situacoes} />
                    <Table size="small" sx={{ maxWidth: 640 }}>
                        <TableHead>
                            <TableRow>
                                <TableCell sx={{ color: "text.secondary" }}>Situação</TableCell>
                                <TableCell align="right" sx={{ color: "text.secondary" }}>
                                    Minutos
                                </TableCell>
                                <TableCell align="right" sx={{ color: "text.secondary" }}>
                                    Do período
                                </TableCell>
                            </TableRow>
                        </TableHead>
                        <TableBody>
                            {previa.estadosObservados.map((estado, indice) => (
                                <TableRow key={indice}>
                                    <TableCell>
                                        {estado.valores
                                            .map((v) => estadoEmTexto(v.tag, v.valor, tagsEstado))
                                            .join(" · ")}
                                    </TableCell>
                                    <TableCell align="right">{estado.minutos.toLocaleString("pt-BR")}</TableCell>
                                    <TableCell align="right">{formatarPercentual(estado.percentual)}</TableCell>
                                </TableRow>
                            ))}
                        </TableBody>
                    </Table>
                </Box>
            )}

            {previa.atual && (
                <Box>
                    <Subtitulo texto="Hoje × com este período" ajuda={AJUDA.comparacao} />
                    <ComparacaoRelacoes
                        atual={previa.atual}
                        candidato={candidato}
                        tagsEstado={tagsEstado}
                        unidade={unidade}
                    />
                </Box>
            )}

            <DetalhesTecnicos>
                <Box sx={{ display: "flex", flexDirection: "column", gap: 2 }}>
                    <Typography variant="body2">
                        Intercepto {formatarNumero(candidato.intercepto)}; coeficientes{" "}
                        {candidato.coeficientes.map((c) => `${tagCurta(c.tag)} = ${formatarNumero(c.coeficiente)}`).join(", ")}.
                        σ de 1 minuto {formatarValor(candidato.sigma1Minuto)}; σ da janela{" "}
                        {formatarValor(candidato.sigmaJanela)}; tolerância ={" "}
                        {formatarNumero(candidato.multiplicador)} × σ da janela = {formatarValor(tolerancia)}.
                    </Typography>

                    {tau !== null && (
                        <Typography variant="body2">
                            τ = {formatarNumero(tau)} min; descontinuidade:{" "}
                            {descontinuidadeEmTexto(
                                candidato.sentidoDescontinuidade,
                                candidato.multiplicadorDescontinuidade
                            )}
                            {candidato.limiteDescontinuidade != null &&
                                `; limite ${formatarValor(candidato.limiteDescontinuidade)} em 1 min`}
                            .
                        </Typography>
                    )}

                    <Typography variant="body2">
                        Minutos do período: {previa.minutosPeriodo?.toLocaleString("pt-BR") ?? "—"}; usados na
                        conta:{" "}
                        {candidato.pontos.toLocaleString("pt-BR")}; janelas avaliáveis:{" "}
                        {candidato.janelasAvaliaveis.toLocaleString("pt-BR")}.
                    </Typography>

                    <AvisosTecnicos avisos={previa.avisos} informacoes={previa.informacoes} />

                    <Typography variant="body2" sx={{ color: "text.secondary" }}>
                        Recorte [{previa.inicio}, {previa.fim}). Série: {previa.serie.length} pontos por minuto
                        {serieReal.length < previa.serie.length
                            ? `, desenhados ${serieReal.length} (medido) e ${serieDesvio.length} (desvio), ` +
                              "com o mínimo e o máximo de cada trecho"
                            : ""}
                        . Entradas gravadas: {candidato.entradas}; condição:{" "}
                        {candidato.condicaoEstado ?? "(nenhuma)"}.
                        simulacaoId {previa.simulacaoId}; válida até {previa.validaAte}; carimbo{" "}
                        {previa.carimboAtual}.
                    </Typography>
                </Box>
            </DetalhesTecnicos>

            {/* 5º a validade */}
            {vencida ? (
                <Alert
                    variant="outlined"
                    severity="warning"
                    sx={{ color: "text.primary" }}
                    action={
                        <Button color="inherit" size="small" disabled={desabilitado} onClick={aoGerarDeNovo}>
                            Gerar de novo
                        </Button>
                    }
                >
                    A prévia venceu. Gere outra antes de aplicar.
                </Alert>
            ) : (
                <Box sx={{ display: "flex", alignItems: "center", gap: 0.5 }}>
                    <Typography variant="body2" sx={{ color: "text.secondary" }}>
                        A prévia vale até {formatarDataHora(previa.validaAte)} (faltam{" "}
                        {formatarRestante(restanteMs ?? 0)}).
                    </Typography>
                    <Ajuda texto={AJUDA.validade} />
                </Box>
            )}

            <Box sx={{ display: "flex", gap: 1.5, flexWrap: "wrap", alignItems: "center" }}>
                <Button variant="contained" disabled={desabilitado} onClick={aoContinuar}>
                    Continuar para aplicar
                </Button>
                <Button color="inherit" disabled={desabilitado} onClick={aoEscolherOutroPeriodo}>
                    Escolher outro período
                </Button>
            </Box>
        </Box>
    );
}

export default PreviaRelacao;
