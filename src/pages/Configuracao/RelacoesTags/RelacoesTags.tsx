import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Alert, Box } from "@mui/material";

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
    apagarRelacao,
    apagarRelacaoDisponivel,
    apagarRelacaoModoFake,
    aplicarRelacao,
    consultarRelacao,
    gravarRelacaoPermitido,
    listarRelacoes,
    listarTagsEstado,
    lerStatusRelacoes,
    mudarAtivacaoRelacao,
    relacoesTagsModoFake,
    restaurarRelacaoAnterior,
    simularRelacao,
} from "../../../services/relacoesTags";
import { listarTagsCadastradas } from "../../../services/cadastroTag";
import { estadosComDescricao } from "../../../utils/rotulosEstado";
import { mensagemDeErro, textoLocal } from "../../../services/treinoPerfil";
import { COR } from "../TreinoPerfil/estilo";
import type { Periodo } from "../TreinoPerfil/formatar";
import { periodoValidadoConfigurado, ultimas24Horas } from "../TreinoPerfil/formatar";
import type { ResultadoAplicar } from "../TreinoPerfil/PassoAplicar";
import type { ResultadoVoltar } from "../TreinoPerfil/VoltarAnterior";
import type { AoVivo } from "./BlocoRelacoes";
import BlocoRelacoes from "./BlocoRelacoes";
import { lerPares, tagsDasEntradas } from "./formatarRelacao";
import PassosRelacao from "./PassosRelacao";
import type { ResultadoAtivacao } from "./ResumoRelacao";
import ResumoRelacao from "./ResumoRelacao";
import type { CamposDinamica, LeituraDinamica } from "./respostaDinamica";
import { DINAMICA_VAZIA, dinamicaDaRelacao, dinamicaParaApi, problemasDaDinamica } from "./respostaDinamica";
import { TEXTO_CHAVE } from "./textosAjuda";
import type { Etapa, Modo } from "./tipos";
import type { ItemCondicao } from "./validarRelacao";
import { condicaoParaApi, problemasDoPasso1, problemasDoPasso2, sugerirNome } from "./validarRelacao";

const LARGURA_COLUNA = 1100;

// De quanto em quanto tempo a situação ao vivo das relações é lida de novo.
const SEGUNDOS_AO_VIVO = 60;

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
// Esta página guarda os estados e fala com a API; o desenho fica em BlocoRelacoes (lista),
// ResumoRelacao (relação escolhida: voltar, ativar/desativar) e PassosRelacao (coluna guiada:
// ① tag prevista e nome → ② entradas, condição e resposta no tempo → ③ período → ④ prévia → ⑤ aplicar).
// Aplicar, voltar, ativar e desativar mudam a detecção: só com VITE_PERMITIR_GRAVAR_RELACAO=1 e confirmação.
// ?tag=NOME (ex.: vindo do Treino do perfil) já abre a "Nova relação" com a tag sugerida como prevista;
// "Nova relação" depois também a sugere.
function RelacoesTags() {
    const { clienteId, dadosDaTag } = useCliente();
    const periodoValidado = useMemo(() => periodoValidadoConfigurado(), []);

    // Lido só na abertura da tela.
    const [parametros] = useSearchParams();
    const [tagSugerida] = useState(() => parametros.get("tag")?.trim() || "");

    const [relacoes, setRelacoes] = useState<RelacaoTagResumo[] | null>(null);
    const [erroLista, setErroLista] = useState<string | null>(null);

    // Tags monitoradas do cliente (GET /api/tags, só as com a IA ligada): as opções de tag prevista e entradas.
    const [tagsMonitoradas, setTagsMonitoradas] = useState<string[]>([]);

    const [tagsEstado, setTagsEstado] = useState<TagEstadoCadastrada[] | null>(null);

    // Situação ao vivo de cada relação (GET relacoes-tags/{cliente}/status), lida de novo a cada 60 s.
    const [aoVivo, setAoVivo] = useState<AoVivo | null>(null);
    const [erroAoVivo, setErroAoVivo] = useState<string | null>(null);
    const [erroTagsEstado, setErroTagsEstado] = useState<string | null>(null);

    const [modo, setModo] = useState<Modo | null>(tagSugerida ? { tipo: "nova" } : null);
    const [etapa, setEtapa] = useState<Etapa>(0);
    const [prevista, setPrevista] = useState(tagSugerida);
    const [nomeDigitado, setNomeDigitado] = useState("");
    const [nomeEditado, setNomeEditado] = useState(false);
    const [entradas, setEntradas] = useState<string[]>([]);
    const [condicao, setCondicao] = useState<ItemCondicao[]>([]);
    const [dinamica, setDinamica] = useState<CamposDinamica>(DINAMICA_VAZIA);
    const [leituraDinamica, setLeituraDinamica] = useState<LeituraDinamica>({ estado: "pronta" });
    const [versaoDinamica, setVersaoDinamica] = useState(0);
    const [periodo, setPeriodo] = useState<Periodo>(() => periodoValidado ?? ultimas24Horas());
    // Período só para a tabela de combinações do passo ② (o sugerido, fixo ao abrir a coluna).
    const [periodoEstados, setPeriodoEstados] = useState<Periodo>(() => periodoValidado ?? ultimas24Horas());

    const [versaoLista, setVersaoLista] = useState(0);
    const [selecionada, setSelecionada] = useState<number | null>(null);
    const [consultaLida, setConsultaLida] = useState<ConsultaLida | null>(null);
    const [versaoConsulta, setVersaoConsulta] = useState(0);
    const [processandoResumo, setProcessandoResumo] = useState<"voltar" | "ativacao" | "apagar" | null>(null);
    // Aviso depois de apagar (acima da relação escolhida): apagada agora, ou já não existia (404); null = nenhum.
    const [avisoLista, setAvisoLista] = useState<{ tipo: "apagada" | "ja_nao_existe"; nome: string } | null>(null);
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

        function ler() {
            lerStatusRelacoes(clienteId)
                .then((status) => {
                    if (!ativo) return;
                    setAoVivo({ status, lidoEm: Date.now() });
                    setErroAoVivo(null);
                })
                .catch((error) => {
                    console.error("Erro ao ler a situação ao vivo das relações:", error);
                    if (ativo) setErroAoVivo(mensagemDeErro(error));
                });
        }

        ler();
        const id = window.setInterval(ler, SEGUNDOS_AO_VIVO * 1000);

        return () => {
            ativo = false;
            window.clearInterval(id);
        };
        // versaoLista: depois de gravar, lê de novo junto com a lista.
    }, [clienteId, versaoLista]);

    useEffect(() => {
        let ativo = true;

        listarTagsCadastradas(clienteId)
            .then((cadastradas) => {
                if (ativo) {
                    setTagsMonitoradas(
                        [...cadastradas.values()].filter((config) => config.iaAtiva).map((config) => config.tagName)
                    );
                }
            })
            .catch((error) => console.error("Erro ao listar as tags monitoradas:", error));

        return () => {
            ativo = false;
        };
    }, [clienteId]);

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

    // Recalibrar ou duplicar: o τ e a descontinuidade vêm da relação gravada (a lista não os traz). Sem
    // isso, recalibrar uma relação com τ e aplicar apagaria o que está gravado.
    useEffect(() => {
        if (!modo || modo.tipo === "nova") return;
        let ativo = true;

        consultarRelacao(clienteId, modo.relacao.id)
            .then((lida) => {
                if (!ativo) return;
                if (lida) {
                    setDinamica(dinamicaDaRelacao(lida.relacao));
                    setLeituraDinamica({ estado: "pronta" });
                } else {
                    setLeituraDinamica({ estado: "erro", mensagem: "A relação não foi encontrada." });
                }
            })
            .catch((error) => {
                console.error("Erro ao ler o tempo de resposta da relação:", error);
                if (ativo) setLeituraDinamica({ estado: "erro", mensagem: mensagemDeErro(error) });
            });

        return () => {
            ativo = false;
        };
    }, [clienteId, modo, versaoDinamica]);

    // Tags oferecidas: só as monitoradas do cliente (não o catálogo do Bridge). Dá para digitar outra (a API confere).
    const opcoesTags = useMemo(
        () => [...tagsMonitoradas].sort((a, b) => a.localeCompare(b, "pt-BR", { numeric: true })),
        [tagsMonitoradas]
    );

    const nomeSugerido = sugerirNome(prevista, entradas, condicao, tagsEstado ?? []);
    const nome = nomeEditado ? nomeDigitado : nomeSugerido;

    const problemas1 = problemasDoPasso1(prevista, nome);
    const problemas2 = [...problemasDoPasso2(prevista, entradas, condicao), ...problemasDaDinamica(dinamica)];

    // Qualquer mudança nos dados invalida a última resposta da API.
    function limparSimulacao() {
        setSimulacao(null);
        setErroSimulacao(null);
    }

    function selecionar(id: number) {
        setSelecionada(id);
        setAvisoLista(null);
        setResultadoVoltar(null);
        setResultadoAtivacao(null);
    }

    function abrir(novo: Modo) {
        const sugerido = periodoValidado ?? ultimas24Horas();
        setModo(novo);
        setPeriodoEstados(sugerido);
        limparSimulacao();
        setResultadoAplicar(null);
        setDinamica(DINAMICA_VAZIA);
        setLeituraDinamica({ estado: novo.tipo === "nova" ? "pronta" : "lendo" });
        if (novo.tipo !== "nova") selecionar(novo.relacao.id);

        if (novo.tipo === "nova") {
            setEtapa(0);
            setPrevista(tagSugerida);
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

    // Apagar relação inativa (CONTRATO_TELAS_DEMO §F). No modo falso não chama a API (sem trava).
    async function apagar() {
        if (!consulta || !(gravarRelacaoPermitido || apagarRelacaoModoFake)) return;
        const { id, nome } = consulta.relacao;

        setProcessandoResumo("apagar");
        setResultadoVoltar(null);
        setResultadoAtivacao(null);

        try {
            const resultado = await apagarRelacao(clienteId, id, consulta.carimbo);
            switch (resultado.tipo) {
                case "apagada":
                case "inexistente":
                    // 404: já não existe (apagada em outra aba ou por outra pessoa). Some da tela do mesmo jeito.
                    if (modo?.tipo === "recalibrar" && modo.relacao.id === id) fechar();
                    setSelecionada(null);
                    setAvisoLista(
                        resultado.tipo === "apagada"
                            ? { tipo: "apagada", nome }
                            : { tipo: "ja_nao_existe", nome }
                    );
                    setVersaoLista((versao) => versao + 1);
                    break;
                case "mudou":
                    // 409 relacao_mudou: lê a relação e a lista de novo e avisa.
                    recarregar();
                    setResultadoAtivacao({ tipo: "mudou", mensagem: resultado.mensagem });
                    break;
                case "ativa":
                    recarregar();
                    setResultadoAtivacao({
                        tipo: "erro",
                        mensagem: "apagar: a relação está ativa. Desative primeiro e depois apague.",
                    });
                    break;
                case "invalido":
                    setResultadoAtivacao({
                        tipo: "erro",
                        mensagem: "apagar: o pedido foi recusado pela API. Recarregue a relação e tente de novo.",
                    });
                    break;
            }
        } catch (error) {
            console.error("Erro ao apagar a relação:", error);
            setResultadoAtivacao({ tipo: "erro", mensagem: `apagar: ${mensagemDeErro(error)}` });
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
        if (!modo || leituraDinamica.estado !== "pronta") return;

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
                ...dinamicaParaApi(dinamica),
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

    const previa =
        simulacao && simulacao.bloqueios.length === 0 && simulacao.candidato
            ? { ...simulacao, candidato: simulacao.candidato }
            : null;
    const restanteMs = validaAteMs === null ? null : validaAteMs - agora;

    const consultaAtual =
        consultaLida && consultaLida.id === selecionada && consultaLida.versao === versaoConsulta ? consultaLida : null;
    // undefined = lendo.
    const consulta = consultaAtual ? consultaAtual.consulta : undefined;
    const unidadeDe = (tag: string | undefined) => (tag ? dadosDaTag(tag)?.unidade : undefined);
    const unidade = unidadeDe(prevista);
    // Para mostrar; o nome sugerido (que é gravado) continua com o cadastro como veio.
    const tagsEstadoNaTela = tagsEstado && estadosComDescricao(tagsEstado, dadosDaTag);

    return (
        <Box sx={{ color: "text.primary", maxWidth: LARGURA_COLUNA }}>
            <SectionTitle
                titulo="Relações entre tags"
                subtitulo={
                    `Cliente ${clienteId}. Estimar uma tag a partir de outras e avisar quando o medido ` +
                    "se afastar do estimado."
                }
                icon={<HubIcon />}
            />

            {relacoesTagsModoFake && (
                <Alert variant="outlined" severity="warning" sx={{ mb: 2, color: "text.primary" }}>
                    Modo de dados falsos: nada vai para a API; as gravações só mudam a memória desta aba.
                </Alert>
            )}

            <Alert variant="outlined" severity="info" sx={{ mb: 2, color: "text.primary", borderColor: COR.borda }}>
                {TEXTO_CHAVE}
            </Alert>

            <BlocoRelacoes
                clienteId={clienteId}
                relacoes={relacoes}
                tagsEstado={tagsEstadoNaTela}
                erro={erroLista}
                selecionada={selecionada ?? relacaoDoModo?.id ?? null}
                ocupado={ocupado}
                aoNova={() => abrir({ tipo: "nova" })}
                aoSelecionar={(relacao) => selecionar(relacao.id)}
                aoRecalibrar={(relacao) => abrir({ tipo: "recalibrar", relacao })}
                aoDuplicar={(relacao) => abrir({ tipo: "duplicar", relacao })}
                aoVivo={aoVivo}
                erroAoVivo={erroAoVivo}
            />

            {avisoLista && (
                <Alert
                    variant="outlined"
                    severity={avisoLista.tipo === "apagada" ? "success" : "info"}
                    sx={{ color: "text.primary", mb: 2 }}
                    onClose={() => setAvisoLista(null)}
                >
                    {avisoLista.tipo === "apagada" ? (
                        <>
                            Relação <b>{avisoLista.nome}</b> apagada
                            {apagarRelacaoModoFake ? " (dados de exemplo: só nesta aba)" : ""}. O nome fica livre; o
                            histórico das anomalias antigas é mantido.
                        </>
                    ) : (
                        <>
                            A relação <b>{avisoLista.nome}</b> não existe mais: já tinha sido apagada. A lista foi
                            atualizada.
                        </>
                    )}
                </Alert>
            )}

            {selecionada !== null && (
                <ResumoRelacao
                    consulta={consulta}
                    erro={consultaAtual?.erro ?? null}
                    tagsEstado={tagsEstadoNaTela}
                    unidade={unidadeDe(consulta?.relacao.tagName)}
                    permitido={gravarRelacaoPermitido}
                    desabilitado={simulando || aplicando}
                    processando={processandoResumo}
                    resultadoVoltar={resultadoVoltar}
                    resultadoAtivacao={resultadoAtivacao}
                    aoVoltar={voltar}
                    aoMudarAtivacao={mudarAtivacao}
                    apagarDisponivel={apagarRelacaoDisponivel}
                    permitidoApagar={gravarRelacaoPermitido || apagarRelacaoModoFake}
                    aoApagar={apagar}
                    aoRecarregar={recarregar}
                    aoFechar={() => {
                        setSelecionada(null);
                        setResultadoVoltar(null);
                        setResultadoAtivacao(null);
                    }}
                />
            )}

            {modo && (
                <PassosRelacao
                    clienteId={clienteId}
                    modo={modo}
                    etapa={etapa}
                    ocupado={ocupado}
                    aoIrPara={setEtapa}
                    aoCancelar={fechar}
                    prevista={prevista}
                    nome={nome}
                    nomeSugerido={nomeSugerido}
                    nomeEditado={nomeEditado}
                    opcoesTags={opcoesTags}
                    problemasPasso1={problemas1}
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
                    entradas={entradas}
                    condicao={condicao}
                    tagsEstado={tagsEstadoNaTela}
                    erroTagsEstado={erroTagsEstado}
                    periodoEstados={periodoEstados}
                    origemPeriodo={periodoValidado ? "período validado" : "últimas 24 horas"}
                    dinamica={dinamica}
                    leituraDinamica={leituraDinamica}
                    problemasPasso2={problemas2}
                    aoMudarEntradas={(lista) => {
                        setEntradas(lista);
                        limparSimulacao();
                    }}
                    aoMudarCondicao={(lista) => {
                        setCondicao(lista);
                        limparSimulacao();
                    }}
                    aoMudarDinamica={(campos) => {
                        setDinamica(campos);
                        limparSimulacao();
                    }}
                    aoLerDinamicaDeNovo={() => {
                        setLeituraDinamica({ estado: "lendo" });
                        setVersaoDinamica((versao) => versao + 1);
                    }}
                    periodo={periodo}
                    periodoValidado={periodoValidado}
                    simulando={simulando}
                    simulacao={simulacao}
                    erroSimulacao={erroSimulacao}
                    aoMudarPeriodo={(novo) => {
                        setPeriodo(novo);
                        limparSimulacao();
                    }}
                    aoGerarPrevia={() => void gerarPrevia()}
                    previa={previa}
                    unidade={unidade}
                    restanteMs={restanteMs}
                    permitido={gravarRelacaoPermitido}
                    aplicando={aplicando}
                    resultadoAplicar={resultadoAplicar}
                    aoAplicar={aplicar}
                    aoRecarregarEGerar={() => {
                        recarregar();
                        void gerarPrevia();
                    }}
                />
            )}
        </Box>
    );
}

export default RelacoesTags;
