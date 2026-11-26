import { useEffect, useMemo, useState } from "react";
import { Alert, Box, Button, CircularProgress, Tooltip, Typography } from "@mui/material";

import AddIcon from "@mui/icons-material/AddOutlined";
import HubIcon from "@mui/icons-material/Hub";

import SectionTitle from "../../../components/SectionTitle/SectionTitle";
import { useCliente } from "../../../contexts/ClienteContext";
import type { RelacaoTagResumo, SimulacaoRelacao, TagEstadoCadastrada } from "../../../services/relacoesTags";
import {
    listarRelacoes,
    listarTagsEstado,
    relacoesTagsModoFake,
    simularRelacao,
} from "../../../services/relacoesTags";
import { mensagemDeErro } from "../../../services/treinoPerfil";
import Ajuda from "../TreinoPerfil/Ajuda";
import { BloqueiosSimulacao } from "../TreinoPerfil/AvisosSimulacao";
import { COR, RAIO } from "../TreinoPerfil/estilo";
import type { Periodo } from "../TreinoPerfil/formatar";
import { periodoValidadoConfigurado, ultimas24Horas } from "../TreinoPerfil/formatar";
import type { EstadoPasso } from "../TreinoPerfil/PassoGuiado";
import PassoGuiado from "../TreinoPerfil/PassoGuiado";
import SeletorPeriodo from "../TreinoPerfil/SeletorPeriodo";
import { condicaoEmTexto, lerPares, tagsDasEntradas } from "./formatarRelacao";
import ListaRelacoes from "./ListaRelacoes";
import PassoTagPrevista from "./PassoTagPrevista";
import SeletorCondicao from "./SeletorCondicao";
import SeletorEntradas from "./SeletorEntradas";
import { AJUDA, TEXTO_CHAVE } from "./textosAjuda";
import type { ItemCondicao } from "./validarRelacao";
import { condicaoParaApi, problemasDoPasso1, problemasDoPasso2, sugerirNome, tagCurta } from "./validarRelacao";

const LARGURA_COLUNA = 1100;

const DICA_BLOQUEIO = "Ajuste o que a mensagem pede (tags, nome, condição ou período) e gere de novo.";

// O que a coluna guiada está fazendo. Recalibrar mantém a tag; duplicar cria outra relação.
type Modo =
    | { tipo: "nova" }
    | { tipo: "recalibrar"; relacao: RelacaoTagResumo }
    | { tipo: "duplicar"; relacao: RelacaoTagResumo };

// Passo atual: 0 = tag prevista e nome, 1 = entradas e condição, 2 = período.
type Etapa = 0 | 1 | 2;

// Período "YYYY-MM-DDTHH:mm:ss" da API → valor de campo datetime-local.
function periodoDaRelacao(relacao: RelacaoTagResumo): Periodo | null {
    if (!relacao.periodoInicio || !relacao.periodoFim) return null;
    return { inicio: relacao.periodoInicio.slice(0, 16), fim: relacao.periodoFim.slice(0, 16) };
}

function condicaoDaRelacao(relacao: RelacaoTagResumo): ItemCondicao[] {
    return lerPares(relacao.condicaoEstado).map((par) => ({ tag: par.tag, valor: String(par.numero) }));
}

// Configuração → Relações entre tags (BACKLOG 45 da IAApi, padrão da tela Treino do perfil).
// Lista + coluna guiada: ① tag prevista e nome → ② entradas e condição → ③ período.
// R2: "Gerar prévia" chama a API e mostra só os bloqueios; a prévia completa chega na R3.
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

    const [simulando, setSimulando] = useState(false);
    const [simulacao, setSimulacao] = useState<SimulacaoRelacao | null>(null);
    const [erroSimulacao, setErroSimulacao] = useState<string | null>(null);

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

    function abrir(novo: Modo) {
        const sugerido = periodoValidado ?? ultimas24Horas();
        setModo(novo);
        setPeriodoEstados(sugerido);
        limparSimulacao();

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
    }

    async function gerarPrevia() {
        if (!modo) return;

        setSimulando(true);
        limparSimulacao();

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
            setSimulacao(resultado);
        } catch (error) {
            console.error("Erro ao gerar a prévia da relação:", error);
            setErroSimulacao(mensagemDeErro(error));
        } finally {
            setSimulando(false);
        }
    }

    const ocupado = simulando;
    const relacaoDoModo = modo && modo.tipo !== "nova" ? modo.relacao : null;
    const tituloColuna =
        modo?.tipo === "recalibrar"
            ? `Recalibrar: ${modo.relacao.nome}`
            : modo?.tipo === "duplicar"
              ? `Duplicar: ${modo.relacao.nome}`
              : "Nova relação";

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

                    <Tooltip title={ocupado ? "Aguarde a prévia terminar." : ""} arrow>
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
                        selecionada={relacaoDoModo?.id ?? null}
                        motivoAcoesDesabilitadas={ocupado ? "Aguarde a prévia terminar." : null}
                        aoRecalibrar={(relacao) => abrir({ tipo: "recalibrar", relacao })}
                        aoDuplicar={(relacao) => abrir({ tipo: "duplicar", relacao })}
                    />
                )}
            </Box>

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
                        <PassoGuiado numero={3} titulo="Período" ajuda={AJUDA.periodo} estado={estado(2)}>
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

                                {simulacao && simulacao.bloqueios.length === 0 && (
                                    <Alert variant="outlined" severity="success" sx={{ color: "text.primary" }}>
                                        Prévia gerada, sem bloqueios (nada foi gravado). O gráfico, os números e o
                                        "Aplicar" chegam na próxima etapa desta tela.
                                    </Alert>
                                )}
                            </Box>
                        </PassoGuiado>
                    </Box>
                </Box>
            )}
        </Box>
    );
}

export default RelacoesTags;
