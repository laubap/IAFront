import { useEffect, useMemo, useState } from "react";
import {
    Alert,
    Autocomplete,
    Box,
    Button,
    Card,
    CardContent,
    Chip,
    Dialog,
    DialogActions,
    DialogContent,
    DialogTitle,
    TextField,
    Typography,
    createFilterOptions,
} from "@mui/material";

import LocalOfferIcon from "@mui/icons-material/LocalOffer";
import SectionTitle from "../../components/SectionTitle/SectionTitle";
import { api } from "../../services/api";
import { useCliente } from "../../contexts/ClienteContext";
import type { BridgeTag } from "../../contexts/ClienteContext";
import TagContextoDialog from "../../components/TagContextoDialog/TagContextoDialog";

interface TagIaConfig {
    clienteId: string;
    tagName: string;
}

// O catálogo do Bridge tem milhares de tags: mostra no máximo 100 por vez; o resto, pela busca.
const filtrarTags = createFilterOptions<BridgeTag>({ limit: 100 });

function rotuloTag(tag: BridgeTag) {
    return tag.descricao ? `${tag.fullName} — ${tag.descricao}` : tag.fullName;
}

function CadastrarTag() {
    const { clienteId, tags, carregandoTags } = useCliente();

    // Tags já configuradas para este cliente (GET /api/tags). null = ainda não se sabe.
    // Cadastrar de novo retreinaria o perfil e mudaria a detecção, por isso ficam desabilitadas.
    const [cadastradas, setCadastradas] = useState<Set<string> | null>(null);
    const [erroCadastradas, setErroCadastradas] = useState(false);
    const [versaoCadastradas, setVersaoCadastradas] = useState(0);

    useEffect(() => {
        api.get<TagIaConfig[]>("/tags")
            .then((response) => {
                setCadastradas(
                    new Set(
                        response.data
                            .filter((config) => config.clienteId === clienteId)
                            .map((config) => config.tagName.toUpperCase())
                    )
                );
                setErroCadastradas(false);
            })
            .catch((error) => {
                console.error("Erro ao buscar tags já cadastradas:", error);
                setErroCadastradas(true);
            });
    }, [clienteId, versaoCadastradas]);

    const [tagName, setTagName] = useState("");

    const tagSelecionada = useMemo(
        () => tags.find((tag) => tag.fullName === tagName) ?? null,
        [tags, tagName]
    );

    function jaCadastrada(tag: BridgeTag) {
        return cadastradas?.has(tag.fullName.toUpperCase()) ?? false;
    }
    const [mensagem, setMensagem] = useState("");
    const [processando, setProcessando] = useState(false);

    const [dialogSucesso, setDialogSucesso] = useState(false);
    const [dialogContexto, setDialogContexto] = useState(false);
    const [tagRecemCadastrada, setTagRecemCadastrada] = useState("");
    const [dialogContextoSalvo, setDialogContextoSalvo] = useState(false);

    async function cadastrarETreinarTag() {
        try {
            setProcessando(true);
            setMensagem("Configurando tag para IA...");

            await api.post("/tags/configurar", {
                clienteId,
                tagName,
                iaAtiva: true,
            });

            setMensagem("Tag configurada. Treinando perfil...");

            await api.post("/tags/treinar-perfil", {
                clienteId,
                tagName,
            });

            setMensagem("Perfil treinado. Executando análise inicial...");

            await api.post("/anomalias/tag/valor-atual", {
                clienteId,
                tagName,
            });

            setTagRecemCadastrada(tagName);
            setVersaoCadastradas((versao) => versao + 1);
            setMensagem("");
            setDialogSucesso(true);
            setTagName("");
        } catch (error: any) {
            console.error(error);

            const erroApi =
                error?.response?.data?.erro ||
                error?.response?.data?.detalhe ||
                error?.response?.data?.title ||
                error?.response?.data ||
                error?.message ||
                "Erro ao cadastrar, treinar ou analisar a tag.";

            const erroTexto = String(erroApi);

            if (erroTexto.includes("Histórico insuficiente")) {
                setMensagem(
                    "Tag cadastrada para monitoramento, mas ainda não há histórico suficiente para treinar a IA. Isso pode acontecer quando a tag não possui leituras suficientes no histórico ou quando os dados disponíveis foram removidos na limpeza de outliers."
                );
            } else {
                setMensagem(erroTexto);
            }
        } finally {
            setProcessando(false);
        }
    }

    return (
        <Box>
            <SectionTitle
                titulo="Cadastrar Tag IA"
                subtitulo="Cadastre uma tag para ser monitorada e treinada pela IA Marrari."
                icon={<LocalOfferIcon />}
            />

            <Card sx={{ backgroundColor: "#1F2937", borderRadius: 3, maxWidth: 700 }}>
                <CardContent>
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
                        getOptionDisabled={jaCadastrada}
                        isOptionEqualToValue={(opcao, valor) => opcao.fullName === valor.fullName}
                        loading={carregandoTags || cadastradas === null}
                        disabled={processando || cadastradas === null}
                        loadingText="Carregando tags..."
                        noOptionsText="Nenhuma tag encontrada"
                        renderOption={(props, tag) => {
                            const { key, ...demais } = props;

                            return (
                                <li key={key} {...demais}>
                                    <Box sx={{ flexGrow: 1 }}>{rotuloTag(tag)}</Box>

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
                                placeholder="Digite para buscar (ex.: TAG22)"
                            />
                        )}
                        sx={{ mb: 3 }}
                    />

                    <Button
                        variant="contained"
                        onClick={cadastrarETreinarTag}
                        disabled={!tagName || processando}
                    >
                        {processando ? "Processando..." : "Cadastrar e Treinar Tag"}
                    </Button>

                    {mensagem && (
                        <Typography color="text.secondary" sx={{ mt: 3 }}>
                            {mensagem}
                        </Typography>
                    )}
                </CardContent>
            </Card>

            <Dialog open={dialogSucesso} onClose={() => setDialogSucesso(false)}>
                <DialogTitle>🎉 Tag cadastrada com sucesso!</DialogTitle>

                <DialogContent>
                    <Typography color="text.secondary">
                        A IA já está monitorando esta tag. Quanto mais informações você fornecer,
                        mais precisos serão os diagnósticos.
                    </Typography>
                </DialogContent>

                <DialogActions>
                    <Button variant="outlined" onClick={() => setDialogSucesso(false)}>
                        Fazer depois
                    </Button>

                    <Button
                        variant="contained"
                        onClick={() => {
                            setDialogSucesso(false);
                            setDialogContexto(true);
                        }}
                    >
                        Adicionar contexto
                    </Button>
                </DialogActions>
            </Dialog>

<TagContextoDialog
    open={dialogContexto}
    onClose={() => setDialogContexto(false)}
    clienteId={clienteId}
    tagName={tagRecemCadastrada}
    onSuccess={() => {
        setDialogContexto(false);
        setDialogContextoSalvo(true);
    }}
/>

<Dialog
    open={dialogContextoSalvo}
    onClose={() => setDialogContextoSalvo(false)}
>
    <DialogTitle>✅ Contexto salvo com sucesso!</DialogTitle>

    <DialogContent>
        <Typography color="text.secondary">
            A tag foi treinada, analisada e agora possui contexto operacional.
            Os próximos diagnósticos da IA Marrari serão mais completos.
        </Typography>
    </DialogContent>

    <DialogActions>
        <Button
            variant="contained"
            onClick={() => setDialogContextoSalvo(false)}
        >
            Entendi
        </Button>
    </DialogActions>
</Dialog>
        </Box>
    );
}

export default CadastrarTag;