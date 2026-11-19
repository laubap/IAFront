import { useEffect, useMemo, useState } from "react";
import {
    Alert,
    Box,
    Button,
    CircularProgress,
    Grid,
    Step,
    StepLabel,
    Stepper,
    Typography,
} from "@mui/material";

import ModelTrainingIcon from "@mui/icons-material/ModelTraining";

import InfoCard from "../../../components/InfoCard/InfoCard";
import SectionTitle from "../../../components/SectionTitle/SectionTitle";
import TagTrendChart from "../../../components/TagTrendChart/TagTrendChart";
import { useCliente } from "../../../contexts/ClienteContext";
import type {
    PerfilTagConsulta,
    SimulacaoPerfil,
    TagTreino,
} from "../../../services/treinoPerfil";
import {
    consultarPerfil,
    listarTagsTreino,
    mensagemDeErro,
    simularPerfil,
    treinoPerfilModoFake,
} from "../../../services/treinoPerfil";
import { AvisosSimulacao, AvisosTecnicos, BloqueiosSimulacao } from "./AvisosSimulacao";
import ComparacaoPerfis from "./ComparacaoPerfis";
import ConclusaoPrevia from "./ConclusaoPrevia";
import DetalhesTecnicos from "./DetalhesTecnicos";
import {
    faixaFoiCortada,
    faixaNormal,
    LEGENDA_APROXIMACAO,
    reduzirSerie,
    serieSemNegativos,
    TEXTO_CORTE_PERIODO,
} from "./faixaNormal";
import type { Periodo } from "./formatar";
import { formatarDataHora, formatarNumero, periodoValidadoConfigurado } from "./formatar";
import type { DescricaoTag } from "./ListaTagsTreino";
import ListaTagsTreino from "./ListaTagsTreino";
import PerfilAtual from "./PerfilAtual";
import SeletorPeriodo from "./SeletorPeriodo";

const PASSOS = ["Tag", "Período", "Prévia", "Aplicar"];

const COR_FAIXA_HOJE = "#F59E0B";
const COR_FAIXA_NOVA = "#22C55E";

// Configuração → Treino do perfil (PLANO_PRODUTO §3.1; BACKLOG 37, D4).
// ① Tag → ② Período → ③ Prévia (nada é gravado) → ④ Aplicar (D4d, próxima etapa).
function TreinoPerfil() {
    const { clienteId, tags: tagsBridge } = useCliente();
    const periodoValidado = useMemo(() => periodoValidadoConfigurado(), []);

    const [tags, setTags] = useState<TagTreino[] | null>(null);
    const [erroTags, setErroTags] = useState<string | null>(null);

    const [tagName, setTagName] = useState<string | null>(null);
    const [listaAberta, setListaAberta] = useState(true);
    // undefined = carregando; null = tag sem perfil.
    const [consulta, setConsulta] = useState<PerfilTagConsulta | null | undefined>(undefined);
    const [erroConsulta, setErroConsulta] = useState<string | null>(null);

    const [periodo, setPeriodo] = useState<Periodo>({ inicio: "", fim: "" });
    const [simulando, setSimulando] = useState(false);
    const [simulacao, setSimulacao] = useState<SimulacaoPerfil | null>(null);
    const [erroSimulacao, setErroSimulacao] = useState<string | null>(null);
    const [agora, setAgora] = useState(0);

    // Descrição e unidade vêm do catálogo do Bridge já carregado pelo ClienteContext (sem chamada nova).
    const descricoes = useMemo(() => {
        const mapa = new Map<string, DescricaoTag>();
        for (const tag of tagsBridge) {
            mapa.set(tag.fullName.toUpperCase(), {
                descricao: tag.descricao || undefined,
                unidade: tag.unidade || undefined,
            });
        }
        return mapa;
    }, [tagsBridge]);

    const descricaoDe = (nome: string): DescricaoTag => descricoes.get(nome.toUpperCase()) ?? {};
    const { descricao, unidade } = tagName ? descricaoDe(tagName) : ({} as DescricaoTag);

    useEffect(() => {
        let ativo = true;

        listarTagsTreino(clienteId)
            .then((lista) => {
                if (ativo) setTags(lista);
            })
            .catch((error) => {
                console.error("Erro ao listar tags e perfis:", error);
                if (ativo) setErroTags(mensagemDeErro(error));
            });

        return () => {
            ativo = false;
        };
    }, [clienteId]);

    useEffect(() => {
        if (!tagName) return;

        let ativo = true;

        consultarPerfil(clienteId, tagName)
            .then((resultado) => {
                if (ativo) setConsulta(resultado);
            })
            .catch((error) => {
                console.error("Erro ao consultar o perfil:", error);
                if (ativo) setErroConsulta(mensagemDeErro(error));
            });

        return () => {
            ativo = false;
        };
    }, [clienteId, tagName]);

    // Validade do simulacaoId (15 min na API): relógio de 1 s até vencer.
    const validaAteMs = simulacao?.validaAte ? new Date(simulacao.validaAte).getTime() : null;

    useEffect(() => {
        if (validaAteMs === null) return;

        const id = window.setInterval(() => {
            const instante = Date.now();
            setAgora(instante);
            if (instante >= validaAteMs) window.clearInterval(id);
        }, 1000);

        return () => window.clearInterval(id);
    }, [validaAteMs]);

    const serieGrafico = useMemo(() => reduzirSerie(simulacao?.serie ?? []), [simulacao]);

    function selecionarTag(nome: string) {
        setListaAberta(false);
        if (nome === tagName) return;

        setTagName(nome);
        setConsulta(undefined);
        setErroConsulta(null);
        setSimulacao(null);
        setErroSimulacao(null);
    }

    async function simular() {
        if (!tagName) return;

        setSimulando(true);
        setSimulacao(null);
        setErroSimulacao(null);

        try {
            const resultado = await simularPerfil(clienteId, tagName, `${periodo.inicio}:00`, `${periodo.fim}:00`);

            setAgora(Date.now());
            setSimulacao(resultado);
        } catch (error) {
            console.error("Erro ao simular o perfil:", error);
            setErroSimulacao(mensagemDeErro(error));
        } finally {
            setSimulando(false);
        }
    }

    const previa = simulacao && simulacao.bloqueios.length === 0 && simulacao.candidato ? simulacao : null;
    const bloqueada = simulacao !== null && simulacao.bloqueios.length > 0;
    const restanteMs = validaAteMs === null ? null : validaAteMs - agora;
    const tagEscolhida = tagName !== null && !listaAberta;

    const passoAtivo = !tagEscolhida ? 0 : previa ? 3 : simulando ? 2 : 1;

    // Corte em zero da faixa normal: a tag não teve valor negativo no período da prévia.
    const cortarEmZero = previa ? serieSemNegativos(previa.serie) : false;
    const faixaHoje = previa?.perfilAtual ? faixaNormal(previa.perfilAtual, cortarEmZero) : null;
    const faixaNova = previa?.candidato ? faixaNormal(previa.candidato, cortarEmZero) : null;

    const variosDias =
        serieGrafico.length > 1 &&
        serieGrafico[0].dataHora.slice(0, 10) !== serieGrafico[serieGrafico.length - 1].dataHora.slice(0, 10);

    return (
        <Box>
            <SectionTitle
                titulo="Treino do perfil"
                subtitulo={`Cliente ${clienteId}. Ensinar à IA o que é normal para uma tag, a partir de um período escolhido.`}
                icon={<ModelTrainingIcon />}
            />

            {treinoPerfilModoFake && (
                <Alert severity="warning" sx={{ mb: 3 }}>
                    Modo de dados falsos (VITE_TREINO_PERFIL_FAKE=1): esta tela não chama a API; os dados são de teste.
                </Alert>
            )}

            <Box sx={{ backgroundColor: "#1F2937", borderRadius: 3, py: 2.5, px: 2, mb: 3 }}>
                <Stepper activeStep={passoAtivo} alternativeLabel>
                    {PASSOS.map((passo) => (
                        <Step key={passo}>
                            <StepLabel>{passo}</StepLabel>
                        </Step>
                    ))}
                </Stepper>
            </Box>

            <Box sx={{ display: "flex", flexDirection: "column", gap: 3 }}>
                {/* ① Tag */}
                <InfoCard titulo="① Escolha a tag">
                    {!tagEscolhida && (
                        <>
                            {erroTags && <Alert severity="error">Não foi possível listar as tags: {erroTags}</Alert>}
                            {!erroTags && tags === null && <CircularProgress size={24} />}
                            {tags?.length === 0 && (
                                <Alert severity="info">Nenhuma tag configurada ou com perfil para este cliente.</Alert>
                            )}
                            {tags && tags.length > 0 && (
                                <ListaTagsTreino
                                    tags={tags}
                                    selecionada={tagName}
                                    desabilitada={simulando}
                                    descricaoDe={descricaoDe}
                                    aoSelecionar={selecionarTag}
                                />
                            )}
                        </>
                    )}

                    {tagEscolhida && (
                        <>
                            <Box sx={{ display: "flex", alignItems: "center", gap: 2, flexWrap: "wrap", mb: 2 }}>
                                <Box>
                                    <Typography variant="h6">{tagName}</Typography>
                                    {descricao && <Typography color="text.secondary">{descricao}</Typography>}
                                </Box>
                                <Button size="small" variant="outlined" disabled={simulando} onClick={() => setListaAberta(true)}>
                                    Trocar tag
                                </Button>
                            </Box>

                            <PerfilAtual consulta={consulta} erro={erroConsulta} unidade={unidade} />
                        </>
                    )}
                </InfoCard>

                {/* ② Período */}
                {tagEscolhida && (
                    <InfoCard titulo="② Escolha o período">
                        <SeletorPeriodo
                            periodo={periodo}
                            periodoValidado={periodoValidado}
                            simulando={simulando}
                            aoMudar={setPeriodo}
                            aoSimular={simular}
                        />
                    </InfoCard>
                )}

                {tagEscolhida && erroSimulacao && (
                    <Alert severity="error">Não foi possível fazer a prévia: {erroSimulacao}</Alert>
                )}

                {tagEscolhida && simulacao && bloqueada && (
                    <BloqueiosSimulacao bloqueios={simulacao.bloqueios} detalheBridge={simulacao.detalheBridge} />
                )}

                {/* ③ Prévia */}
                {tagEscolhida && previa && previa.candidato && faixaNova && (
                    <InfoCard titulo="③ Prévia">
                        <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
                            Período de {formatarDataHora(previa.inicio)} a {formatarDataHora(previa.fim)}. Nada foi
                            aplicado ainda.
                        </Typography>

                        <ConclusaoPrevia simulacao={previa} unidade={unidade} cortarEmZero={cortarEmZero} />

                        <Box sx={{ mt: 3 }}>
                            <TagTrendChart
                                historico={serieGrafico}
                                altura={360}
                                mostrarData={variosDias}
                                unidade={unidade}
                                faixas={[
                                    ...(faixaHoje
                                        ? [
                                              {
                                                  ...faixaHoje,
                                                  cor: COR_FAIXA_HOJE,
                                                  rotulo: "Faixa normal hoje",
                                                  tracejada: true,
                                              },
                                          ]
                                        : []),
                                    {
                                        ...faixaNova,
                                        cor: COR_FAIXA_NOVA,
                                        rotulo: "Faixa normal com este período",
                                    },
                                ]}
                            />

                            <Typography variant="caption" color="text.secondary" sx={{ display: "block", textAlign: "center", mt: 1 }}>
                                {LEGENDA_APROXIMACAO}
                            </Typography>
                        </Box>

                        <Grid container spacing={3} sx={{ mt: 1 }}>
                            <Grid size={{ xs: 12, md: 6 }}>
                                <Typography variant="subtitle1" sx={{ mb: 1, fontWeight: 600 }}>
                                    Pontos de atenção
                                </Typography>
                                <AvisosSimulacao avisos={previa.avisos} informacoes={previa.informacoes} />
                            </Grid>

                            <Grid size={{ xs: 12, md: 6 }}>
                                <Typography variant="subtitle1" sx={{ mb: 1, fontWeight: 600 }}>
                                    Hoje × com este período
                                </Typography>
                                <ComparacaoPerfis
                                    atual={previa.perfilAtual}
                                    candidato={previa.candidato}
                                    modo="simples"
                                    unidade={unidade}
                                    cortarEmZero={cortarEmZero}
                                />
                            </Grid>
                        </Grid>

                        <DetalhesTecnicos>
                            <Box sx={{ display: "flex", flexDirection: "column", gap: 3 }}>
                                <ComparacaoPerfis atual={previa.perfilAtual} candidato={previa.candidato} modo="completo" />

                                <AvisosTecnicos avisos={previa.avisos} informacoes={previa.informacoes} />

                                <Typography variant="body2" color="text.secondary">
                                    Recorte [{previa.inicio}, {previa.fim}). Pontos: {previa.pontosRecebidos ?? "—"} recebidos,{" "}
                                    {previa.pontosUsados ?? "—"} usados, {previa.pontosRemovidos ?? "—"} removidos (IQR). Série
                                    do gráfico: {previa.serie.length} pontos por minuto
                                    {serieGrafico.length < previa.serie.length
                                        ? `, desenhados ${serieGrafico.length} (mínimo e máximo de cada trecho)`
                                        : ""}
                                    . simulacaoId {previa.simulacaoId}; válida até {previa.validaAte}; carimbo do perfil
                                    atual {previa.carimboPerfilAtual || "(sem perfil)"}.
                                </Typography>

                                <Typography variant="body2" color="text.secondary">
                                    {LEGENDA_APROXIMACAO}{" "}
                                    {(faixaHoje && faixaFoiCortada(faixaHoje)) || faixaFoiCortada(faixaNova)
                                        ? `${TEXTO_CORTE_PERIODO}. Sem o corte, o limite de baixo seria ` +
                                          (faixaHoje ? `${formatarNumero(faixaHoje.minSemCorte)} hoje e ` : "") +
                                          `${formatarNumero(faixaNova.minSemCorte)} com este período.`
                                        : cortarEmZero
                                          ? "A tag não teve valor negativo no período, mas nenhuma faixa precisou de corte em zero."
                                          : "A tag teve valor negativo no período: as faixas não são cortadas em zero."}
                                </Typography>
                            </Box>
                        </DetalhesTecnicos>
                    </InfoCard>
                )}

                {/* ④ Aplicar */}
                {tagEscolhida && previa && (
                    <InfoCard titulo="④ Aplicar">
                        {restanteMs !== null && restanteMs > 0 ? (
                            <Typography sx={{ mb: 2 }}>
                                Esta prévia pode ser aplicada até {formatarDataHora(previa.validaAte)} (faltam{" "}
                                {formatarRestante(restanteMs)}).
                            </Typography>
                        ) : (
                            <Alert severity="warning" sx={{ mb: 2 }}>
                                Esta prévia venceu. Clique em "Ver prévia" de novo antes de aplicar.
                            </Alert>
                        )}

                        <Button variant="contained" color="success" disabled>
                            Aplicar este perfil
                        </Button>

                        <Typography variant="caption" color="text.secondary" sx={{ display: "block", mt: 1 }}>
                            Aplicar e voltar ao anterior entram na próxima etapa (D4d).
                        </Typography>
                    </InfoCard>
                )}
            </Box>
        </Box>
    );
}

function formatarRestante(ms: number): string {
    const segundos = Math.max(0, Math.floor(ms / 1000));
    const minutos = Math.floor(segundos / 60);

    return `${minutos}:${String(segundos % 60).padStart(2, "0")}`;
}

export default TreinoPerfil;
