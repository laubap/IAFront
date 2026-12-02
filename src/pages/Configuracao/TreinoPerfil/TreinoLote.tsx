import { useEffect, useMemo, useRef, useState } from "react";
import { Link as RouterLink, useSearchParams } from "react-router-dom";
import {
    Alert,
    Box,
    Button,
    Card,
    CardContent,
    Chip,
    CircularProgress,
    LinearProgress,
    Typography,
} from "@mui/material";

import ModelTrainingIcon from "@mui/icons-material/ModelTraining";

import AvisoTrava from "../../../components/AvisoTrava/AvisoTrava";
import ProximoPasso from "../../../components/ProximoPasso/ProximoPasso";
import SectionTitle from "../../../components/SectionTitle/SectionTitle";
import { useCliente } from "../../../contexts/ClienteContext";
import type { BridgeTag } from "../../../contexts/ClienteContext";
import type { TagTreino } from "../../../services/treinoPerfil";
import {
    gravarPerfilPermitido,
    gravarSimulacao,
    listarTagsTreino,
    mensagemDeErro,
    simularPerfil,
    treinoPerfilModoFake,
} from "../../../services/treinoPerfil";
import { tagCurta } from "../../../utils/nomeTag";
import GrupoTags from "../../Tags/GrupoTags";
import ListaTagsCadastro from "../../Tags/ListaTagsCadastro";
import ConfirmarAlteracaoDialog from "./ConfirmarAlteracaoDialog";
import { faixaEmEngenharia, faixaNormal, serieSemNegativos } from "./faixaNormal";
import type { Periodo } from "./formatar";
import { periodoValidadoConfigurado, ultimas24Horas } from "./formatar";
import type { DescricaoTag } from "./ListaTagsTreino";
import SeletorPeriodo from "./SeletorPeriodo";
import type { LinhaLote } from "./linhaLote";
import { podeAplicar, precisaRefazer, previaVencida } from "./linhaLote";
import TabelaPreviasLote from "./TabelaPreviasLote";
import { TRAVA_PERFIL } from "./textosAjuda";

interface Alvo {
    tagName: string;
    inicio: string;
    fim: string;
}

interface Progresso {
    acao: "previa" | "aplicar";
    feitas: number;
    total: number;
    atual: string;
}

interface ResultadoAplicacao {
    aplicadas: string[];
    vencidas: string[];
    mudaram: string[];
    comErro: { tagName: string; motivo: string }[];
}

const cartao = { backgroundColor: "#1F2937", borderRadius: 3 };

function quantas(quantidade: number, singular: string, plural: string): string {
    return `${quantidade.toLocaleString("pt-BR")} ${quantidade === 1 ? singular : plural}`;
}

function Titulo({ numero, texto }: { numero: number; texto: string }) {
    return (
        <Typography sx={{ fontWeight: 600, mb: 1.5 }}>
            {numero}. {texto}
        </Typography>
    );
}

// Configuração → Treino do perfil → Várias tags. Só tabela, sem gráfico (o gráfico fica no treino de uma tag).
// Escolher tags e um período → "Gerar prévias" (uma chamada por tag, em sequência; nada é gravado) → aprovar na
// tabela → "Aplicar N aprovadas" (muda a detecção; trava VITE_PERMITIR_GRAVAR_PERFIL e confirmação).
// Gerar de novo uma tag troca só a linha dela: dá para refazer algumas tags com outro período.
// ?tag=A&tag=B já abre com essas tags marcadas (vindo de Cadastrar tags ou da Configuração técnica).
function TreinoLote() {
    const { clienteId, dadosDaTag } = useCliente();
    const periodoValidado = useMemo(() => periodoValidadoConfigurado(), []);

    // Lidas só na abertura da tela, em maiúsculas; marcadas quando a lista chega (pelo nome exato da API).
    const [parametros] = useSearchParams();
    const pedidas = useRef(parametros.getAll("tag").map((tag) => tag.trim().toUpperCase()).filter(Boolean));
    const [naoEncontradas, setNaoEncontradas] = useState<string[]>([]);

    const [tags, setTags] = useState<TagTreino[] | null>(null);
    const [erroTags, setErroTags] = useState<string | null>(null);
    const [versaoLista, setVersaoLista] = useState(0);

    const [selecionadas, setSelecionadas] = useState<ReadonlySet<string>>(new Set());
    const [periodo, setPeriodo] = useState<Periodo>(() => periodoValidado ?? ultimas24Horas());

    const [linhas, setLinhas] = useState<LinhaLote[]>([]);
    const [progresso, setProgresso] = useState<Progresso | null>(null);
    const [agora, setAgora] = useState(0);
    const [confirmando, setConfirmando] = useState(false);
    const [resultado, setResultado] = useState<ResultadoAplicacao | null>(null);

    const ocupado = progresso !== null;

    useEffect(() => {
        let ativo = true;

        listarTagsTreino(clienteId)
            .then((lista) => {
                if (ativo) {
                    setTags(lista);
                    setErroTags(null);

                    if (pedidas.current.length > 0) {
                        // Sem o prefixo do cliente também vale ("TAG25").
                        const achar = (pedida: string) =>
                            lista.find((tag) => {
                                const nome = tag.tagName.toUpperCase();
                                return nome === pedida || (!pedida.includes(".") && tagCurta(nome) === pedida);
                            });
                        const achadas = pedidas.current.map(achar);
                        setSelecionadas(new Set(achadas.flatMap((tag) => (tag ? [tag.tagName] : []))));
                        setNaoEncontradas(pedidas.current.filter((_, indice) => !achadas[indice]));
                        pedidas.current = [];
                    }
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

    // Validade das prévias (15 min na API): relógio de 1 s enquanto houver alguma valendo.
    const temPreviaValendo = linhas.some((linha) => linha.situacao === "previa" && !previaVencida(linha, agora));

    useEffect(() => {
        if (!temPreviaValendo) return;
        const id = window.setInterval(() => setAgora(Date.now()), 1000);
        return () => window.clearInterval(id);
    }, [temPreviaValendo]);

    // A lista com caixinhas é a do cadastro; descrição e unidade vêm do catálogo do Bridge (ClienteContext).
    // O nome fica exatamente como a API devolveu.
    const opcoes = useMemo<BridgeTag[]>(
        () =>
            (tags ?? []).map((tag) => {
                const dados = dadosDaTag(tag.tagName);
                return {
                    fullName: tag.tagName,
                    name: dados?.name ?? tagCurta(tag.tagName),
                    apelido: dados?.apelido ?? "",
                    unidade: dados?.unidade ?? "",
                    descricao: dados?.descricao ?? "",
                };
            }),
        [tags, dadosDaTag]
    );
    const porNome = useMemo(() => new Map((tags ?? []).map((tag) => [tag.tagName, tag])), [tags]);

    const descricaoDe = (nome: string): DescricaoTag => {
        const dados = dadosDaTag(nome);
        return { descricao: dados?.descricao || undefined, unidade: dados?.unidade || undefined };
    };

    function selosDe(opcao: BridgeTag) {
        const tag = porNome.get(opcao.fullName);
        return (
            <>
                {tag && !tag.perfil && <Chip size="small" color="warning" variant="outlined" label="sem perfil" />}
                {tag?.iaAtiva === false && <Chip size="small" variant="outlined" label="IA desligada" />}
            </>
        );
    }

    function alternar(nome: string) {
        setSelecionadas((atual) => {
            const nova = new Set(atual);
            if (!nova.delete(nome)) nova.add(nome);
            return nova;
        });
    }

    function atualizarLinha(tagName: string, mudanca: Partial<LinhaLote>) {
        setLinhas((atual) => atual.map((linha) => (linha.tagName === tagName ? { ...linha, ...mudanca } : linha)));
    }

    // Uma prévia por tag, em sequência; erro de uma não para as outras. Tag que já está na tabela troca de linha
    // (no mesmo lugar); as outras linhas ficam como estão.
    async function gerar(alvo: Alvo[]) {
        if (ocupado || alvo.length === 0) return;

        setResultado(null);
        setLinhas((atual) => {
            const porTag = new Map(atual.map((linha) => [linha.tagName, linha]));
            for (const item of alvo) {
                porTag.set(item.tagName, {
                    ...item,
                    situacao: "na_fila",
                    simulacao: null,
                    cortarEmZero: false,
                    aprovada: false,
                    mensagem: null,
                    aplicadaEm: null,
                });
            }
            return [...porTag.values()];
        });

        for (const [indice, item] of alvo.entries()) {
            setProgresso({ acao: "previa", feitas: indice, total: alvo.length, atual: item.tagName });
            atualizarLinha(item.tagName, { situacao: "gerando" });

            try {
                const simulacao = await simularPerfil(clienteId, item.tagName, item.inicio, item.fim);
                const bloqueada = simulacao.bloqueios.length > 0;
                const completa = Boolean(simulacao.candidato && simulacao.simulacaoId);

                atualizarLinha(item.tagName, {
                    situacao: bloqueada ? "bloqueada" : completa ? "previa" : "erro",
                    // A série só serve ao gráfico: não fica na memória.
                    simulacao: { ...simulacao, serie: [] },
                    cortarEmZero: serieSemNegativos(simulacao.serie),
                    // Marcada por padrão quando não há bloqueio.
                    aprovada: !bloqueada && completa,
                    mensagem: bloqueada || completa ? null : "A API não devolveu o perfil novo.",
                });
            } catch (error) {
                console.error(`Erro ao gerar a prévia de ${item.tagName}:`, error);
                atualizarLinha(item.tagName, { situacao: "erro", mensagem: mensagemDeErro(error) });
            }

            setAgora(Date.now());
        }

        setProgresso(null);
    }

    function gerarSelecionadas() {
        const alvo = opcoes
            .map((opcao) => opcao.fullName)
            .filter((nome) => selecionadas.has(nome))
            .map((tagName) => ({ tagName, inicio: `${periodo.inicio}:00`, fim: `${periodo.fim}:00` }));
        void gerar(alvo);
    }

    const paraRefazer = linhas.filter((linha) => precisaRefazer(linha, agora));
    const aprovadas = linhas.filter((linha) => linha.aprovada && podeAplicar(linha, agora));

    // MUDA A DETECÇÃO: grava a prévia de cada tag aprovada, uma por vez. Só com a trava liberada e confirmação.
    async function aplicar() {
        if (!gravarPerfilPermitido || ocupado) return;

        const instante = Date.now();
        const alvo = linhas.filter((linha) => linha.aprovada && podeAplicar(linha, instante));
        setConfirmando(false);
        if (alvo.length === 0) return;

        const lote: ResultadoAplicacao = { aplicadas: [], vencidas: [], mudaram: [], comErro: [] };

        for (const [indice, linha] of alvo.entries()) {
            const { tagName } = linha;
            setProgresso({ acao: "aplicar", feitas: indice, total: alvo.length, atual: tagName });

            // Pode ter vencido enquanto as outras eram aplicadas.
            if (!podeAplicar(linha, Date.now()) || !linha.simulacao?.simulacaoId) {
                atualizarLinha(tagName, { situacao: "vencida", aprovada: false });
                lote.vencidas.push(tagName);
                continue;
            }

            atualizarLinha(tagName, { situacao: "aplicando", mensagem: null });

            try {
                const gravacao = await gravarSimulacao(clienteId, tagName, linha.simulacao.simulacaoId);

                if (gravacao.tipo === "gravado") {
                    atualizarLinha(tagName, {
                        situacao: "aplicada",
                        aprovada: false,
                        aplicadaEm: gravacao.perfil.dataTreinamento,
                    });
                    lote.aplicadas.push(tagName);
                } else if (gravacao.tipo === "previa_vencida") {
                    atualizarLinha(tagName, { situacao: "vencida", aprovada: false });
                    lote.vencidas.push(tagName);
                } else {
                    atualizarLinha(tagName, { situacao: "mudou", aprovada: false });
                    lote.mudaram.push(tagName);
                }
            } catch (error) {
                // A prévia continua valendo: dá para tentar aplicar de novo.
                console.error(`Erro ao aplicar o perfil de ${tagName}:`, error);
                const motivo = mensagemDeErro(error);
                atualizarLinha(tagName, { situacao: "previa", mensagem: `Não foi possível aplicar: ${motivo}` });
                lote.comErro.push({ tagName, motivo });
            }
        }

        setAgora(Date.now());
        setResultado(lote);
        setProgresso(null);
        if (lote.aplicadas.length > 0) setVersaoLista((versao) => versao + 1);
    }

    const quantidade = selecionadas.size;

    return (
        <Box sx={{ color: "text.primary", maxWidth: 1200 }}>
            <SectionTitle
                titulo="Treino do perfil: várias tags"
                subtitulo={`Cliente ${clienteId}. Prévias de várias tags com o mesmo período, em tabela; aplique só as aprovadas.`}
                icon={<ModelTrainingIcon />}
            />

            <Box sx={{ mb: 2 }}>
                <Button variant="outlined" size="small" component={RouterLink} to="/configuracao/treino-perfil">
                    Treinar uma tag (com gráfico)
                </Button>
            </Box>

            {treinoPerfilModoFake && (
                <Alert variant="outlined" severity="warning" sx={{ mb: 2, color: "text.primary" }}>
                    Modo de dados falsos: esta tela não chama a API; aplicar só muda a memória desta aba.
                </Alert>
            )}

            <Box sx={{ display: "flex", flexDirection: "column", gap: 2 }}>
                <Card sx={cartao}>
                    <CardContent>
                        <Titulo numero={1} texto="Tags" />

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
                        {naoEncontradas.length > 0 && (
                            <Alert variant="outlined" severity="warning" sx={{ mb: 1.5, color: "text.primary" }}>
                                {naoEncontradas.length === 1 ? "Esta tag não está" : "Estas tags não estão"} na lista do
                                treino (sem cadastro nem perfil): {naoEncontradas.map(tagCurta).join(", ")}.
                            </Alert>
                        )}
                        {tags && tags.length > 0 && (
                            <ListaTagsCadastro
                                tags={opcoes}
                                situacaoDe={() => "nova"}
                                selecionadas={selecionadas}
                                desabilitada={ocupado}
                                aoAlternar={alternar}
                                aoSelecionar={(nomes) => setSelecionadas((atual) => new Set([...atual, ...nomes]))}
                                aoLimpar={() => setSelecionadas(new Set())}
                                selosDe={selosDe}
                            />
                        )}
                    </CardContent>
                </Card>

                <Card sx={cartao}>
                    <CardContent>
                        <Titulo numero={2} texto="Período" />
                        <SeletorPeriodo
                            periodo={periodo}
                            periodoValidado={periodoValidado}
                            simulando={ocupado}
                            aoMudar={setPeriodo}
                            aoSimular={gerarSelecionadas}
                            textoBotao={
                                quantidade === 0
                                    ? "Gerar prévias"
                                    : `Gerar prévias de ${quantas(quantidade, "tag", "tags")}`
                            }
                            textoProcessando={progresso?.acao === "aplicar" ? "Aplicando…" : "Gerando as prévias…"}
                            botaoDesabilitado={quantidade === 0}
                        />
                        <Typography variant="body2" sx={{ mt: 1.5, color: "text.secondary" }}>
                            Para refazer só algumas tags com outro período (ex.: a TAG23), marque só elas e gere de
                            novo: as outras linhas da tabela ficam como estão.
                        </Typography>
                    </CardContent>
                </Card>

                {progresso && (
                    <Box>
                        <Typography sx={{ color: "text.secondary", mb: 1 }}>
                            {progresso.acao === "previa" ? "Gerando a prévia" : "Aplicando"} {progresso.feitas + 1} de{" "}
                            {progresso.total}: {tagCurta(progresso.atual)}
                        </Typography>
                        <LinearProgress
                            variant="determinate"
                            value={(progresso.feitas / progresso.total) * 100}
                            aria-label={progresso.acao === "previa" ? "Progresso das prévias" : "Progresso da aplicação"}
                        />
                    </Box>
                )}

                {linhas.length > 0 && (
                    <Card sx={cartao}>
                        <CardContent>
                            <Titulo numero={3} texto="Prévias e aplicar" />

                            <TabelaPreviasLote
                                linhas={linhas}
                                agora={agora}
                                desabilitada={ocupado}
                                descricaoDe={descricaoDe}
                                aoAprovar={(tagName, aprovada) => atualizarLinha(tagName, { aprovada })}
                                aoAprovarTodas={(aprovada) =>
                                    setLinhas((atual) =>
                                        atual.map((linha) =>
                                            podeAplicar(linha, Date.now()) ? { ...linha, aprovada } : linha
                                        )
                                    )
                                }
                                aoRefazer={(linha) => void gerar([linha])}
                            />

                            <Typography variant="caption" sx={{ display: "block", mt: 1, color: "text.secondary" }}>
                                Faixa aproximada (valor típico ± 3 × variação normal), em escala de engenharia. Cada
                                prévia vale 15 minutos; vencida, refaça.
                            </Typography>

                            <Box sx={{ display: "flex", alignItems: "center", gap: 1.5, flexWrap: "wrap", mt: 2 }}>
                                <Button
                                    variant="contained"
                                    disabled={!gravarPerfilPermitido || ocupado || aprovadas.length === 0}
                                    onClick={() => setConfirmando(true)}
                                >
                                    {aprovadas.length === 0
                                        ? "Aplicar aprovadas"
                                        : `Aplicar ${quantas(aprovadas.length, "aprovada", "aprovadas")}`}
                                </Button>
                                {paraRefazer.length > 0 && (
                                    <Button
                                        variant="outlined"
                                        disabled={ocupado}
                                        onClick={() => void gerar(paraRefazer)}
                                    >
                                        Refazer {quantas(paraRefazer.length, "prévia", "prévias")} (mesmo período)
                                    </Button>
                                )}
                            </Box>
                            {!gravarPerfilPermitido && <AvisoTrava trava={TRAVA_PERFIL} />}

                            {resultado && (
                                <Box sx={{ mt: 2 }}>
                                    <ResumoAplicacao resultado={resultado} />
                                </Box>
                            )}
                        </CardContent>
                    </Card>
                )}
            </Box>

            <ConfirmarAlteracaoDialog
                aberto={confirmando}
                titulo={`Aplicar o novo perfil em ${quantas(aprovadas.length, "tag", "tags")}?`}
                textoConfirmar="Sim, aplicar"
                processando={false}
                aoConfirmar={() => void aplicar()}
                aoCancelar={() => setConfirmando(false)}
                aviso="Isto muda a detecção destas tags a partir da próxima leitura."
            >
                <Box component="ul" sx={{ m: 0, pl: 2.5, maxHeight: 320, overflowY: "auto" }}>
                    {aprovadas.map((linha) => {
                        const { unidade } = descricaoDe(linha.tagName);
                        const { candidato, perfilAtual, avisos } = linha.simulacao ?? {};
                        return (
                            <li key={linha.tagName}>
                                <b>{tagCurta(linha.tagName)}</b>
                                {candidato &&
                                    `: normal entre ${faixaEmEngenharia(faixaNormal(candidato, linha.cortarEmZero), unidade)}`}
                                {perfilAtual
                                    ? ` (hoje: entre ${faixaEmEngenharia(faixaNormal(perfilAtual, linha.cortarEmZero), unidade)})`
                                    : " (primeiro perfil da tag)"}
                                {avisos && avisos.length > 0 && ` · ${quantas(avisos.length, "aviso", "avisos")}`}
                            </li>
                        );
                    })}
                </Box>
                <Typography variant="body2" sx={{ mt: 2, color: "text.secondary" }}>
                    Cada tag pode ser desfeita depois com &quot;Voltar ao anterior&quot;, no treino de uma tag.
                </Typography>
            </ConfirmarAlteracaoDialog>
        </Box>
    );
}

function ResumoAplicacao({ resultado }: { resultado: ResultadoAplicacao }) {
    const { aplicadas, vencidas, mudaram, comErro } = resultado;
    const falhas = vencidas.length + mudaram.length + comErro.length;

    return (
        <Alert
            variant="outlined"
            severity={falhas === 0 ? "success" : aplicadas.length === 0 ? "error" : "warning"}
            sx={{ color: "text.primary", "& .MuiAlert-message": { flexGrow: 1, minWidth: 0 } }}
        >
            <Typography sx={{ fontWeight: 600 }}>
                {aplicadas.length === 0
                    ? "Nenhum perfil aplicado."
                    : `${quantas(aplicadas.length, "perfil aplicado", "perfis aplicados")}. A detecção ${
                          aplicadas.length === 1 ? "desta tag" : "destas tags"
                      } usa o novo perfil a partir da próxima leitura.`}
            </Typography>
            <GrupoTags titulo="Aplicadas" nomes={aplicadas} />
            <GrupoTags titulo="Prévia vencida (refaça a prévia)" nomes={vencidas} />
            <GrupoTags titulo="O perfil mudou depois da prévia (refaça a prévia)" nomes={mudaram} />
            <GrupoTags
                titulo="Com erro"
                nomes={comErro.map((item) => item.tagName)}
                detalheDe={(indice) => `: ${comErro[indice].motivo}`}
            />
            {aplicadas.length > 0 && (
                <ProximoPasso
                    texto="Relacionar tags"
                    para="/configuracao/relacoes-tags"
                    detalhe="Abre Relações entre tags: ensinar à IA como uma tag acompanha as outras."
                />
            )}
        </Alert>
    );
}

export default TreinoLote;
