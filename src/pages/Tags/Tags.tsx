import { Fragment, useEffect, useState } from "react";
import {
    Box,
    Button,
    Card,
    CardContent,
    Chip,
    Collapse,
    IconButton,
    Alert,
    Checkbox,
    FormControlLabel,
    Snackbar,
    Switch,
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableRow,
    Typography,
} from "@mui/material";

import KeyboardArrowDownIcon from "@mui/icons-material/KeyboardArrowDown";
import KeyboardArrowUpIcon from "@mui/icons-material/KeyboardArrowUp";
import LocalOfferIcon from "@mui/icons-material/LocalOffer";
import MemoryIcon from "@mui/icons-material/Memory";
import PrecisionManufacturingIcon from "@mui/icons-material/PrecisionManufacturing";
import AccountTreeIcon from "@mui/icons-material/AccountTree";
import PsychologyIcon from "@mui/icons-material/Psychology";
import BuildIcon from "@mui/icons-material/Build";
import WarningAmberIcon from "@mui/icons-material/WarningAmber";
import AddIcon from "@mui/icons-material/Add";
import EditNoteIcon from "@mui/icons-material/EditNote";
import RuleIcon from "@mui/icons-material/Rule";

import { useNavigate } from "react-router-dom";

import SectionTitle from "../../components/SectionTitle/SectionTitle";
import TagContextoDialog from "../../components/TagContextoDialog/TagContextoDialog";
import TagTrendChart from "../../components/TagTrendChart/TagTrendChart";
import { api } from "../../services/api";
import { useCliente } from "../../contexts/ClienteContext";
import RegrasTag from "../../components/RegrasTag/RegrasTag";
import {
    listarConfiguracoesTags,
    listarRegrasTags,
    listarTagsVisaoCliente,
    montarListaTags,
    regrasTagsModoFake,
    STATUS_AGUARDANDO_TREINO,
    STATUS_DESATIVADA,
} from "../../services/regrasTags";
import type { RegrasDaTag, TagDaLista, TagVisaoCliente } from "../../services/regrasTags";
import { cadastroTagModoFake, configurarTag, gravarCadastroPermitido, TRAVA_CADASTRO } from "../../services/cadastroTag";
import AvisoTrava from "../../components/AvisoTrava/AvisoTrava";
import ConfirmarAlteracaoDialog from "../Configuracao/TreinoPerfil/ConfirmarAlteracaoDialog";
import RemoverTagsDialog from "./RemoverTagsDialog";
import type { TagIaConfig } from "../../services/treinoPerfil";
import MensagemIA from "../../components/MensagemIA/MensagemIA";
import NomeTag from "../../components/NomeTag/NomeTag";
import { separarMensagem } from "../../utils/mensagemIA";
import { descricaoParaMostrar, tagComDescricao, tagCurta } from "../../utils/nomeTag";
import { formatarValor } from "../../utils/numero";
import { mensagemDeErro } from "../../services/treinoPerfil";
import Ajuda from "../Configuracao/TreinoPerfil/Ajuda";

const AJUDA_REGRAS =
    "Regras cadastradas para esta tag, só para consulta. \"Cadastrada, desligada\": a regra existe, " +
    "mas está desligada para o cliente e não gera alerta.";


interface TendenciaTag {
    tagName: string;
    horas: number;
    valorAtual: number;
    valorInicial: number;
    variacaoPercentual: number;
    tendencia: string;
    faixaEsperadaMin: number | null;
    faixaEsperadaMax: number | null;
    interpretacao: string;
    historico: {
        dataHora: string;
        valor: number;
    }[];
}

// Dados de exemplo só na lista ou só no cadastro: remover gravaria na API real uma tag que é de exemplo.
const modoMisturado = regrasTagsModoFake !== cadastroTagModoFake;
const TRAVA_REMOVER = modoMisturado
    ? {
          texto: "Remover desativado: dados de exemplo misturados com os reais",
          dica: "Ligue VITE_REGRAS_TAGS_FAKE e VITE_CADASTRO_TAG_FAKE juntas, ou nenhuma das duas.",
      }
    : TRAVA_CADASTRO;
const removerPermitido = gravarCadastroPermitido && !modoMisturado;

const COLUNAS = 9;

// Tendências guardadas por cliente + tag (o mesmo nome pode existir em dois clientes).
function chaveTag(tag: TagVisaoCliente) {
    return `${tag.clienteId}|${tag.tagName}`;
}

function Tags() {
    // null = ainda não se sabe (sem isto, toda tag cadastrada pareceria sem treino enquanto a lista carrega).
    const [tags, setTags] = useState<TagVisaoCliente[] | null>(null);
    const [erroTags, setErroTags] = useState<string | null>(null);
    const [configuracoes, setConfiguracoes] = useState<TagIaConfig[] | null>(null);
    const [erroConfiguracoes, setErroConfiguracoes] = useState<string | null>(null);
    const [tagAberta, setTagAberta] = useState<number | null>(null);
    const [dialogAberto, setDialogAberto] = useState(false);
    const [tagSelecionada, setTagSelecionada] = useState<TagVisaoCliente | null>(null);
    const [tendencias, setTendencias] = useState<Record<string, TendenciaTag>>({});
    const [carregandoTendencia, setCarregandoTendencia] = useState<string | null>(null);
    const [versaoLista, setVersaoLista] = useState(0);
    const [avisoContexto, setAvisoContexto] = useState<string | null>(null);

    const [mostrarDesativadas, setMostrarDesativadas] = useState(false);
    // Nomes marcados para remover (só tags ativas).
    const [marcadas, setMarcadas] = useState<ReadonlySet<string>>(new Set());
    const [aRemover, setARemover] = useState<TagIaConfig[] | null>(null);
    const [aReativar, setAReativar] = useState<TagIaConfig | null>(null);
    const [reativando, setReativando] = useState(false);
    const [erroReativar, setErroReativar] = useState<string | null>(null);

    const navigate = useNavigate();
    const { clienteId, dadosDaTag } = useCliente();

    // Regras de todas as tags do cliente (só leitura), por nome da tag em maiúsculas.
    const [regras, setRegras] = useState<Map<string, RegrasDaTag> | null>(null);
    const [erroRegras, setErroRegras] = useState<string | null>(null);

    useEffect(() => {
        let ativo = true;

        listarRegrasTags(clienteId)
            .then((lista) => {
                if (ativo) setRegras(new Map(lista.map((item) => [item.tagName.toUpperCase(), item])));
            })
            .catch((error) => {
                console.error("Erro ao ler as regras das tags:", error);
                if (ativo) setErroRegras(mensagemDeErro(error));
            });

        return () => {
            ativo = false;
        };
    }, [clienteId]);

    function unidadeDe(tagName: string) {
        return dadosDaTag(tagName)?.unidade || undefined;
    }

    useEffect(() => {
        listarTagsVisaoCliente(clienteId)
            .then((lista) => {
                setTags(lista);
                setErroTags(null);
            })
            .catch((error) => {
                console.error("Erro ao buscar tags:", error);
                setErroTags(mensagemDeErro(error));
            });

        listarConfiguracoesTags(clienteId)
            .then((lista) => {
                setConfiguracoes(lista);
                setErroConfiguracoes(null);
            })
            .catch((error) => {
                console.error("Erro ao buscar as tags cadastradas:", error);
                setErroConfiguracoes(mensagemDeErro(error));
            });
    }, [clienteId, versaoLista]);

    const carregando = (tags === null && !erroTags) || (configuracoes === null && !erroConfiguracoes);

    // As duas rotas devolvem todos os clientes: fica só o do useCliente(). Enquanto o cadastro carrega, nada: uma
    // tag desativada apareceria na lista principal.
    const tagsDoCliente = (tags && !carregando ? montarListaTags(tags, configuracoes) : []).filter(
        (tag) => tag.clienteId.toUpperCase() === clienteId.toUpperCase()
    );
    const desativada = (tag: TagDaLista) => tag.configuracao?.iaAtiva === false;
    const quantidadeDesativadas = tagsDoCliente.filter(desativada).length;
    const ativas = tagsDoCliente.filter((tag) => !desativada(tag));
    const tagsMostradas = mostrarDesativadas ? [...ativas, ...tagsDoCliente.filter(desativada)] : ativas;

    const removiveis = ativas.flatMap((tag) => (tag.configuracao ? [tag.configuracao] : []));
    const marcadasNaLista = removiveis.filter((config) => marcadas.has(config.tagName));

    function alternarMarca(tagName: string) {
        setMarcadas((atual) => {
            const nova = new Set(atual);
            if (!nova.delete(tagName)) nova.add(tagName);
            return nova;
        });
    }

    async function reativar() {
        if (!aReativar || !removerPermitido) return;

        setReativando(true);
        setErroReativar(null);
        try {
            await configurarTag(aReativar.clienteId, aReativar.tagName, true);
            setAvisoContexto(`Tag ${tagComDescricao(aReativar.tagName, dadosDe(aReativar.tagName))} reativada.`);
            setAReativar(null);
            setVersaoLista((versao) => versao + 1);
        } catch (error) {
            console.error("Erro ao reativar a tag:", error);
            setErroReativar(mensagemDeErro(error));
        } finally {
            setReativando(false);
        }
    }

    // Descrição do contexto da tag, quando houver; senão a do catálogo.
    function dadosDe(tagName: string) {
        const doCatalogo = dadosDaTag(tagName);
        const doContexto = tagsDoCliente.find((tag) => tag.tagName.toUpperCase() === tagName.toUpperCase())?.descricao;
        return { descricao: doContexto || doCatalogo?.descricao, unidade: doCatalogo?.unidade };
    }

    function formatarData(data: string | null) {
        if (!data) return "-";
        return new Date(data).toLocaleString("pt-BR");
    }

    function formatarNumero(valor: number | null | undefined) {
        if (valor === null || valor === undefined) return "-";
        return Number(valor).toFixed(2);
    }

    function alternarTag(tag: TagVisaoCliente) {
        setTagAberta((atual) => (atual === tag.id ? null : tag.id));

        const chave = chaveTag(tag);

        if (!tendencias[chave]) {
            setCarregandoTendencia(chave);

            api.get(
                `/tags/tendencia/${encodeURIComponent(tag.clienteId)}/${encodeURIComponent(tag.tagName)}?horas=6`
            )
                .then((response) => {
                    setTendencias((atual) => ({
                        ...atual,
                        [chave]: response.data,
                    }));
                })
                .catch((error) => {
                    console.error("Erro ao buscar tendência da tag:", error);
                })
                .finally(() => {
                    setCarregandoTendencia(null);
                });
        }
    }

    function abrirContexto(tag: TagVisaoCliente) {
        setTagSelecionada(tag);
        setDialogAberto(true);
    }

    function corStatus(status: string) {
        const valor = status?.toLowerCase();

        if (valor === "normal") return "success";
        if (valor === "sem_analise") return "warning";
        if (valor === "anomala" || valor === "anômala") return "error";
        if (valor === STATUS_AGUARDANDO_TREINO) return "info";

        return "default";
    }

    function textoStatus(status: string) {
        const valor = status?.toLowerCase();

        if (valor === "normal") return "Normal";
        if (valor === "sem_analise") return "Sem análise";
        if (valor === "anomala" || valor === "anômala") return "Anômala";
        if (valor === STATUS_AGUARDANDO_TREINO) return "Aguardando treino";
        if (valor === STATUS_DESATIVADA) return "Desativada";

        return status;
    }

    function botaoDaLinha(tag: TagDaLista) {
        const { configuracao } = tag;
        if (configuracao === undefined) return null;
        if (configuracao === null) {
            return (
                <Typography variant="caption" color="text.secondary">
                    não cadastrada
                </Typography>
            );
        }

        return configuracao.iaAtiva ? (
            <Button size="small" color="error" disabled={!removerPermitido} onClick={() => setARemover([configuracao])}>
                Remover
            </Button>
        ) : (
            <Button size="small" disabled={!removerPermitido} onClick={() => setAReativar(configuracao)}>
                Reativar
            </Button>
        );
    }

    function textoMonitoramento(tag: TagVisaoCliente) {
        if (!tag.monitoramentoIa) return "Inativo";
        return tag.perfilTreinado ? "Ativo" : "Começa depois do treino";
    }

    function transformarEmLista(valor: string[] | string | null) {
        if (!valor) return [];

        if (Array.isArray(valor)) {
            return valor.map((item) => String(item).trim()).filter(Boolean);
        }

        try {
            const convertido = JSON.parse(valor);

            if (Array.isArray(convertido)) {
                return convertido.map((item) => String(item).trim()).filter(Boolean);
            }
        } catch {
            return valor
                .split(";")
                .map((item) => item.trim())
                .filter(Boolean);
        }

        return [];
    }

    return (
        <Box>
            <Box
                sx={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    mb: 3,
                    flexWrap: "wrap",
                    gap: 2,
                }}
            >
                <SectionTitle
                    titulo="Tags"
                    subtitulo="Tags monitoradas pela IA Marrari. Clique em uma tag para visualizar o diagnóstico."
                    icon={<LocalOfferIcon />}
                />

                <Button
                    variant="contained"
                    startIcon={<AddIcon />}
                    onClick={() => navigate("/tags/cadastrar")}
                    sx={{
                        height: 45,
                        borderRadius: 2,
                        textTransform: "none",
                        fontWeight: 600,
                    }}
                >
                    Adicionar Tag ao Monitoramento
                </Button>
            </Box>

            <Card sx={{ backgroundColor: "#1F2937", borderRadius: 3 }}>
                <CardContent>
                    {erroTags && (
                        <Alert variant="outlined" severity="error" sx={{ mb: 2, color: "text.primary" }}>
                            Não foi possível ler a lista de tags: {erroTags}
                        </Alert>
                    )}
                    {erroConfiguracoes && (
                        <Alert variant="outlined" severity="warning" sx={{ mb: 2, color: "text.primary" }}>
                            Não foi possível ler as tags cadastradas, então as que aguardam treino não aparecem:{" "}
                            {erroConfiguracoes}
                        </Alert>
                    )}

                    <Box sx={{ display: "flex", alignItems: "center", gap: 2, flexWrap: "wrap", mb: 1 }}>
                        <Button
                            variant="outlined"
                            color="error"
                            size="small"
                            disabled={!removerPermitido || marcadasNaLista.length === 0}
                            onClick={() => setARemover(marcadasNaLista)}
                        >
                            {marcadasNaLista.length === 0
                                ? "Remover selecionadas"
                                : `Remover ${marcadasNaLista.length} ${marcadasNaLista.length === 1 ? "tag" : "tags"}`}
                        </Button>
                        {!removerPermitido && <AvisoTrava trava={TRAVA_REMOVER} />}
                        <FormControlLabel
                            sx={{ ml: "auto", mr: 0 }}
                            control={
                                <Switch
                                    size="small"
                                    checked={mostrarDesativadas}
                                    disabled={quantidadeDesativadas === 0}
                                    onChange={(_, ligado) => setMostrarDesativadas(ligado)}
                                />
                            }
                            label={`Mostrar desativadas (${quantidadeDesativadas})`}
                        />
                    </Box>

                    <Table>
                        <TableHead>
                            <TableRow>
                                <TableCell padding="checkbox">
                                    <Checkbox
                                        size="small"
                                        disabled={!removerPermitido || removiveis.length === 0}
                                        checked={removiveis.length > 0 && marcadasNaLista.length === removiveis.length}
                                        indeterminate={
                                            marcadasNaLista.length > 0 && marcadasNaLista.length < removiveis.length
                                        }
                                        onChange={(_, marcar) =>
                                            setMarcadas(new Set(marcar ? removiveis.map((config) => config.tagName) : []))
                                        }
                                        slotProps={{ input: { "aria-label": "Selecionar todas" } }}
                                    />
                                </TableCell>
                                <TableCell />
                                <TableCell>Tag</TableCell>
                                <TableCell>Status</TableCell>
                                <TableCell>Último valor</TableCell>
                                <TableCell>Equipamento</TableCell>
                                <TableCell>Processo</TableCell>
                                <TableCell>Última análise</TableCell>
                                <TableCell />
                            </TableRow>
                        </TableHead>

                        <TableBody>
                            {tagsMostradas.map((tag) => {
                                const impactos = transformarEmLista(tag.impactos);
                                const acoes = transformarEmLista(tag.acoesRecomendadas);
                                // Mensagem com "Ações recomendadas" (regra confirmada): as ações já aparecem
                                // no Diagnóstico da IA, então a caixa de ações do contexto some nesta linha.
                                const acoesNaMensagem = separarMensagem(tag.mensagemIA ?? "").acoes.length > 0;
                                const tendencia = tendencias[chaveTag(tag)];

                                return (
                                    <Fragment key={tag.id}>
                                        <TableRow hover>
                                            <TableCell padding="checkbox">
                                                {tag.configuracao?.iaAtiva && (
                                                    <Checkbox
                                                        size="small"
                                                        disabled={!removerPermitido}
                                                        checked={marcadas.has(tag.configuracao.tagName)}
                                                        onChange={() => alternarMarca(tag.configuracao?.tagName ?? "")}
                                                        slotProps={{
                                                            input: { "aria-label": `Selecionar ${tagCurta(tag.tagName)}` },
                                                        }}
                                                    />
                                                )}
                                            </TableCell>

                                            <TableCell width={48}>
                                                <IconButton
                                                    size="small"
                                                    onClick={() => alternarTag(tag)}
                                                >
                                                    {tagAberta === tag.id ? (
                                                        <KeyboardArrowUpIcon />
                                                    ) : (
                                                        <KeyboardArrowDownIcon />
                                                    )}
                                                </IconButton>
                                            </TableCell>

                                            <TableCell>
                                                <Typography sx={{ fontWeight: 700 }}>
                                                    <NomeTag tag={tag.tagName} semDescricao />
                                                </Typography>
                                                <Typography color="text.secondary" sx={{ fontSize: 13 }}>
                                                    {descricaoParaMostrar(dadosDe(tag.tagName)) || tag.clienteId}
                                                </Typography>
                                            </TableCell>

                                            <TableCell>
                                                <Chip
                                                    label={textoStatus(tag.status)}
                                                    color={corStatus(tag.status)}
                                                    size="small"
                                                />
                                            </TableCell>

                                            <TableCell>{tag.ultimoValor ?? "-"}</TableCell>
                                            <TableCell>{tag.equipamento ?? "-"}</TableCell>
                                            <TableCell>{tag.processo ?? "-"}</TableCell>
                                            <TableCell>{formatarData(tag.ultimaAnalise)}</TableCell>
                                            <TableCell align="right">{botaoDaLinha(tag)}</TableCell>
                                        </TableRow>

                                        <TableRow>
                                            <TableCell colSpan={COLUNAS} sx={{ py: 0, borderBottom: 0 }}>
                                                <Collapse
                                                    in={tagAberta === tag.id}
                                                    timeout="auto"
                                                    unmountOnExit
                                                >
                                                    <Box
                                                        sx={{
                                                            p: 3,
                                                            backgroundColor: "#111827",
                                                            borderRadius: 2,
                                                        }}
                                                    >
                                                        <Box
                                                            sx={{
                                                                display: "grid",
                                                                gridTemplateColumns: {
                                                                    xs: "minmax(0, 1fr)",
                                                                    md: "repeat(2, minmax(0, 1fr))",
                                                                },
                                                                gap: 2,
                                                            }}
                                                        >
                                                            <Box sx={detailBoxStyle}>
                                                                <Box sx={detailTitleStyle}>
                                                                    <MemoryIcon fontSize="small" />
                                                                    Status da Tag
                                                                </Box>

                                                                <Chip
                                                                    label={textoStatus(tag.status)}
                                                                    color={corStatus(tag.status)}
                                                                    size="small"
                                                                    sx={{ mb: 1 }}
                                                                />

                                                                <Typography color="text.secondary">
                                                                    Último valor: {tag.ultimoValor ?? "-"}
                                                                </Typography>

                                                                <Typography color="text.secondary">
                                                                    Última análise: {formatarData(tag.ultimaAnalise)}
                                                                </Typography>
                                                            </Box>

                                                            {tag.perfilTreinado && (
                                                                <Box sx={detailBoxStyle}>
                                                                    <Box sx={detailTitleStyle}>
                                                                        <PrecisionManufacturingIcon fontSize="small" />
                                                                        Equipamento
                                                                    </Box>

                                                                    <Typography color="text.secondary">
                                                                        {tag.equipamento ?? "Nenhum equipamento vinculado."}
                                                                    </Typography>

                                                                    <Box sx={detailTitleStyleWithMargin}>
                                                                        <AccountTreeIcon fontSize="small" />
                                                                        Processo
                                                                    </Box>

                                                                    <Typography color="text.secondary">
                                                                        {tag.processo ?? "Nenhum processo vinculado."}
                                                                    </Typography>
                                                                </Box>
                                                            )}

                                                            <Box sx={detailBoxStyle}>
                                                                <Box sx={detailTitleStyle}>
                                                                    <PsychologyIcon fontSize="small" />
                                                                    Diagnóstico da IA
                                                                </Box>

                                                                <MensagemIA mensagem={tag.mensagemIA} clienteId={tag.clienteId} />
                                                            </Box>

                                                            <Box sx={detailBoxStyle}>
                                                                <Box sx={detailTitleStyle}>
                                                                    📈 Tendência recente
                                                                </Box>

                                                                {carregandoTendencia === chaveTag(tag) ? (
                                                                    <Typography color="text.secondary">
                                                                        Carregando tendência da tag...
                                                                    </Typography>
                                                                ) : !tendencia ? (
                                                                    <Typography color="text.secondary">
                                                                        Nenhuma tendência disponível para esta tag.
                                                                    </Typography>
                                                                ) : (
                                                                    <>
                                                                        <TagTrendChart
                                                                            historico={tendencia.historico}
                                                                            faixaEsperadaMin={tendencia.faixaEsperadaMin}
                                                                            faixaEsperadaMax={tendencia.faixaEsperadaMax}
                                                                        />

                                                                        <Typography sx={{ mt: 2 }}>
                                                                            <strong>Valor atual:</strong>{" "}
                                                                            {formatarValor(tendencia.valorAtual)}
                                                                        </Typography>

                                                                        <Typography>
                                                                            <strong>Tendência:</strong>{" "}
                                                                            {tendencia.tendencia}
                                                                        </Typography>

                                                                        <Typography>
                                                                            <strong>Variação:</strong>{" "}
                                                                            {formatarNumero(tendencia.variacaoPercentual)}%
                                                                        </Typography>

                                                                        <Typography color="text.secondary" sx={{ mt: 1 }}>
                                                                            {tendencia.interpretacao}
                                                                        </Typography>
                                                                    </>
                                                                )}
                                                            </Box>

                                                            {tag.perfilTreinado && (
                                                                <Box sx={detailBoxStyle}>
                                                                    <Box sx={detailTitleStyle}>
                                                                        <WarningAmberIcon fontSize="small" />
                                                                        Impactos possíveis
                                                                    </Box>

                                                                    {impactos.length === 0 ? (
                                                                        <Typography color="text.secondary">
                                                                            Nenhum impacto cadastrado para esta tag.
                                                                        </Typography>
                                                                    ) : (
                                                                        <Box sx={{ display: "flex", flexDirection: "column", gap: 1 }}>
                                                                            {impactos.map((impacto) => (
                                                                                <Typography key={impacto} color="text.secondary">
                                                                                    • {impacto}
                                                                                </Typography>
                                                                            ))}
                                                                        </Box>
                                                                    )}
                                                                </Box>
                                                            )}

                                                            {tag.perfilTreinado && !acoesNaMensagem && (
                                                                <Box sx={detailBoxStyle}>
                                                                    <Box sx={detailTitleStyle}>
                                                                        <BuildIcon fontSize="small" />
                                                                        Ações recomendadas
                                                                    </Box>

                                                                    {acoes.length === 0 ? (
                                                                        <Typography color="text.secondary">
                                                                            Nenhuma ação recomendada cadastrada.
                                                                        </Typography>
                                                                    ) : (
                                                                        <Box sx={{ display: "flex", flexDirection: "column", gap: 1 }}>
                                                                            {acoes.map((acao) => (
                                                                                <Typography key={acao} color="text.secondary">
                                                                                    • {acao}
                                                                                </Typography>
                                                                            ))}
                                                                        </Box>
                                                                    )}
                                                                </Box>
                                                            )}

                                                            <Box sx={detailBoxStyle}>
                                                                <Box sx={detailTitleStyle}>
                                                                    <MemoryIcon fontSize="small" />
                                                                    Monitoramento IA
                                                                </Box>

                                                                <Typography color="text.secondary">
                                                                    Perfil treinado: {tag.perfilTreinado ? "Sim" : "Não"}
                                                                </Typography>

                                                                <Typography color="text.secondary">
                                                                    Monitoramento IA: {textoMonitoramento(tag)}
                                                                </Typography>

                                                                <Typography color="text.secondary">
                                                                    {tag.perfilTreinado
                                                                        ? `Criticidade: ${tag.criticidade ?? "não informada"}`
                                                                        : "Equipamento, processo e contexto aparecem aqui depois do treino."}
                                                                </Typography>

                                                                <Button
                                                                    variant="contained"
                                                                    startIcon={<EditNoteIcon />}
                                                                    sx={{ mt: 2 }}
                                                                    onClick={() => abrirContexto(tag)}
                                                                >
                                                                    Adicionar / Editar Contexto
                                                                </Button>
                                                            </Box>

                                                            {/* Sem a caixa de ações sobram 7 caixas (sem treino, 5): esta, a última, ocupa
                                                                as duas colunas para não deixar buraco à direita. */}
                                                            <Box
                                                                sx={{
                                                                    ...detailBoxStyle,
                                                                    ...((acoesNaMensagem || !tag.perfilTreinado) && { gridColumn: { md: "1 / -1" } }),
                                                                }}
                                                            >
                                                                <Box sx={detailTitleStyle}>
                                                                    <RuleIcon fontSize="small" />
                                                                    Regras desta tag
                                                                    <Ajuda texto={AJUDA_REGRAS} />
                                                                </Box>

                                                                <RegrasTag
                                                                    regras={regras?.get(tag.tagName.toUpperCase())}
                                                                    carregando={regras === null && erroRegras === null}
                                                                    erro={erroRegras}
                                                                    unidade={unidadeDe(tag.tagName)}
                                                                    dadosDe={dadosDe}
                                                                />
                                                            </Box>
                                                        </Box>
                                                    </Box>
                                                </Collapse>
                                            </TableCell>
                                        </TableRow>
                                    </Fragment>
                                );
                            })}
                        </TableBody>
                    </Table>

                    {tagsMostradas.length === 0 && !erroTags && (
                        <Typography color="text.secondary" sx={{ mt: 3 }}>
                            {carregando ? "Carregando tags..." : "Nenhuma tag encontrada."}
                        </Typography>
                    )}
                </CardContent>
            </Card>

            {tagSelecionada && (
                <TagContextoDialog
                    open={dialogAberto}
                    onClose={() => setDialogAberto(false)}
                    clienteId={tagSelecionada.clienteId}
                    tagName={tagSelecionada.tagName}
                    onSuccess={() => {
                        setDialogAberto(false);
                        setAvisoContexto(`Contexto da tag ${tagComDescricao(tagSelecionada.tagName, dadosDe(tagSelecionada.tagName))} salvo.`);
                        setVersaoLista((versao) => versao + 1);
                    }}
                />
            )}

            {aRemover && (
                <RemoverTagsDialog
                    tags={aRemover}
                    aoFechar={(mudou) => {
                        setARemover(null);
                        if (!mudou) return;
                        setMarcadas(new Set());
                        setVersaoLista((versao) => versao + 1);
                    }}
                />
            )}

            <ConfirmarAlteracaoDialog
                aberto={aReativar !== null}
                titulo="Reativar tag"
                textoConfirmar="Reativar"
                processando={reativando}
                aviso="A IA volta a avaliar a tag no próximo ciclo (cerca de 1 minuto), se ela já tem treino."
                aoConfirmar={() => void reativar()}
                aoCancelar={() => {
                    setAReativar(null);
                    setErroReativar(null);
                }}
            >
                {aReativar && <NomeTag tag={aReativar.tagName} />}
                {erroReativar && (
                    <Alert variant="outlined" severity="error" sx={{ mt: 2, color: "text.primary" }}>
                        Não foi possível reativar: {erroReativar}
                    </Alert>
                )}
            </ConfirmarAlteracaoDialog>

            <Snackbar
                open={avisoContexto !== null}
                autoHideDuration={5000}
                onClose={() => setAvisoContexto(null)}
                anchorOrigin={{ vertical: "bottom", horizontal: "center" }}
            >
                <Alert severity="success" variant="filled" onClose={() => setAvisoContexto(null)}>
                    {avisoContexto}
                </Alert>
            </Snackbar>
        </Box>
    );
}

const detailBoxStyle = {
    backgroundColor: "#1F2937",
    border: "1px solid #374151",
    borderRadius: 2,
    p: 2,
};

const detailTitleStyle = {
    display: "flex",
    alignItems: "center",
    gap: 1,
    fontWeight: 700,
    mb: 1,
    color: "#E5E7EB",
};

const detailTitleStyleWithMargin = {
    ...detailTitleStyle,
    mt: 2,
};

export default Tags;