import { useEffect, useState } from "react";
import { isAxiosError } from "axios";
import {
    Alert,
    Box,
    Button,
    Chip,
    CircularProgress,
    Dialog,
    DialogActions,
    DialogContent,
    DialogTitle,
    FormControl,
    InputLabel,
    MenuItem,
    Select,
    TextField,
    Typography,
} from "@mui/material";

import { api } from "../../services/api";
import { criarTrava } from "../../utils/trava";
import AvisoTrava from "../AvisoTrava/AvisoTrava";
import NomeTag from "../NomeTag/NomeTag";
import { mensagemDeErro } from "../../services/treinoPerfil";

// VITE_PERMITIR_GRAVAR_CONTEXTO=1: libera "Salvar contexto", que grava na IAApi e pode mudar a detecção (os tipos
// Digital e Contador desligam os detectores da média na tag). Desligada por padrão. Chave própria, separada da
// do cadastro: liberar o cadastro de tags novas não libera mudar as que já estão em monitoramento.
const gravarContextoPermitido = import.meta.env.VITE_PERMITIR_GRAVAR_CONTEXTO === "1";
const TRAVA_CONTEXTO = criarTrava(
    "Ajuste do contexto",
    "Salvar grava o contexto da tag e pode mudar a detecção.",
    "VITE_PERMITIR_GRAVAR_CONTEXTO"
);

interface TagContextoDialogProps {
    open: boolean;
    onClose: () => void;
    // Depois de salvar. Sem ele, o diálogo só fecha.
    onSuccess?: () => void;
    clienteId: string;
    tagName: string;
}

// Campos que POST /api/tags/contexto grava (todos, inclusive os vazios) e que
// GET /api/tags/contexto devolve.
interface ContextoTag {
    tipoRepresentacao: string;
    descricao: string;
    criticidade: string;
    equipamento: string;
    area: string;
    observacaoModoOperacao: string;
    impactos: string[];
    causasProvaveis: string[];
    acoesRecomendadas: string[];
    modosOperacao: string[];
}

type CampoTexto = "tipoRepresentacao" | "descricao" | "criticidade" | "equipamento" | "area" | "observacaoModoOperacao";
type CampoDeLista = "impactos" | "causasProvaveis" | "acoesRecomendadas" | "modosOperacao";

// Resposta do GET: textos podem vir null.
type ContextoApi = { [campo in CampoTexto]: string | null } & { [campo in CampoDeLista]: string[] | null };

const CONTEXTO_VAZIO: ContextoTag = {
    tipoRepresentacao: "",
    descricao: "",
    criticidade: "",
    equipamento: "",
    area: "",
    observacaoModoOperacao: "",
    impactos: [],
    causasProvaveis: [],
    acoesRecomendadas: [],
    modosOperacao: [],
};

const TIPOS = [
    { valor: "temperatura", rotulo: "Temperatura" },
    { valor: "pressao", rotulo: "Pressão" },
    { valor: "vazao", rotulo: "Vazão" },
    { valor: "nivel", rotulo: "Nível" },
    { valor: "vibracao", rotulo: "Vibração" },
    { valor: "digital", rotulo: "Digital" },
    { valor: "contador", rotulo: "Contador" },
    // Sem tipo: a IAApi identifica o comportamento pelo histórico. Também desfaz um Digital ou Contador salvo.
    { valor: "", rotulo: "Não definido (a IA identifica pelo histórico)" },
];

const CRITICIDADES = [
    { valor: "baixa", rotulo: "Baixa" },
    { valor: "media", rotulo: "Média" },
    { valor: "alta", rotulo: "Alta" },
    { valor: "critica", rotulo: "Crítica" },
];

function deApi(dados: ContextoApi): ContextoTag {
    return {
        tipoRepresentacao: dados.tipoRepresentacao ?? "",
        descricao: dados.descricao ?? "",
        criticidade: dados.criticidade ?? "",
        equipamento: dados.equipamento ?? "",
        area: dados.area ?? "",
        observacaoModoOperacao: dados.observacaoModoOperacao ?? "",
        impactos: dados.impactos ?? [],
        causasProvaveis: dados.causasProvaveis ?? [],
        acoesRecomendadas: dados.acoesRecomendadas ?? [],
        modosOperacao: dados.modosOperacao ?? [],
    };
}

function erroDoSalvar(error: unknown): string {
    // 400 do contexto vem com { mensagem }.
    if (isAxiosError(error)) {
        const mensagem = (error.response?.data as { mensagem?: string } | undefined)?.mensagem;
        if (mensagem) return mensagem;
    }
    return mensagemDeErro(error);
}

// O formulário fica dentro do Dialog: é desmontado ao fechar e tem key por cliente + tag,
// então nada passa de uma tag para outra.
function TagContextoDialog({ open, onClose, onSuccess, clienteId, tagName }: TagContextoDialogProps) {
    return (
        <Dialog open={open} onClose={onClose} maxWidth="md" fullWidth>
            <FormularioContexto
                key={`${clienteId}|${tagName}`}
                clienteId={clienteId}
                tagName={tagName}
                onClose={onClose}
                onSuccess={onSuccess ?? onClose}
            />
        </Dialog>
    );
}

interface FormularioContextoProps {
    clienteId: string;
    tagName: string;
    onClose: () => void;
    onSuccess: () => void;
}

function FormularioContexto({ clienteId, tagName, onClose, onSuccess }: FormularioContextoProps) {
    const [contexto, setContexto] = useState<ContextoTag>(CONTEXTO_VAZIO);
    // Salvar grava todos os campos: só libera depois de ler o contexto atual (ou saber que não há).
    const [carga, setCarga] = useState<"carregando" | "pronto" | "erro">("carregando");
    const [erroCarga, setErroCarga] = useState("");
    const [versaoCarga, setVersaoCarga] = useState(0);

    const [novos, setNovos] = useState<Record<CampoDeLista, string>>({
        impactos: "",
        causasProvaveis: "",
        acoesRecomendadas: "",
        modosOperacao: "",
    });

    const [erroSalvar, setErroSalvar] = useState("");
    const [salvando, setSalvando] = useState(false);

    useEffect(() => {
        let ativo = true;

        api.get<ContextoApi>("/tags/contexto", { params: { clienteId, tagName } })
            .then((response) => {
                if (!ativo) return;
                setContexto(deApi(response.data));
                setCarga("pronto");
            })
            .catch((error) => {
                if (!ativo) return;

                // 404: a tag ainda não tem contexto; o formulário começa vazio.
                if (isAxiosError(error) && error.response?.status === 404) {
                    setContexto(CONTEXTO_VAZIO);
                    setCarga("pronto");
                    return;
                }

                console.error("Erro ao ler o contexto da tag:", error);
                setErroCarga(mensagemDeErro(error));
                setCarga("erro");
            });

        return () => {
            ativo = false;
        };
    }, [clienteId, tagName, versaoCarga]);

    function mudarTexto(campo: CampoTexto, valor: string) {
        setContexto((atual) => ({ ...atual, [campo]: valor }));
    }

    function adicionarItem(campo: CampoDeLista) {
        const texto = novos[campo].trim();
        if (!texto) return;

        setContexto((atual) =>
            atual[campo].includes(texto) ? atual : { ...atual, [campo]: [...atual[campo], texto] }
        );
        setNovos((atual) => ({ ...atual, [campo]: "" }));
    }

    function removerItem(campo: CampoDeLista, item: string) {
        setContexto((atual) => ({ ...atual, [campo]: atual[campo].filter((x) => x !== item) }));
    }

    function tentarDeNovo() {
        setCarga("carregando");
        setErroCarga("");
        setVersaoCarga((versao) => versao + 1);
    }

    async function salvarContexto() {
        if (carga !== "pronto" || !gravarContextoPermitido) return;

        setSalvando(true);
        setErroSalvar("");

        try {
            await api.post("/tags/contexto", { clienteId, tagName, ...contexto });
            onSuccess();
        } catch (error) {
            console.error("Erro ao salvar o contexto da tag:", error);
            setErroSalvar(erroDoSalvar(error));
        } finally {
            setSalvando(false);
        }
    }

    const campoLista = (campo: CampoDeLista, titulo: string) => (
        <CampoLista
            titulo={titulo}
            valor={novos[campo]}
            setValor={(valor) => setNovos((atual) => ({ ...atual, [campo]: valor }))}
            lista={contexto[campo]}
            adicionar={() => adicionarItem(campo)}
            remover={(item) => removerItem(campo, item)}
        />
    );

    return (
        <>
            <DialogTitle>Contexto da Tag</DialogTitle>

            <DialogContent>
                <Typography color="text.secondary" sx={{ mb: 3 }}>
                    <NomeTag tag={tagName} />
                </Typography>

                {carga === "carregando" && (
                    <Box sx={{ display: "flex", alignItems: "center", gap: 1.5, color: "text.secondary" }}>
                        <CircularProgress size={20} />
                        Lendo o contexto atual da tag…
                    </Box>
                )}

                {carga === "erro" && (
                    <Alert
                        variant="outlined"
                        severity="error"
                        sx={{ color: "text.primary" }}
                        action={
                            <Button color="inherit" size="small" onClick={tentarDeNovo}>
                                Tentar de novo
                            </Button>
                        }
                    >
                        Não foi possível ler o contexto atual: {erroCarga}. Para não apagar o que já está
                        salvo, a edição fica bloqueada até conseguir ler.
                    </Alert>
                )}

                {carga === "pronto" && (
                    <>
                        <FormControl fullWidth sx={{ mb: 3 }}>
                            <InputLabel>Tipo da variável</InputLabel>
                            <Select
                                value={contexto.tipoRepresentacao}
                                label="Tipo da variável"
                                onChange={(e) => mudarTexto("tipoRepresentacao", e.target.value)}
                            >
                                {opcoesComValorAtual(TIPOS, contexto.tipoRepresentacao).map((opcao) => (
                                    <MenuItem key={opcao.valor} value={opcao.valor}>
                                        {opcao.rotulo}
                                    </MenuItem>
                                ))}
                            </Select>
                        </FormControl>

                        <TextField
                            fullWidth
                            label="Descrição"
                            value={contexto.descricao}
                            onChange={(e) => mudarTexto("descricao", e.target.value)}
                            sx={{ mb: 3 }}
                        />

                        <FormControl fullWidth sx={{ mb: 3 }}>
                            <InputLabel>Criticidade</InputLabel>
                            <Select
                                value={contexto.criticidade}
                                label="Criticidade"
                                onChange={(e) => mudarTexto("criticidade", e.target.value)}
                            >
                                {opcoesComValorAtual(CRITICIDADES, contexto.criticidade).map((opcao) => (
                                    <MenuItem key={opcao.valor} value={opcao.valor}>
                                        {opcao.rotulo}
                                    </MenuItem>
                                ))}
                            </Select>
                        </FormControl>

                        <TextField
                            fullWidth
                            label="Equipamento"
                            value={contexto.equipamento}
                            onChange={(e) => mudarTexto("equipamento", e.target.value)}
                            sx={{ mb: 3 }}
                        />

                        <TextField
                            fullWidth
                            label="Área"
                            value={contexto.area}
                            onChange={(e) => mudarTexto("area", e.target.value)}
                            sx={{ mb: 3 }}
                        />

                        {campoLista("impactos", "Impactos possíveis")}
                        {campoLista("causasProvaveis", "Causas prováveis")}
                        {campoLista("acoesRecomendadas", "Ações recomendadas")}
                        {campoLista("modosOperacao", "Modos de operação")}

                        <TextField
                            fullWidth
                            multiline
                            minRows={3}
                            label="Observação operacional"
                            value={contexto.observacaoModoOperacao}
                            onChange={(e) => mudarTexto("observacaoModoOperacao", e.target.value)}
                            sx={{ mt: 2 }}
                        />
                    </>
                )}

                {erroSalvar && (
                    <Alert variant="outlined" severity="error" sx={{ mt: 3, color: "text.primary" }}>
                        Não foi possível salvar o contexto: {erroSalvar}
                    </Alert>
                )}
            </DialogContent>

            <DialogActions>
                {!gravarContextoPermitido && (
                    <Box sx={{ flexGrow: 1, pl: 2 }}>
                        <AvisoTrava trava={TRAVA_CONTEXTO} />
                    </Box>
                )}

                <Button onClick={onClose}>Cancelar</Button>

                <Button
                    variant="contained"
                    onClick={salvarContexto}
                    disabled={!gravarContextoPermitido || carga !== "pronto" || salvando}
                >
                    {salvando ? "Salvando..." : "Salvar contexto"}
                </Button>
            </DialogActions>
        </>
    );
}

// Valor salvo que não está na lista fixa (ex.: gravado por outra tela) continua aparecendo.
function opcoesComValorAtual(opcoes: { valor: string; rotulo: string }[], atual: string) {
    return atual && !opcoes.some((opcao) => opcao.valor === atual)
        ? [...opcoes, { valor: atual, rotulo: atual }]
        : opcoes;
}

interface CampoListaProps {
    titulo: string;
    valor: string;
    setValor: (valor: string) => void;
    lista: string[];
    adicionar: () => void;
    remover: (item: string) => void;
}

function CampoLista({ titulo, valor, setValor, lista, adicionar, remover }: CampoListaProps) {
    return (
        <Box sx={{ mb: 3 }}>
            <TextField
                fullWidth
                label={titulo}
                value={valor}
                onChange={(e) => setValor(e.target.value)}
                onKeyDown={(e) => {
                    if (e.key === "Enter") {
                        e.preventDefault();
                        adicionar();
                    }
                }}
                helperText="Digite e pressione Enter para adicionar"
            />

            <Box sx={{ display: "flex", flexWrap: "wrap", gap: 1, mt: 1 }}>
                {lista.map((item) => (
                    <Chip key={item} label={item} onDelete={() => remover(item)} />
                ))}
            </Box>
        </Box>
    );
}

export default TagContextoDialog;
