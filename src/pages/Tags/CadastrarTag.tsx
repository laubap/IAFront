import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
    Alert,
    Autocomplete,
    Box,
    Button,
    Card,
    CardContent,
    Chip,
    TextField,
} from "@mui/material";

import LocalOfferIcon from "@mui/icons-material/LocalOffer";
import AvisoTrava from "../../components/AvisoTrava/AvisoTrava";
import SectionTitle from "../../components/SectionTitle/SectionTitle";
import { cadastroTagModoFake, configurarTag, listarTagsCadastradas } from "../../services/cadastroTag";
import { mensagemDeErro } from "../../services/treinoPerfil";
import { useCliente } from "../../contexts/ClienteContext";
import type { BridgeTag } from "../../contexts/ClienteContext";
import { criarFiltroTags } from "../../utils/buscaTag";
import { descricaoComUnidade, tagComDescricao, tagCurta } from "../../utils/nomeTag";
import { criarTrava } from "../../utils/trava";

// VITE_PERMITIR_GRAVAR_CADASTRO=1: libera "Cadastrar tag", que grava a configuração na IAApi.
// Desligada por padrão, para não gravar por engano durante testes. No modo de dados falsos
// (VITE_CADASTRO_TAG_FAKE=1) fica liberado: nada vai para a API.
const gravarCadastroPermitido =
    cadastroTagModoFake || import.meta.env.VITE_PERMITIR_GRAVAR_CADASTRO === "1";
const TRAVA_CADASTRO = criarTrava(
    "Cadastro",
    "Cadastrar coloca a tag em monitoramento.",
    "VITE_PERMITIR_GRAVAR_CADASTRO"
);

// A busca olha o código, a descrição, a unidade e o apelido.
const filtrarTags = criarFiltroTags<BridgeTag>((tag) =>
    [tag.fullName, tag.descricao, tag.unidade, tag.apelido].join(" ")
);

// "TAG32 · Pressão de recalque (bar)"; sem descrição nem unidade no catálogo, só o código.
function rotuloTag(tag: BridgeTag) {
    return tagComDescricao(tag.fullName, tag);
}

// Cadastrar a tag só a configura (POST /api/tags/configurar, services/cadastroTag.ts). O treino vem depois, na tela
// Treino do perfil, escolhendo o período: ao terminar, a tela leva para lá com a tag escolhida.
function CadastrarTag() {
    const { clienteId, tags, carregandoTags } = useCliente();
    const navigate = useNavigate();

    // Tags já configuradas para este cliente (GET /api/tags), em maiúsculas. null = ainda não se sabe.
    const [cadastradas, setCadastradas] = useState<Set<string> | null>(null);
    const [erroCadastradas, setErroCadastradas] = useState(false);

    useEffect(() => {
        listarTagsCadastradas(clienteId)
            .then((nomes) => {
                setCadastradas(nomes);
                setErroCadastradas(false);
            })
            .catch((error) => {
                console.error("Erro ao buscar tags já cadastradas:", error);
                setErroCadastradas(true);
            });
    }, [clienteId]);

    const [tagName, setTagName] = useState("");

    const tagSelecionada = useMemo(
        () => tags.find((tag) => tag.fullName === tagName) ?? null,
        [tags, tagName]
    );

    function jaCadastrada(tag: BridgeTag) {
        return cadastradas?.has(tag.fullName.toUpperCase()) ?? false;
    }

    const [erro, setErro] = useState("");
    const [processando, setProcessando] = useState(false);

    async function cadastrarTag() {
        if (!tagName || !gravarCadastroPermitido) return;

        setProcessando(true);
        setErro("");

        try {
            await configurarTag(clienteId, tagName);

            navigate(`/configuracao/treino-perfil?tag=${encodeURIComponent(tagName)}`, {
                state: { tagCadastrada: tagName },
            });
        } catch (error) {
            console.error("Erro ao cadastrar a tag:", error);
            setErro(mensagemDeErro(error));
            setProcessando(false);
        }
    }

    return (
        <Box>
            <SectionTitle
                titulo="Cadastrar Tag IA"
                subtitulo="Cadastre uma tag para a IA Marrari monitorar. Em seguida, treine a tag escolhendo o período."
                icon={<LocalOfferIcon />}
            />

            <Card sx={{ backgroundColor: "#1F2937", borderRadius: 3, maxWidth: 700 }}>
                <CardContent>
                    {cadastroTagModoFake && (
                        <Alert variant="outlined" severity="warning" sx={{ mb: 3, color: "text.primary" }}>
                            Modo de dados falsos: esta tela não chama a API; cadastrar só muda a memória desta aba.
                        </Alert>
                    )}

                    <TextField fullWidth label="Cliente" value={clienteId} disabled sx={{ mb: 3 }} />

                    {erroCadastradas && (
                        <Alert severity="error" sx={{ mb: 3 }}>
                            Não foi possível verificar quais tags já estão cadastradas. Recarregue a
                            página antes de cadastrar.
                        </Alert>
                    )}

                    <Autocomplete
                        options={tags}
                        value={tagSelecionada}
                        onChange={(_, tag) => setTagName(tag?.fullName ?? "")}
                        filterOptions={filtrarTags}
                        getOptionLabel={rotuloTag}
                        getOptionKey={(tag) => tag.fullName}
                        getOptionDisabled={jaCadastrada}
                        isOptionEqualToValue={(opcao, valor) => opcao.fullName === valor.fullName}
                        loading={carregandoTags || cadastradas === null}
                        disabled={processando || cadastradas === null}
                        loadingText="Carregando tags..."
                        noOptionsText="Nenhuma tag encontrada"
                        renderOption={(props, tag) => {
                            const { key, ...demais } = props;
                            const descricao = descricaoComUnidade(tag);

                            return (
                                <li key={key} {...demais}>
                                    <Box sx={{ flexGrow: 1 }}>
                                        <Box component="span" sx={{ fontWeight: 600 }}>
                                            {tagCurta(tag.fullName)}
                                        </Box>
                                        {descricao && (
                                            <Box component="span" sx={{ color: "text.secondary" }}>
                                                {" "}
                                                · {descricao}
                                            </Box>
                                        )}
                                    </Box>

                                    {jaCadastrada(tag) && (
                                        <Chip size="small" label="já cadastrada" sx={{ ml: 1 }} />
                                    )}
                                </li>
                            );
                        }}
                        renderInput={(params) => (
                            <TextField
                                {...params}
                                label="Tag"
                                placeholder="Digite o código, a descrição ou a unidade"
                            />
                        )}
                        sx={{ mb: 3 }}
                    />

                    <Button
                        variant="contained"
                        onClick={cadastrarTag}
                        disabled={!gravarCadastroPermitido || !tagName || processando}
                    >
                        {processando ? "Cadastrando..." : "Cadastrar tag"}
                    </Button>

                    {!gravarCadastroPermitido && <AvisoTrava trava={TRAVA_CADASTRO} />}

                    {erro && (
                        <Alert variant="outlined" severity="error" sx={{ mt: 3, color: "text.primary" }}>
                            Não foi possível cadastrar a tag: {erro}
                        </Alert>
                    )}
                </CardContent>
            </Card>
        </Box>
    );
}

export default CadastrarTag;
