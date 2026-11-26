import { useEffect, useMemo, useState } from "react";
import { Alert, Box, Button, CircularProgress, Tooltip, Typography } from "@mui/material";

import AddIcon from "@mui/icons-material/AddOutlined";
import HubIcon from "@mui/icons-material/Hub";

import SectionTitle from "../../../components/SectionTitle/SectionTitle";
import { useCliente } from "../../../contexts/ClienteContext";
import type {
    RelacaoTagConsulta,
    RelacaoTagResumo,
    SimulacaoRelacao,
    TagEstadoCadastrada,
} from "../../../services/relacoesTags";
import {
    aplicarRelacao,
    consultarRelacao,
    gravarRelacaoPermitido,
    listarRelacoes,
    listarTagsEstado,
    mudarAtivacaoRelacao,
    relacoesTagsModoFake,
    restaurarRelacaoAnterior,
    simularRelacao,
} from "../../../services/relacoesTags";
import { mensagemDeErro, textoLocal } from "../../../services/treinoPerfil";
import Ajuda from "../TreinoPerfil/Ajuda";
import { BloqueiosSimulacao } from "../TreinoPerfil/AvisosSimulacao";
import { COR, RAIO } from "../TreinoPerfil/estilo";
import { numeroSimples } from "../TreinoPerfil/faixaNormal";
import type { Periodo } from "../TreinoPerfil/formatar";
import { formatarDataHora, periodoValidadoConfigurado, ultimas24Horas } from "../TreinoPerfil/formatar";
import type { ResultadoAplicar } from "../TreinoPerfil/PassoAplicar";
import PassoAplicar from "../TreinoPerfil/PassoAplicar";
import type { EstadoPasso } from "../TreinoPerfil/PassoGuiado";
import PassoGuiado from "../TreinoPerfil/PassoGuiado";
import SeletorPeriodo from "../TreinoPerfil/SeletorPeriodo";
import type { ResultadoVoltar } from "../TreinoPerfil/VoltarAnterior";
import { condicaoEmTexto, lerPares, r2EmTexto, tagsDasEntradas } from "./formatarRelacao";
import ListaRelacoes from "./ListaRelacoes";
import PassoTagPrevista from "./PassoTagPrevista";
import PreviaRelacao from "./PreviaRelacao";
import type { ResultadoAtivacao } from "./ResumoRelacao";
import ResumoRelacao from "./ResumoRelacao";
import SeletorCondicao from "./SeletorCondicao";
import SeletorEntradas from "./SeletorEntradas";
import { AJUDA, TEXTO_CHAVE } from "./textosAjuda";
import { AJUDA_GRAVACAO, FRASE_APLICAR_LIGA, TEXTO_TRAVA_RELACAO, TEXTOS_APLICAR_RELACAO } from "./textosGravacao";
import type { ItemCondicao } from "./validarRelacao";
import { condicaoParaApi, problemasDoPasso1, problemasDoPasso2, sugerirNome, tagCurta } from "./validarRelacao";

const LARGURA_COLUNA = 1100;

const DICA_BLOQUEIO = "Ajuste o que a mensagem pede (tags, nome, condição ou período) e gere de novo.";
const TEXTO_DESFAZER_RECALIBRAR = 'Dá para desfazer depois com "Voltar ao anterior".';
const TEXTO_DESFAZER_NOVA = 'Relação nova: não haverá versão anterior. Para desfazer, use "Desativar".';

// O que a coluna guiada está fazendo. Recalibrar mantém a tag; duplicar cria outra relação.
type Modo =
    | { tipo: "nova" }
    | { tipo: "recalibrar"; relacao: RelacaoTagResumo }
    | { tipo: "duplicar"; relacao: RelacaoTagResumo };

// Passo atual: 0 = tag prevista e nome, 1 = entradas e condição, 2 = período, 3 = prévia,
// 4 = aplicar, 5 = tudo feito (aplicada).
type Etapa = 0 | 1 | 2 | 3 | 4 | 5;

// Relação escolhida lida da API (com o carimbo), marcada com o id e a versão da leitura.
interface ConsultaLida {
    id: number;
    versao: number;
    consulta: RelacaoTagConsulta | null;
    erro: string | null;
}

// Período "YYYY-MM-DDTHH:mm:ss" da API → valor de campo datetime-local.
function periodoDaRelacao(relacao: RelacaoTagResumo): Periodo | null {
    if (!relacao.periodoInicio || !relacao.periodoFim) return null;
    return { inicio: relacao.periodoInicio.slice(0, 16), fim: relacao.periodoFim.slice(0, 16) };
}

function condicaoDaRelacao(relacao: RelacaoTagResumo): ItemCondicao[] {
    return lerPares(relacao.condicaoEstado).map((par) => ({ tag: par.tag, valor: String(par.numero) }));
}

// Configuração → Relações entre tags (BACKLOG 45 da IAApi, padrão da tela Treino do perfil).
// Lista + relação escolhida (voltar, ativar, desativar) + coluna guiada:
// ① tag prevista e nome → ② entradas e condição → ③ período → ④ prévia → ⑤ aplicar.
// Aplicar, voltar, ativar e desativar mudam a detecção: só com VITE_PERMITIR_GRAVAR_RELACAO=1 e confirmação.
function RelacoesTags() {
    const { clienteId, tags: tagsBridge } = useCliente();
    const periodoValidado = useMemo(() => periodoValidadoConfigurado(), []);

    const [relacoes, setRelacoes] = useState<RelacaoTagResumo[] | null>(null);
    const [erroLista, setErroLista] = useState<string | null>(null);

    const [tagsEstado, setTagsEstado] = useState<TagEstadoCadastrada[] | null>(null);
    const [erroTagsEstado, setErroTagsEstado] = useState<string | null>(null);

    const [modo, setModo] = useState<Modo | null>(null);
    const [etapa, setEtapa] = useState<Etapa>(0);
    const [prevista, setPrevista] = useState("");
    const [nomeDigitado, setNomeDigitado] = useState("");
    const [nomeEditado, setNomeEditado] = useState(false);
    const [entradas, setEntradas] = useState<string[]>([]);
    const [condicao, setCondicao] = useState<ItemCondicao[]>([]);
    const [periodo, setPeriodo] = useState<Periodo>(() => periodoValidado ?? ultimas24Horas());
    // Período só para a tabela de combinações do passo ② (o sugerido, fixo ao abrir a coluna).
    const [periodoEstados, setPeriodoEstados] = useState<Periodo>(() => periodoValidado ?? ultimas24Horas());

    const [versaoLista, setVersaoLista] = useState(0);
    const [selecionada, setSelecionada] = useState<number | null>(null);
    const [consultaLida, setConsultaLida] = useState<ConsultaLida | null>(null);
    const [versaoConsulta, setVersaoConsulta] = useState(0);
    const [processandoResumo, setProcessandoResumo] = useState<"voltar" | "ativacao" | null>(null);
    const [resultadoVoltar, setResultadoVoltar] = useState<ResultadoVoltar | null>(null);
    const [resultadoAtivacao, setResultadoAtivacao] = useState<ResultadoAtivacao | null>(null);
    const [aplicando, setAplicando] = useState(false);
    const [resultadoAplicar, setResultadoAplicar] = useState<ResultadoAplicar | null>(null);

    const [simulando, setSimulando] = useState(false);
    const [simulacao, setSimulacao] = useState<SimulacaoRelacao | null>(null);
    const [erroSimulacao, setErroSimulacao] = useState<string | null>(null);
    const [agora, setAgora] = useState(0);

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

    useEffect(() => {
        let ativo = true;

        listarRelacoes(clienteId)
            .then((lista) => {
                if (ativo) {
                    setRelacoes(lista);
                    setErroLista(null);
                }
            })
            .catch((error) => {
                console.error("Erro ao listar as relações entre tags:", error);
                if (ativo) setErroLista(mensagemDeErro(error));
            });

        return () => {
            ativo = false;
        };
    }, [clienteId, versaoLista]);

    useEffect(() => {
        let ativo = true;

        listarTagsEstado(clienteId)
            .then((lista) => {
                if (ativo) {
                    setTagsEstado(lista);
                    setErroTagsEstado(null);
                }
            })
            .catch((error) => {
                console.error("Erro ao listar as tags de estado:", error);
                if (ativo) setErroTagsEstado(mensagemDeErro(error));
            });

        return () => {
            ativo = false;
        };
    }, [clienteId]);

    // Relação escolhida: lida de novo ao trocar a escolha ou ao recarregar.
    useEffect(() => {
        if (selecionada === null) return;
        let ativo = true;

        consultarRelacao(clienteId, selecionada)
            .then((lida) => {
                if (ativo) setConsultaLida({ id: selecionada, versao: versaoConsulta, consulta: lida, erro: null });
            })
            .catch((error) => {
                console.error("Erro ao ler a relação:", error);
                if (ativo) {
                    setConsultaLida({
                        id: selecionada,
                        versao: versaoConsulta,
                        consulta: null,
                        erro: mensagemDeErro(error),
                    });
                }
            });

        return () => {
            ativo = false;
        };
    }, [clienteId, selecionada, versaoConsulta]);

    // Tags oferecidas: as do Bridge, as das relações já cadastradas e as de estado.
    // Dá para digitar outra (a API confere).
    const opcoesTags = useMemo(() => {
        const todas = new Map<string, string>();
        const juntar = (tag: string) => {
            if (tag.trim()) todas.set(tag.trim().toUpperCase(), tag.trim());
        };
        tagsBridge.forEach((tag) => juntar(tag.fullName));
        (relacoes ?? []).forEach((relacao) => {
            juntar(relacao.tagPrevista);
            tagsDasEntradas(relacao.entradas).forEach(juntar);
            lerPares(relacao.condicaoEstado).forEach((par) => juntar(par.tag));
        });
        (tagsEstado ?? []).forEach((item) => juntar(item.tag));
        return [...todas.values()].sort((a, b) => a.localeCompare(b));
    }, [tagsBridge, relacoes, tagsEstado]);

    const nomeSugerido = sugerirNome(prevista, entradas, condicao, tagsEstado ?? []);
    const nome = nomeEditado ? nomeDigitado : nomeSugerido;

    const problemas1 = problemasDoPasso1(prevista, nome);
    const problemas2 = problemasDoPasso2(prevista, entradas, condicao);

    const estado = (passo: Etapa): EstadoPasso => (passo < etapa ? "feito" : passo === etapa ? "atual" : "futuro");

    // Qualquer mudança nos dados invalida a última resposta da API.
    function limparSimulacao() {
        setSimulacao(null);
        setErroSimulacao(null);
    }

    function selecionar(id: number) {
        setSelecionada(id);
        setResultadoVoltar(null);
        setResultadoAtivacao(null);
    }

    function abrir(novo: Modo) {
        const sugerido = periodoValidado ?? ultimas24Horas();
        setModo(novo);
        setPeriodoEstados(sugerido);
        limparSimulacao();
        setResultadoAplicar(null);
        if (novo.tipo !== "nova") selecionar(novo.relacao.id);

        if (novo.tipo === "nova") {
            setEtapa(0);
            setPrevista("");
            setNomeDigitado("");
            setNomeEditado(false);
            setEntradas([]);
            setCondicao([]);
            setPeriodo(sugerido);
            return;
        }

        const { relacao } = novo;
        setPrevista(relacao.tagPrevista);
        setEntradas(tagsDasEntradas(relacao.entradas));

        if (novo.tipo === "recalibrar") {
            // Mesma relação: nome e condição ficam; o período é novo.
            setEtapa(0);
            setNomeDigitado(relacao.nome);
            setNomeEditado(true);
            setCondicao(condicaoDaRelacao(relacao));
            setPeriodo(sugerido);
        } else {
            // Outra situação do equipamento: mesmas tags e período, condição a escolher.
            setEtapa(1);
            setNomeDigitado("");
            setNomeEditado(false);
            setCondicao([]);
            setPeriodo(periodoDaRelacao(relacao) ?? sugerido);
        }
    }

    function fechar() {
        setModo(null);
        limparSimulacao();
        setResultadoAplicar(null);
    }

    // Depois de gravar: mostra a relação como a API devolveu e lê a lista de novo.
    function mostrarGravada(gravada: RelacaoTagConsulta) {
        const id = gravada.relacao.id;
        setSelecionada(id);
        setConsultaLida({ id, versao: versaoConsulta, consulta: gravada, erro: null });
        setVersaoLista((versao) => versao + 1);
    }

    function recarregar() {
        setResultadoVoltar(null);
        setResultadoAtivacao(null);
        setVersaoConsulta((versao) => versao + 1);
        setVersaoLista((versao) => versao + 1);
    }

    // Uma gravação na relação que está sendo recalibrada torna a prévia velha (o carimbo mudou).
    function invalidarPreviaDa(id: number) {
        if (modo?.tipo === "recalibrar" && modo.relacao.id === id && etapa < 5) {
            limparSimulacao();
            setResultadoAplicar(null);
            if (etapa > 2) setEtapa(2);
        }
    }

    // MUDA A DETECÇÃO: grava exatamente a prévia e liga a relação. Só com a trava liberada e confirmação.
    async function aplicar() {
        if (!previa?.simulacaoId || !gravarRelacaoPermitido) return;

        setAplicando(true);
        setResultadoAplicar(null);

        try {
            const resultado = await aplicarRelacao(clienteId, previa.simulacaoId);
            if (resultado.tipo === "gravado") {
                const relacao = resultado.consulta.relacao;
                setResultadoAplicar({ tipo: "aplicado", hora: relacao.dataAtualizacao ?? relacao.dataCriacao });
                setEtapa(5);
                setResultadoVoltar(null);
                setResultadoAtivacao(null);
                mostrarGravada(resultado.consulta);
            } else {
                setResultadoAplicar({
                    tipo:
                        resultado.tipo === "previa_vencida"
                            ? "previa_vencida"
                            : resultado.tipo === "relacao_mudou"
                              ? "mudou"
                              : "erro",
                    mensagem: resultado.mensagem,
                });
            }
        } catch (error) {
            console.error("Erro ao aplicar a relação:", error);
            setResultadoAplicar({ tipo: "erro", mensagem: mensagemDeErro(error) });
        } finally {
            setAplicando(false);
        }
    }

    // MUDA A DETECÇÃO: volta à versão anterior (voltar de novo desfaz).
    async function voltar() {
        if (!consulta || !gravarRelacaoPermitido) return;
        const id = consulta.relacao.id;

        setProcessandoResumo("voltar");
        setResultadoVoltar(null);
        setResultadoAtivacao(null);

        try {
            const resultado = await restaurarRelacaoAnterior(clienteId, id, consulta.carimbo);
            if (resultado.tipo === "gravado") {
                mostrarGravada(resultado.consulta);
                setResultadoVoltar({
                    tipo: "voltou",
                    hora: resultado.consulta.versaoAnterior?.dataVersao ?? textoLocal(new Date()),
                });
                invalidarPreviaDa(id);
            } else {
                setResultadoVoltar({
                    tipo:
                        resultado.tipo === "relacao_mudou"
                            ? "mudou"
                            : resultado.tipo === "sem_versao_anterior"
                              ? "sem_anterior"
                              : "erro",
                    mensagem: resultado.mensagem,
                });
            }
        } catch (error) {
            console.error("Erro ao voltar à versão anterior da relação:", error);
            setResultadoVoltar({ tipo: "erro", mensagem: mensagemDeErro(error) });
        } finally {
            setProcessandoResumo(null);
        }
    }

    // MUDA A DETECÇÃO: ativar ou desativar (desativar é o rollback de uma relação nova).
    async function mudarAtivacao(ativar: boolean) {
        if (!consulta || !gravarRelacaoPermitido) return;
        const id = consulta.relacao.id;
        const acao = ativar ? "ativar" : "desativar";

        setProcessandoResumo("ativacao");
        setResultadoVoltar(null);
        setResultadoAtivacao(null);

        try {
            const resultado = await mudarAtivacaoRelacao(clienteId, id, ativar, consulta.carimbo);
            if (resultado.tipo === "gravado") {
                mostrarGravada(resultado.consulta);
                setResultadoAtivacao({
                    tipo: "feito",
                    ativar,
                    alterado: resultado.alterado,
                    hora: textoLocal(new Date()),
                });
                if (resultado.alterado) invalidarPreviaDa(id);
            } else if (resultado.tipo === "relacao_mudou") {
                setResultadoAtivacao({ tipo: "mudou", mensagem: resultado.mensagem });
            } else {
                setResultadoAtivacao({ tipo: "erro", mensagem: `${acao}: ${resultado.mensagem}` });
            }
        } catch (error) {
            console.error(`Erro ao ${acao} a relação:`, error);
            setResultadoAtivacao({ tipo: "erro", mensagem: `${acao}: ${mensagemDeErro(error)}` });
        } finally {
            setProcessandoResumo(null);
        }
    }

    async function gerarPrevia() {
        if (!modo) return;

        setSimulando(true);
        limparSimulacao();
        setResultadoAplicar(null);
        setEtapa(2);

        try {
            const resultado = await simularRelacao({
                clienteId,
                relacaoId: modo.tipo === "recalibrar" ? modo.relacao.id : null,
                nome: nome.trim(),
                tagPrevista: prevista.trim(),
                entradas,
                condicao: condicaoParaApi(condicao),
                inicio: `${periodo.inicio}:00`,
                fim: `${periodo.fim}:00`,
            });
            setAgora(Date.now());
            setSimulacao(resultado);
            // Sem bloqueio: abre a prévia. Com bloqueio: fica no período, onde o motivo aparece.
            if (resultado.bloqueios.length === 0 && resultado.candidato) setEtapa(3);
        } catch (error) {
            console.error("Erro ao gerar a prévia da relação:", error);
            setErroSimulacao(mensagemDeErro(error));
        } finally {
            setSimulando(false);
        }
    }

    const ocupado = simulando || aplicando || processandoResumo !== null;
    const relacaoDoModo = modo && modo.tipo !== "nova" ? modo.relacao : null;
    const tituloColuna =
        modo?.tipo === "recalibrar"
            ? `Recalibrar: ${modo.relacao.nome}`
            : modo?.tipo === "duplicar"
              ? `Duplicar: ${modo.relacao.nome}`
              : "Nova relação";

    const previa =
        simulacao && simulacao.bloqueios.length === 0 && simulacao.candidato
            ? { ...simulacao, candidato: simulacao.candidato }
            : null;
    const restanteMs = validaAteMs === null ? null : validaAteMs - agora;

    const consultaAtual =
        consultaLida && consultaLida.id === selecionada && consultaLida.versao === versaoConsulta ? consultaLida : null;
    // undefined = lendo.
    const consulta = consultaAtual ? consultaAtual.consulta : undefined;
    const unidadeDe = (tag: string | undefined) =>
        tag ? tagsBridge.find((item) => item.fullName.toUpperCase() === tag.trim().toUpperCase())?.unidade : undefined;
    const unidade = unidadeDe(prevista);

    const resumoCondicao = condicao.length
        ? condicaoEmTexto(condicao.map((item) => `${item.tag}=${item.valor}`).join(";"))
        : "qualquer estado";

    return (
        <Box sx={{ color: "text.primary", maxWidth: LARGURA_COLUNA }}>
            <SectionTitle
                titulo="Relações entre tags"
                subtitulo={
                    `Cliente ${clienteId}. Estimar uma tag a partir de outras e avisar quando o valor medido ` +
                    "se afastar do estimado."
                }
                icon={<HubIcon />}
            />

            {relacoesTagsModoFake && (
                <Alert variant="outlined" severity="warning" sx={{ mb: 2, color: "text.primary" }}>
                    Modo de dados falsos: esta tela não chama a API; aplicar, voltar, ativar e desativar só mudam a
                    memória desta aba.
                </Alert>
            )}

            <Alert variant="outlined" severity="info" sx={{ mb: 2, color: "text.primary", borderColor: COR.borda }}>
                {TEXTO_CHAVE}
            </Alert>

            <Box
                sx={{
                    backgroundColor: COR.fundoBloco,
                    border: `1px solid ${COR.borda}`,
                    borderRadius: RAIO,
                    p: 2,
                    mb: 2,
                }}
            >
                <Box sx={{ display: "flex", alignItems: "center", gap: 1, mb: 1.5, flexWrap: "wrap" }}>
                    <Box sx={{ display: "flex", alignItems: "center", gap: 0.5, flexGrow: 1 }}>
                        <Typography sx={{ fontWeight: 600 }}>Relações cadastradas</Typography>
                        <Ajuda texto={AJUDA.relacao} />
                    </Box>

                    <Tooltip title={ocupado ? "Aguarde a ação em andamento terminar." : ""} arrow>
                        <span>
                            <Button
                                variant="contained"
                                size="small"
                                startIcon={<AddIcon />}
                                disabled={ocupado}
                                onClick={() => abrir({ tipo: "nova" })}
                            >
                                Nova relação
                            </Button>
                        </span>
                    </Tooltip>
                </Box>

                {erroLista && (
                    <Alert variant="outlined" severity="error" sx={{ color: "text.primary" }}>
                        Não foi possível listar as relações: {erroLista}
                    </Alert>
                )}

                {!erroLista && relacoes === null && (
                    <Box sx={{ display: "flex", alignItems: "center", gap: 1, color: "text.secondary", py: 2 }}>
                        <CircularProgress size={18} color="inherit" />
                        Lendo as relações…
                    </Box>
                )}

                {!erroLista && relacoes !== null && relacoes.length === 0 && (
                    <Typography sx={{ color: "text.secondary", py: 2 }}>
                        Nenhuma relação cadastrada para o cliente {clienteId}. Use "Nova relação" para criar a
                        primeira.
                    </Typography>
                )}

                {!erroLista && relacoes !== null && relacoes.length > 0 && (
                    <ListaRelacoes
                        relacoes={relacoes}
                        selecionada={selecionada ?? relacaoDoModo?.id ?? null}
                        motivoAcoesDesabilitadas={ocupado ? "Aguarde a ação em andamento terminar." : null}
                        aoSelecionar={(relacao) => !ocupado && selecionar(relacao.id)}
                        aoRecalibrar={(relacao) => abrir({ tipo: "recalibrar", relacao })}
                        aoDuplicar={(relacao) => abrir({ tipo: "duplicar", relacao })}
                    />
                )}
            </Box>

            {selecionada !== null && (
                <ResumoRelacao
                    consulta={consulta}
                    erro={consultaAtual?.erro ?? null}
                    unidade={unidadeDe(consulta?.relacao.tagName)}
                    permitido={gravarRelacaoPermitido}
                    desabilitado={simulando || aplicando}
                    processando={processandoResumo}
                    resultadoVoltar={resultadoVoltar}
                    resultadoAtivacao={resultadoAtivacao}
                    aoVoltar={voltar}
                    aoMudarAtivacao={mudarAtivacao}
                    aoRecarregar={recarregar}
                    aoFechar={() => {
                        setSelecionada(null);
                        setResultadoVoltar(null);
                        setResultadoAtivacao(null);
                    }}
                />
            )}

            {modo && (
                <Box component="section" aria-label={tituloColuna}>
                    <Box sx={{ display: "flex", alignItems: "center", gap: 1, mb: 1.5, flexWrap: "wrap" }}>
                        <Typography component="h2" sx={{ fontWeight: 700, fontSize: 18, flexGrow: 1 }}>
                            {tituloColuna}
                        </Typography>
                        <Button size="small" color="inherit" disabled={ocupado} onClick={fechar}>
                            Cancelar
                        </Button>
                    </Box>

                    {modo.tipo === "duplicar" && (
                        <Typography variant="body2" sx={{ color: "text.secondary", mb: 1.5 }}>
                            Copiadas a tag prevista, as entradas e o período. Escolha a condição da outra
                            situação do equipamento; a relação original não muda.
                        </Typography>
                    )}

                    <Box sx={{ display: "flex", flexDirection: "column", gap: 1.5 }}>
                        {/* ① Tag prevista e nome */}
                        <PassoGuiado
                            numero={1}
                            titulo="Tag prevista"
                            ajuda={AJUDA.tagPrevista}
                            estado={estado(0)}
                            resumo={
                                <>
                                    <Box component="span" sx={{ color: "text.primary", fontWeight: 600 }}>
                                        {prevista}
                                    </Box>{" "}
                                    · nome: {nome}
                                </>
                            }
                            acoes={
                                <Button size="small" color="inherit" disabled={ocupado} onClick={() => setEtapa(0)}>
                                    Alterar
                                </Button>
                            }
                        >
                            <PassoTagPrevista
                                prevista={prevista}
                                fixa={modo.tipo === "recalibrar"}
                                opcoes={opcoesTags}
                                nome={nome}
                                nomeSugerido={nomeSugerido}
                                nomeEditado={nomeEditado}
                                problemas={problemas1}
                                aoMudarPrevista={(tag) => {
                                    setPrevista(tag);
                                    limparSimulacao();
                                }}
                                aoMudarNome={(texto) => {
                                    setNomeDigitado(texto);
                                    setNomeEditado(true);
                                    limparSimulacao();
                                }}
                                aoUsarSugerido={() => {
                                    setNomeEditado(false);
                                    limparSimulacao();
                                }}
                                aoContinuar={() => setEtapa(1)}
                            />
                        </PassoGuiado>

                        {/* ② Entradas e condição */}
                        <PassoGuiado
                            numero={2}
                            titulo="Entradas e condição"
                            ajuda={AJUDA.entradas}
                            estado={estado(1)}
                            resumo={
                                <>
                                    entradas:{" "}
                                    <Box component="span" sx={{ color: "text.primary" }}>
                                        {entradas.map(tagCurta).join(", ") || "—"}
                                    </Box>{" "}
                                    · condição: {resumoCondicao}
                                </>
                            }
                            acoes={
                                <Button size="small" color="inherit" disabled={ocupado} onClick={() => setEtapa(1)}>
                                    Alterar
                                </Button>
                            }
                        >
                            <Box sx={{ display: "flex", flexDirection: "column", gap: 2.5 }}>
                                <SeletorEntradas
                                    entradas={entradas}
                                    opcoes={opcoesTags.filter(
                                        (tag) => tag.toUpperCase() !== prevista.trim().toUpperCase()
                                    )}
                                    prevista={prevista}
                                    desabilitado={ocupado}
                                    aoMudar={(lista) => {
                                        setEntradas(lista);
                                        limparSimulacao();
                                    }}
                                />

                                <Box>
                                    <Box sx={{ display: "flex", alignItems: "center", gap: 0.5, mb: 1 }}>
                                        <Typography sx={{ fontWeight: 600 }}>
                                            Condição de estado (opcional)
                                        </Typography>
                                        <Ajuda texto={AJUDA.condicao} />
                                    </Box>
                                    <SeletorCondicao
                                        clienteId={clienteId}
                                        tagsEstado={tagsEstado}
                                        erroTagsEstado={erroTagsEstado}
                                        condicao={condicao}
                                        periodoSugerido={periodoEstados}
                                        origemPeriodo={periodoValidado ? "período validado" : "últimas 24 horas"}
                                        desabilitado={ocupado}
                                        aoMudar={(lista) => {
                                            setCondicao(lista);
                                            limparSimulacao();
                                        }}
                                    />
                                </Box>

                                {problemas2.length > 0 && (
                                    <Alert variant="outlined" severity="warning" sx={{ color: "text.primary" }}>
                                        {problemas2.map((problema) => (
                                            <Typography key={problema} variant="body2">
                                                {problema}
                                            </Typography>
                                        ))}
                                    </Alert>
                                )}

                                <Box>
                                    <Button
                                        variant="contained"
                                        disabled={problemas2.length > 0}
                                        onClick={() => setEtapa(2)}
                                    >
                                        Continuar
                                    </Button>
                                </Box>
                            </Box>
                        </PassoGuiado>

                        {/* ③ Período */}
                        <PassoGuiado
                            numero={3}
                            titulo="Período"
                            ajuda={AJUDA.periodo}
                            estado={estado(2)}
                            resumo={
                                `de ${formatarDataHora(`${periodo.inicio}:00`)} ` +
                                `até ${formatarDataHora(`${periodo.fim}:00`)}`
                            }
                            acoes={
                                <Button size="small" color="inherit" disabled={ocupado} onClick={() => setEtapa(2)}>
                                    Alterar
                                </Button>
                            }
                        >
                            <Box sx={{ display: "flex", flexDirection: "column", gap: 2 }}>
                                <SeletorPeriodo
                                    periodo={periodo}
                                    periodoValidado={periodoValidado}
                                    simulando={simulando}
                                    textoBotao="Gerar prévia"
                                    aoMudar={(novo) => {
                                        setPeriodo(novo);
                                        limparSimulacao();
                                    }}
                                    aoSimular={() => void gerarPrevia()}
                                />

                                {erroSimulacao && (
                                    <Alert variant="outlined" severity="error" sx={{ color: "text.primary" }}>
                                        Não foi possível gerar a prévia: {erroSimulacao}
                                    </Alert>
                                )}

                                {simulacao && simulacao.bloqueios.length > 0 && (
                                    <BloqueiosSimulacao
                                        bloqueios={simulacao.bloqueios.map((bloqueio) => bloqueio.mensagem)}
                                        detalheBridge={simulacao.detalheBridge}
                                        titulo="Não foi possível fazer a prévia"
                                        dica={DICA_BLOQUEIO}
                                    />
                                )}

                                {previa && (
                                    <Box>
                                        <Button color="inherit" onClick={() => setEtapa(3)}>
                                            Ver a prévia gerada
                                        </Button>
                                    </Box>
                                )}
                            </Box>
                        </PassoGuiado>

                        {/* ④ Prévia */}
                        <PassoGuiado
                            numero={4}
                            titulo="Prévia"
                            ajuda={AJUDA.previa}
                            estado={estado(3)}
                            resumo={
                                previa &&
                                `tolerância ± ${numeroSimples(previa.candidato.toleranciaDesvio)} · R² ` +
                                    `${r2EmTexto(previa.candidato.r2)} · ` +
                                    (previa.avisos.length === 0
                                        ? "nenhum ponto de atenção"
                                        : `${previa.avisos.length} ponto(s) de atenção`)
                            }
                            acoes={
                                etapa < 5 && (
                                    <Button
                                        size="small"
                                        color="inherit"
                                        disabled={ocupado}
                                        onClick={() => setEtapa(3)}
                                    >
                                        Ver de novo
                                    </Button>
                                )
                            }
                        >
                            {previa && (
                                <PreviaRelacao
                                    previa={previa}
                                    tagsEstado={tagsEstado ?? []}
                                    unidade={unidade}
                                    restanteMs={restanteMs}
                                    desabilitado={ocupado}
                                    aoGerarDeNovo={() => void gerarPrevia()}
                                    aoEscolherOutroPeriodo={() => setEtapa(2)}
                                    aoContinuar={() => setEtapa(4)}
                                />
                            )}
                        </PassoGuiado>

                        {/* ⑤ Aplicar */}
                        <PassoGuiado
                            numero={5}
                            titulo="Aplicar"
                            ajuda={AJUDA_GRAVACAO.aplicar}
                            estado={estado(4)}
                            resumo={
                                resultadoAplicar?.tipo === "aplicado" && (
                                    <>
                                        <Box component="span" sx={{ color: "success.main", fontWeight: 600 }}>
                                            Aplicada em {formatarDataHora(resultadoAplicar.hora)}
                                        </Box>{" "}
                                        · a relação está ativa (veja "Relação escolhida", acima)
                                    </>
                                )
                            }
                        >
                            {previa && (
                                <PassoAplicar
                                    resumo={
                                        <>
                                            Ao aplicar, a relação <b>{nome}</b> passa a valer para a tag{" "}
                                            <b>{previa.candidato.tagPrevista}</b> com tolerância{" "}
                                            <b>± {numeroSimples(previa.candidato.toleranciaDesvio)}</b>
                                            {previa.atual
                                                ? ` (hoje: ± ${numeroSimples(previa.atual.toleranciaDesvio)})`
                                                : ""}
                                            . <b>{FRASE_APLICAR_LIGA}</b>
                                        </>
                                    }
                                    resumoConfirmacao={
                                        <>
                                            A relação <b>{nome}</b> passará a valer para a tag{" "}
                                            <b>{previa.candidato.tagPrevista}</b>, com tolerância ±{" "}
                                            {numeroSimples(previa.candidato.toleranciaDesvio)} e R²{" "}
                                            {r2EmTexto(previa.candidato.r2)}. <b>{FRASE_APLICAR_LIGA}</b> Se a
                                            detecção por relação estiver ligada para este cliente, ela passa a
                                            avisar a partir da próxima avaliação.
                                        </>
                                    }
                                    textoDesfazer={previa.atual ? TEXTO_DESFAZER_RECALIBRAR : TEXTO_DESFAZER_NOVA}
                                    avisos={previa.avisos}
                                    informacoes={previa.informacoes}
                                    contextoAvisos="relacao"
                                    validaAte={previa.validaAte}
                                    textos={TEXTOS_APLICAR_RELACAO}
                                    restanteMs={restanteMs}
                                    permitido={gravarRelacaoPermitido}
                                    textoTrava={TEXTO_TRAVA_RELACAO}
                                    processando={aplicando}
                                    resultado={resultadoAplicar}
                                    aoAplicar={aplicar}
                                    aoGerarOutra={() => void gerarPrevia()}
                                    aoRecarregarEGerar={() => {
                                        recarregar();
                                        void gerarPrevia();
                                    }}
                                />
                            )}
                        </PassoGuiado>
                    </Box>
                </Box>
            )}
        </Box>
    );
}

export default RelacoesTags;
