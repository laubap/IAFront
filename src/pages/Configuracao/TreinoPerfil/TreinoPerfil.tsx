import { useEffect, useMemo, useState } from "react";
import { Link as RouterLink, useSearchParams } from "react-router-dom";
import { Alert, Box, Button, CircularProgress, Typography } from "@mui/material";

import ModelTrainingIcon from "@mui/icons-material/ModelTraining";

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
    gravarPerfilPermitido,
    gravarSimulacao,
    listarTagsTreino,
    mensagemDeErro,
    restaurarAnterior,
    simularPerfil,
    textoLocal,
    treinoPerfilModoFake,
} from "../../../services/treinoPerfil";
import { formatarValor } from "../../../utils/numero";
import Ajuda from "./Ajuda";
import { AvisosSimulacao, AvisosTecnicos, BloqueiosSimulacao } from "./AvisosSimulacao";
import ComparacaoPerfis from "./ComparacaoPerfis";
import ConclusaoPrevia from "./ConclusaoPrevia";
import DetalhesTecnicos from "./DetalhesTecnicos";
import EstadosRegimeTabela from "./EstadosRegimeTabela";
import { COR } from "./estilo";
import {
    faixaEmTexto,
    faixaFoiCortada,
    faixaNormal,
    LEGENDA_APROXIMACAO,
    perfilSemNegativos,
    reduzirSerie,
    serieSemNegativos,
    TEXTO_CORTE_PERIODO,
} from "./faixaNormal";
import type { Periodo } from "./formatar";
import { campoValido, formatarDataHora, periodoValidadoConfigurado } from "./formatar";
import type { DescricaoTag } from "./ListaTagsTreino";
import ListaTagsTreino from "./ListaTagsTreino";
import type { ResultadoAplicar } from "./PassoAplicar";
import PassoAplicar from "./PassoAplicar";
import type { EstadoPasso } from "./PassoGuiado";
import PassoGuiado from "./PassoGuiado";
import PerfilAtual from "./PerfilAtual";
import { ResumoAplicarPerfil, ResumoVoltarPerfil } from "./ResumosPerfil";
import SeletorPeriodo from "./SeletorPeriodo";
import { AJUDA, TEXTOS_APLICAR_PERFIL, TEXTOS_VOLTAR_PERFIL, TRAVA_PERFIL } from "./textosAjuda";
import type { ResultadoVoltar } from "./VoltarAnterior";
import VoltarAnteriorDialog, { AvisoResultadoVoltar, BotaoVoltar } from "./VoltarAnterior";

// Passo atual da coluna guiada. 4 = tudo feito (perfil aplicado).
type Etapa = 0 | 1 | 2 | 3 | 4;

const LARGURA_COLUNA = 960;


function Subtitulo({ texto, ajuda }: { texto: string; ajuda?: string }) {
    return (
        <Box sx={{ display: "flex", alignItems: "center", gap: 0.5, mb: 1 }}>
            <Typography sx={{ fontWeight: 600, color: "text.primary" }}>{texto}</Typography>
            {ajuda && <Ajuda texto={ajuda} />}
        </Box>
    );
}

// Período vindo na URL (?inicio&fim, como nos campos); vazio se faltar ou não for válido.
function periodoDaUrl(parametros: URLSearchParams): Periodo {
    const inicio = parametros.get("inicio")?.trim().slice(0, 16) ?? "";
    const fim = parametros.get("fim")?.trim().slice(0, 16) ?? "";
    return campoValido(inicio) && campoValido(fim) ? { inicio, fim } : { inicio: "", fim: "" };
}

// Configuração → Treino do perfil (PLANO_PRODUTO §3.1; BACKLOG 37, D4).
// Uma coluna guiada: ① Tag → ② Período → ③ Prévia (nada é gravado) → ④ Aplicar (muda a detecção).
// Só o passo atual fica aberto; os feitos viram uma linha de resumo; os próximos ficam apagados.
// Aplicar e voltar só ficam habilitados com VITE_PERMITIR_GRAVAR_PERFIL=1.
// ?tag=NOME já abre com a tag escolhida, no passo ② (ex.: vindo de Cadastrar tags).
// ?inicio=AAAA-MM-DDTHH:mm&fim=... já preenche o período (ex.: "ver com gráfico" do treino em lote).
function TreinoPerfil() {
    const { clienteId, dadosDaTag } = useCliente();
    const periodoValidado = useMemo(() => periodoValidadoConfigurado(), []);

    // Lidos só na abertura da tela.
    const [parametros] = useSearchParams();
    const [tagInicial] = useState(() => parametros.get("tag")?.trim() || null);

    const [etapa, setEtapa] = useState<Etapa>(tagInicial ? 1 : 0);

    const [tags, setTags] = useState<TagTreino[] | null>(null);
    const [erroTags, setErroTags] = useState<string | null>(null);
    const [versaoLista, setVersaoLista] = useState(0);

    const [tagName, setTagName] = useState<string | null>(tagInicial);
    // undefined = carregando; null = tag sem perfil.
    const [consulta, setConsulta] = useState<PerfilTagConsulta | null | undefined>(undefined);
    const [erroConsulta, setErroConsulta] = useState<string | null>(null);
    const [versaoConsulta, setVersaoConsulta] = useState(0);

    const [periodo, setPeriodo] = useState<Periodo>(() => periodoDaUrl(parametros));
    const [simulando, setSimulando] = useState(false);
    const [simulacao, setSimulacao] = useState<SimulacaoPerfil | null>(null);
    const [erroSimulacao, setErroSimulacao] = useState<string | null>(null);
    const [agora, setAgora] = useState(0);

    const [aplicando, setAplicando] = useState(false);
    const [resultadoAplicar, setResultadoAplicar] = useState<ResultadoAplicar | null>(null);

    const [voltando, setVoltando] = useState(false);
    const [resultadoVoltar, setResultadoVoltar] = useState<ResultadoVoltar | null>(null);
    const [dialogVoltarAberto, setDialogVoltarAberto] = useState(false);

    const ocupado = simulando || aplicando || voltando;

    // Descrição e unidade vêm do catálogo do Bridge já carregado pelo ClienteContext (sem chamada nova).
    const descricaoDe = (nome: string): DescricaoTag => {
        const dados = dadosDaTag(nome);
        return { descricao: dados?.descricao || undefined, unidade: dados?.unidade || undefined };
    };
    const { descricao, unidade } = tagName ? descricaoDe(tagName) : ({} as DescricaoTag);

    useEffect(() => {
        let ativo = true;

        listarTagsTreino(clienteId)
            .then((lista) => {
                if (ativo) {
                    setTags(lista);
                    setErroTags(null);
                }
            })
            .catch((error) => {
                console.error("Erro ao listar tags e perfis:", error);
                if (ativo) setErroTags(mensagemDeErro(error));
            });

        return () => {
            ativo = false;
        };
    }, [clienteId, versaoLista]);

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
    }, [clienteId, tagName, versaoConsulta]);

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

    const serieGrafico = useMemo(() => reduzirSerie(simulacao?.serie ?? [], (ponto) => ponto.valor), [simulacao]);

    function recarregarPerfil() {
        setConsulta(undefined);
        setErroConsulta(null);
        setVersaoConsulta((versao) => versao + 1);
    }

    function selecionarTag(nome: string) {
        if (nome === tagName) {
            setEtapa(previa ? 2 : 1);
            return;
        }

        setTagName(nome);
        setConsulta(undefined);
        setErroConsulta(null);
        setSimulacao(null);
        setErroSimulacao(null);
        setResultadoAplicar(null);
        setResultadoVoltar(null);
        setEtapa(1);
    }

    // inicio/fim em horário local, sem fuso ("YYYY-MM-DDTHH:mm:ss").
    async function simular(inicio: string, fim: string) {
        if (!tagName) return;

        setSimulando(true);
        setSimulacao(null);
        setErroSimulacao(null);
        setResultadoAplicar(null);
        setResultadoVoltar(null);
        setEtapa(2);

        try {
            const resultado = await simularPerfil(clienteId, tagName, inicio, fim);

            setAgora(Date.now());
            setSimulacao(resultado);
            // Bloqueio: volta ao período, onde o motivo aparece.
            if (resultado.bloqueios.length > 0) setEtapa(1);
        } catch (error) {
            console.error("Erro ao simular o perfil:", error);
            setErroSimulacao(mensagemDeErro(error));
            setEtapa(1);
        } finally {
            setSimulando(false);
        }
    }

    // Nova prévia com o mesmo período da prévia que venceu ou ficou velha.
    function gerarOutraPrevia() {
        if (simulacao) void simular(simulacao.inicio, simulacao.fim);
    }

    // MUDA A DETECÇÃO: grava exatamente a prévia. Só chega aqui com a trava liberada e confirmação.
    async function aplicar() {
        if (!tagName || !simulacao?.simulacaoId || !gravarPerfilPermitido) return;

        setAplicando(true);
        setResultadoAplicar(null);
        setResultadoVoltar(null);

        try {
            const resultado = await gravarSimulacao(clienteId, tagName, simulacao.simulacaoId);

            if (resultado.tipo === "gravado") {
                setResultadoAplicar({ tipo: "aplicado", hora: resultado.perfil.dataTreinamento });
                setEtapa(4);
                recarregarPerfil();
                setVersaoLista((versao) => versao + 1);
            } else {
                setResultadoAplicar({
                    tipo: resultado.tipo === "perfil_mudou" ? "mudou" : resultado.tipo,
                    mensagem: resultado.mensagem,
                });
            }
        } catch (error) {
            console.error("Erro ao aplicar o perfil:", error);
            setResultadoAplicar({ tipo: "erro", mensagem: mensagemDeErro(error) });
        } finally {
            setAplicando(false);
        }
    }

    // MUDA A DETECÇÃO: volta à versão anterior (voltar de novo desfaz).
    async function voltar() {
        if (!tagName || !consulta || !gravarPerfilPermitido) return;

        setVoltando(true);
        setResultadoVoltar(null);

        try {
            const resultado = await restaurarAnterior(clienteId, tagName, consulta.carimbo);

            if (resultado.tipo === "restaurado") {
                setConsulta(resultado.consulta);
                // A versão recém-guardada (a que estava em uso) tem a hora do voltar.
                setResultadoVoltar({
                    tipo: "voltou",
                    hora: resultado.consulta.versaoAnterior?.dataVersao ?? textoLocal(new Date()),
                });
                // A prévia comparava com o perfil de antes: deixa de valer.
                setSimulacao(null);
                setResultadoAplicar(null);
                setEtapa(1);
                setVersaoLista((versao) => versao + 1);
            } else {
                // 404 sem_versao_anterior e sem_perfil_atual: a mesma mensagem (não há anterior).
                setResultadoVoltar({
                    tipo: resultado.tipo === "perfil_mudou" ? "mudou" : "sem_anterior",
                    mensagem: resultado.mensagem,
                });
            }
        } catch (error) {
            console.error("Erro ao voltar ao perfil anterior:", error);
            setResultadoVoltar({ tipo: "erro", mensagem: mensagemDeErro(error) });
        } finally {
            setVoltando(false);
            setDialogVoltarAberto(false);
        }
    }

    const previa = simulacao && simulacao.bloqueios.length === 0 && simulacao.candidato ? simulacao : null;
    const bloqueada = simulacao !== null && simulacao.bloqueios.length > 0;
    const restanteMs = validaAteMs === null ? null : validaAteMs - agora;

    const estado = (passo: number): EstadoPasso => (passo < etapa ? "feito" : passo === etapa ? "atual" : "futuro");

    // Corte em zero da faixa normal: a tag não teve valor negativo no período da prévia.
    const cortarEmZero = previa ? serieSemNegativos(previa.serie) : false;
    const faixaHoje = previa?.perfilAtual ? faixaNormal(previa.perfilAtual, cortarEmZero) : null;
    const faixaNova = previa?.candidato ? faixaNormal(previa.candidato, cortarEmZero) : null;

    const variosDias =
        serieGrafico.length > 1 &&
        serieGrafico[0].dataHora.slice(0, 10) !== serieGrafico[serieGrafico.length - 1].dataHora.slice(0, 10);

    const resumoHoje =
        consulta === undefined
            ? erroConsulta
                ? "perfil de hoje indisponível"
                : "lendo o perfil de hoje…"
            : consulta === null
              ? "ainda sem perfil"
              : `hoje: normal entre ${faixaEmTexto(faixaNormal(consulta.perfil, perfilSemNegativos(consulta.perfil)), unidade)}`;

    const quantidadeAvisos = previa?.avisos.length ?? 0;

    return (
        <Box sx={{ color: "text.primary", maxWidth: LARGURA_COLUNA }}>
            <SectionTitle
                titulo="Treino do perfil"
                subtitulo={`Cliente ${clienteId}. Ensinar à IA o que é normal para uma tag, em 4 passos.`}
                icon={<ModelTrainingIcon />}
            />

            <Box sx={{ mb: 2 }}>
                <Button variant="outlined" size="small" component={RouterLink} to="/configuracao/treino-perfil/lote">
                    Treinar várias tags (tabela, sem gráfico)
                </Button>
            </Box>

            {treinoPerfilModoFake && (
                <Alert variant="outlined" severity="warning" sx={{ mb: 2, color: "text.primary" }}>
                    Modo de dados falsos: esta tela não chama a API; aplicar e voltar só mudam a memória desta aba.
                </Alert>
            )}

            <Box sx={{ display: "flex", flexDirection: "column", gap: 1.5 }}>
                {/* ① Tag */}
                <PassoGuiado
                    numero={1}
                    titulo="Tag"
                    ajuda={AJUDA.tag}
                    estado={estado(0)}
                    resumo={
                        <>
                            <Box component="span" sx={{ color: "text.primary", fontWeight: 600 }}>
                                {tagName}
                            </Box>
                            {descricao ? ` — ${descricao}` : ""} · {resumoHoje}
                        </>
                    }
                    acoes={
                        <>
                            <BotaoVoltar
                                temAnterior={Boolean(consulta?.versaoAnterior)}
                                textoSemAnterior={TEXTOS_VOLTAR_PERFIL.semAnteriorBotao}
                                permitido={gravarPerfilPermitido}
                                trava={TRAVA_PERFIL}
                                desabilitado={ocupado}
                                aoClicar={() => setDialogVoltarAberto(true)}
                            />
                            <Button size="small" color="inherit" disabled={ocupado} onClick={() => setEtapa(0)}>
                                Trocar
                            </Button>
                        </>
                    }
                    abaixoDoResumo={
                        (resultadoVoltar || erroConsulta) && (
                            <Box sx={{ display: "flex", flexDirection: "column", gap: 1 }}>
                                {erroConsulta && (
                                    <Alert variant="outlined" severity="error" sx={{ color: "text.primary" }}>
                                        Não foi possível ler o perfil de hoje: {erroConsulta}
                                    </Alert>
                                )}
                                {resultadoVoltar && (
                                    <AvisoResultadoVoltar
                                        resultado={resultadoVoltar}
                                        textos={TEXTOS_VOLTAR_PERFIL}
                                        aoRecarregar={() => {
                                            setResultadoVoltar(null);
                                            recarregarPerfil();
                                        }}
                                    />
                                )}
                            </Box>
                        )
                    }
                >
                    {erroTags && (
                        <Alert variant="outlined" severity="error" sx={{ color: "text.primary" }}>
                            Não foi possível listar as tags: {erroTags}
                        </Alert>
                    )}
                    {!erroTags && tags === null && <CircularProgress size={24} />}
                    {tags?.length === 0 && (
                        <Typography sx={{ color: "text.secondary" }}>
                            Nenhuma tag configurada ou com perfil para este cliente.
                        </Typography>
                    )}
                    {tags && tags.length > 0 && (
                        <ListaTagsTreino
                            tags={tags}
                            selecionada={tagName}
                            desabilitada={ocupado}
                            descricaoDe={descricaoDe}
                            aoSelecionar={selecionarTag}
                        />
                    )}
                </PassoGuiado>

                {/* ② Período */}
                <PassoGuiado
                    numero={2}
                    titulo="Período"
                    ajuda={AJUDA.periodo}
                    estado={estado(1)}
                    resumo={
                        previa
                            ? `${formatarDataHora(previa.inicio)} → ${formatarDataHora(previa.fim)}`
                            : `${formatarDataHora(periodo.inicio)} → ${formatarDataHora(periodo.fim)}`
                    }
                    acoes={
                        <Button size="small" color="inherit" disabled={ocupado} onClick={() => setEtapa(1)}>
                            Alterar
                        </Button>
                    }
                >
                    <Box sx={{ display: "flex", flexDirection: "column", gap: 2 }}>
                        <SeletorPeriodo
                            periodo={periodo}
                            periodoValidado={periodoValidado}
                            simulando={ocupado}
                            aoMudar={setPeriodo}
                            aoSimular={() => void simular(`${periodo.inicio}:00`, `${periodo.fim}:00`)}
                        />

                        {erroSimulacao && (
                            <Alert variant="outlined" severity="error" sx={{ color: "text.primary" }}>
                                Não foi possível fazer a prévia: {erroSimulacao}
                            </Alert>
                        )}

                        {simulacao && bloqueada && (
                            <BloqueiosSimulacao bloqueios={simulacao.bloqueios} detalheBridge={simulacao.detalheBridge} />
                        )}

                        {consulta && <PerfilAtual consulta={consulta} />}
                    </Box>
                </PassoGuiado>

                {/* ③ Prévia */}
                <PassoGuiado
                    numero={3}
                    titulo="Prévia"
                    ajuda={AJUDA.previa}
                    estado={estado(2)}
                    resumo={
                        faixaNova
                            ? `normal entre ${faixaEmTexto(faixaNova, unidade)} · ` +
                              (quantidadeAvisos === 0
                                  ? "nenhum ponto de atenção"
                                  : `${quantidadeAvisos} ponto(s) de atenção`)
                            : ""
                    }
                    acoes={
                        etapa < 4 && (
                            <Button size="small" color="inherit" disabled={ocupado} onClick={() => setEtapa(2)}>
                                Ver de novo
                            </Button>
                        )
                    }
                >
                    {simulando && (
                        <Box sx={{ display: "flex", alignItems: "center", gap: 1.5, color: "text.secondary" }}>
                            <CircularProgress size={20} />
                            Preparando a prévia: buscando o período e calculando o perfil…
                        </Box>
                    )}

                    {!simulando && previa && previa.candidato && faixaNova && (
                        <Box sx={{ display: "flex", flexDirection: "column", gap: 3 }}>
                            {/* 1º a conclusão */}
                            <ConclusaoPrevia simulacao={previa} unidade={unidade} cortarEmZero={cortarEmZero} />

                            {/* 2º o gráfico */}
                            <Box>
                                <Subtitulo texto="Valores do período" ajuda={AJUDA.grafico} />
                                <TagTrendChart
                                    historico={serieGrafico}
                                    altura={340}
                                    mostrarData={variosDias}
                                    unidade={unidade}
                                    faixas={[
                                        ...(faixaHoje
                                            ? [
                                                  {
                                                      ...faixaHoje,
                                                      cor: COR.faixaHoje,
                                                      rotulo: "Faixa normal hoje",
                                                      tracejada: true,
                                                      preenchida: false,
                                                  },
                                              ]
                                            : []),
                                        {
                                            ...faixaNova,
                                            cor: COR.faixaNova,
                                            rotulo: "Faixa normal com este período",
                                        },
                                    ]}
                                />
                            </Box>

                            {/* Estados da planta (só com estadosRegime; sem o campo, a tela fica como antes) */}
                            {previa.estadosRegime && (
                                <Box>
                                    <Subtitulo texto="Estados da planta neste período" ajuda={AJUDA.estadosRegime} />
                                    <EstadosRegimeTabela
                                        estadosRegime={previa.estadosRegime}
                                        pontosRemovidosPeriodo={previa.pontosRemovidos}
                                        unidade={unidade}
                                    />
                                </Box>
                            )}

                            {/* 3º os avisos */}
                            <Box>
                                <Subtitulo texto="Pontos de atenção" ajuda={AJUDA.pontosAtencao} />
                                <AvisosSimulacao avisos={previa.avisos} informacoes={previa.informacoes} />
                            </Box>

                            <Box>
                                <Subtitulo texto="Hoje × com este período" />
                                <ComparacaoPerfis
                                    atual={previa.perfilAtual}
                                    candidato={previa.candidato}
                                    modo="simples"
                                    unidade={unidade}
                                    cortarEmZero={cortarEmZero}
                                />
                            </Box>

                            <DetalhesTecnicos>
                                <Box sx={{ display: "flex", flexDirection: "column", gap: 3 }}>
                                    <Typography variant="body2">
                                        Pontos: <b>{previa.pontosRecebidos ?? "—"}</b> recebidos,{" "}
                                        <b>{previa.pontosUsados ?? "—"}</b> usados,{" "}
                                        <b>{previa.pontosRemovidos ?? "—"}</b> removidos pela limpeza (IQR).
                                    </Typography>

                                    <ComparacaoPerfis atual={previa.perfilAtual} candidato={previa.candidato} modo="completo" />

                                    <AvisosTecnicos avisos={previa.avisos} informacoes={previa.informacoes} />

                                    <Typography variant="body2" sx={{ color: "text.secondary" }}>
                                        Recorte [{previa.inicio}, {previa.fim}). Série do gráfico: {previa.serie.length}{" "}
                                        pontos por minuto
                                        {serieGrafico.length < previa.serie.length
                                            ? `, desenhados ${serieGrafico.length} (mínimo e máximo de cada trecho)`
                                            : ""}
                                        . simulacaoId {previa.simulacaoId}; válida até {previa.validaAte}; carimbo do
                                        perfil atual {previa.carimboPerfilAtual || "(sem perfil)"}.
                                    </Typography>

                                    <Typography variant="body2" sx={{ color: "text.secondary" }}>
                                        {LEGENDA_APROXIMACAO}{" "}
                                        {(faixaHoje && faixaFoiCortada(faixaHoje)) || faixaFoiCortada(faixaNova)
                                            ? `${TEXTO_CORTE_PERIODO}. Sem o corte, o limite de baixo seria ` +
                                              (faixaHoje ? `${formatarValor(faixaHoje.minSemCorte)} hoje e ` : "") +
                                              `${formatarValor(faixaNova.minSemCorte)} com este período.`
                                            : cortarEmZero
                                              ? "A tag não teve valor negativo no período, mas nenhuma faixa precisou de corte em zero."
                                              : "A tag teve valor negativo no período: as faixas não são cortadas em zero."}
                                    </Typography>
                                </Box>
                            </DetalhesTecnicos>

                            <Box sx={{ display: "flex", gap: 1.5, flexWrap: "wrap" }}>
                                <Button variant="contained" onClick={() => setEtapa(3)}>
                                    Continuar para aplicar
                                </Button>
                                <Button color="inherit" onClick={() => setEtapa(1)}>
                                    Escolher outro período
                                </Button>
                            </Box>
                        </Box>
                    )}
                </PassoGuiado>

                {/* ④ Aplicar */}
                <PassoGuiado
                    numero={4}
                    titulo="Aplicar"
                    ajuda={AJUDA.aplicar}
                    estado={estado(3)}
                    resumo={
                        resultadoAplicar?.tipo === "aplicado" && (
                            <>
                                <Box component="span" sx={{ color: "success.main", fontWeight: 600 }}>
                                    Aplicado em {formatarDataHora(resultadoAplicar.hora)}
                                </Box>{" "}
                                · a detecção desta tag usa o novo perfil a partir da próxima leitura
                            </>
                        )
                    }
                    abaixoDoResumo={
                        resultadoAplicar?.tipo === "aplicado" && (
                            <Button
                                variant="outlined"
                                component={RouterLink}
                                to={`/configuracao/relacoes-tags?tag=${encodeURIComponent(tagName ?? "")}`}
                            >
                                Relacionar com outras tags
                            </Button>
                        )
                    }
                    acoes={
                        <BotaoVoltar
                            temAnterior={Boolean(consulta?.versaoAnterior)}
                            textoSemAnterior={TEXTOS_VOLTAR_PERFIL.semAnteriorBotao}
                            permitido={gravarPerfilPermitido}
                            trava={TRAVA_PERFIL}
                            desabilitado={ocupado}
                            aoClicar={() => setDialogVoltarAberto(true)}
                        />
                    }
                >
                    {previa && (
                        <PassoAplicar
                            resumo={
                                <ResumoAplicarPerfil previa={previa} unidade={unidade} cortarEmZero={cortarEmZero} />
                            }
                            resumoConfirmacao={
                                <ResumoAplicarPerfil
                                    previa={previa}
                                    unidade={unidade}
                                    cortarEmZero={cortarEmZero}
                                    confirmacao
                                />
                            }
                            textoDesfazer={
                                previa.perfilAtual
                                    ? 'Dá para desfazer depois com "Voltar ao anterior".'
                                    : "Esta tag ainda não tem perfil: este será o primeiro, e não haverá versão " +
                                      "anterior para voltar."
                            }
                            avisos={previa.avisos}
                            informacoes={previa.informacoes}
                            validaAte={previa.validaAte}
                            textos={TEXTOS_APLICAR_PERFIL}
                            restanteMs={restanteMs}
                            permitido={gravarPerfilPermitido}
                            trava={TRAVA_PERFIL}
                            processando={aplicando}
                            resultado={resultadoAplicar}
                            aoAplicar={aplicar}
                            aoGerarOutra={gerarOutraPrevia}
                            aoRecarregarEGerar={() => {
                                recarregarPerfil();
                                gerarOutraPrevia();
                            }}
                        />
                    )}
                </PassoGuiado>
            </Box>

            {consulta?.versaoAnterior && (
                <VoltarAnteriorDialog
                    titulo={TEXTOS_VOLTAR_PERFIL.tituloDialogo}
                    resumo={<ResumoVoltarPerfil consulta={consulta} unidade={unidade} />}
                    textoDesfazer={TEXTOS_VOLTAR_PERFIL.desfazerDialogo}
                    aberto={dialogVoltarAberto}
                    processando={voltando}
                    aoConfirmar={() => void voltar()}
                    aoFechar={() => setDialogVoltarAberto(false)}
                />
            )}
        </Box>
    );
}

export default TreinoPerfil;
