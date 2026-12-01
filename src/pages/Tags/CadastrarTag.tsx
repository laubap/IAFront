import { useCallback, useEffect, useRef, useState } from "react";
import { Alert, Box, Button, Card, CardContent, LinearProgress, TextField, Typography } from "@mui/material";

import LocalOfferIcon from "@mui/icons-material/LocalOffer";
import AvisoTrava from "../../components/AvisoTrava/AvisoTrava";
import SectionTitle from "../../components/SectionTitle/SectionTitle";
import { cadastroTagModoFake, configurarTag, listarTagsCadastradas } from "../../services/cadastroTag";
import { mensagemDeErro } from "../../services/treinoPerfil";
import { useCliente } from "../../contexts/ClienteContext";
import type { BridgeTag } from "../../contexts/ClienteContext";
import { tagCurta } from "../../utils/nomeTag";
import { criarTrava } from "../../utils/trava";
import ListaTagsCadastro from "./ListaTagsCadastro";
import ResumoCadastro from "./ResumoCadastro";
import type { ResultadoLote } from "./ResumoCadastro";

// VITE_PERMITIR_GRAVAR_CADASTRO=1: libera "Cadastrar N tags", que grava a configuração na IAApi.
// Desligada por padrão, para não gravar por engano durante testes. No modo de dados falsos
// (VITE_CADASTRO_TAG_FAKE=1) fica liberado: nada vai para a API.
const gravarCadastroPermitido =
    cadastroTagModoFake || import.meta.env.VITE_PERMITIR_GRAVAR_CADASTRO === "1";
const TRAVA_CADASTRO = criarTrava(
    "Cadastro",
    "Cadastrar coloca a tag em monitoramento.",
    "VITE_PERMITIR_GRAVAR_CADASTRO"
);

interface Progresso {
    feitas: number;
    total: number;
    atual: string;
}

// Cadastrar a tag só a configura (POST /api/tags/configurar, uma chamada por tag; services/cadastroTag.ts). Depois
// vêm a configuração técnica e o treino, cada um na sua tela.
function CadastrarTag() {
    const { clienteId, tags, carregandoTags, atualizarTags } = useCliente();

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

    const [selecionadas, setSelecionadas] = useState<ReadonlySet<string>>(new Set());
    const [progresso, setProgresso] = useState<Progresso | null>(null);
    const [resultado, setResultado] = useState<ResultadoLote | null>(null);
    const [erro, setErro] = useState("");

    const processando = progresso !== null;

    const resumoRef = useRef<HTMLDivElement>(null);
    useEffect(() => {
        if (resultado) resumoRef.current?.scrollIntoView({ block: "nearest", behavior: "smooth" });
    }, [resultado]);

    function jaCadastrada(tag: BridgeTag) {
        return cadastradas?.has(tag.fullName.toUpperCase()) ?? false;
    }

    const alternar = useCallback((fullName: string) => {
        setSelecionadas((atual) => {
            const nova = new Set(atual);
            if (!nova.delete(fullName)) nova.add(fullName);
            return nova;
        });
    }, []);

    function selecionar(fullNames: string[]) {
        setSelecionadas((atual) => new Set([...atual, ...fullNames]));
    }

    // Uma chamada por tag, na ordem do catálogo; se uma falhar, continua nas outras.
    async function cadastrar() {
        if (!gravarCadastroPermitido || processando) return;

        const alvo = tags.map((tag) => tag.fullName).filter((nome) => selecionadas.has(nome));
        if (alvo.length === 0) return;

        setProgresso({ feitas: 0, total: alvo.length, atual: alvo[0] });
        setResultado(null);
        setErro("");

        // Lido de novo agora: gravar por cima de uma tag já cadastrada religaria a IA dela.
        let existentes: Set<string>;
        try {
            existentes = await listarTagsCadastradas(clienteId);
        } catch (error) {
            console.error("Erro ao buscar tags já cadastradas:", error);
            setErro(mensagemDeErro(error));
            setProgresso(null);
            return;
        }

        const lote: ResultadoLote = { cadastradas: [], jaExistiam: [], comErro: [] };

        for (const [indice, tagName] of alvo.entries()) {
            setProgresso({ feitas: indice, total: alvo.length, atual: tagName });

            if (existentes.has(tagName.toUpperCase())) {
                lote.jaExistiam.push(tagName);
                continue;
            }

            try {
                const situacao = await configurarTag(clienteId, tagName);
                (situacao === "cadastrada" ? lote.cadastradas : lote.jaExistiam).push(tagName);
            } catch (error) {
                console.error(`Erro ao cadastrar a tag ${tagName}:`, error);
                lote.comErro.push({ tagName, motivo: mensagemDeErro(error) });
            }
        }

        setCadastradas(
            new Set([...existentes, ...[...lote.cadastradas, ...lote.jaExistiam].map((nome) => nome.toUpperCase())])
        );
        setSelecionadas(new Set(lote.comErro.map((item) => item.tagName)));
        setResultado(lote);
        setProgresso(null);
    }

    const quantidade = selecionadas.size;

    return (
        <Box>
            <SectionTitle
                titulo="Cadastrar tags"
                subtitulo="Escolha as tags que a IA Marrari vai monitorar. Depois, importe a configuração técnica e treine as tags."
                icon={<LocalOfferIcon />}
            />

            <Card sx={{ backgroundColor: "#1F2937", borderRadius: 3, maxWidth: 960 }}>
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

                    {!erroCadastradas && (carregandoTags || cadastradas === null) && (
                        <Box sx={{ mb: 3 }}>
                            <Typography sx={{ color: "text.secondary", mb: 1 }}>Carregando tags...</Typography>
                            <LinearProgress />
                        </Box>
                    )}

                    {!carregandoTags && tags.length === 0 && (
                        <Alert
                            variant="outlined"
                            severity="warning"
                            sx={{ mb: 3, color: "text.primary" }}
                            action={
                                <Button color="inherit" size="small" onClick={() => void atualizarTags()}>
                                    Tentar de novo
                                </Button>
                            }
                        >
                            Não foi possível ler o catálogo de tags deste cliente.
                        </Alert>
                    )}

                    {cadastradas !== null && tags.length > 0 && (
                        <ListaTagsCadastro
                            tags={tags}
                            jaCadastrada={jaCadastrada}
                            selecionadas={selecionadas}
                            desabilitada={processando}
                            aoAlternar={alternar}
                            aoSelecionar={selecionar}
                            aoLimpar={() => setSelecionadas(new Set())}
                        />
                    )}

                    <Button
                        variant="contained"
                        onClick={() => void cadastrar()}
                        disabled={!gravarCadastroPermitido || cadastradas === null || quantidade === 0 || processando}
                        sx={{ mt: 3 }}
                    >
                        {quantidade === 0
                            ? "Cadastrar tags"
                            : `Cadastrar ${quantidade.toLocaleString("pt-BR")} ${quantidade === 1 ? "tag" : "tags"}`}
                    </Button>

                    {!gravarCadastroPermitido && <AvisoTrava trava={TRAVA_CADASTRO} />}

                    {progresso && (
                        <Box sx={{ mt: 3 }}>
                            <Typography sx={{ color: "text.secondary", mb: 1 }}>
                                Cadastrando {progresso.feitas + 1} de {progresso.total}: {tagCurta(progresso.atual)}
                            </Typography>
                            <LinearProgress
                                variant="determinate"
                                value={(progresso.feitas / progresso.total) * 100}
                                aria-label="Progresso do cadastro"
                            />
                        </Box>
                    )}

                    {erro && (
                        <Alert variant="outlined" severity="error" sx={{ mt: 3, color: "text.primary" }}>
                            Nenhuma tag foi cadastrada: não foi possível verificar quais já estão cadastradas ({erro}).
                        </Alert>
                    )}

                    <Box ref={resumoRef}>
                        {resultado && (
                            <Box sx={{ mt: 3 }}>
                                <ResumoCadastro resultado={resultado} />
                            </Box>
                        )}
                    </Box>
                </CardContent>
            </Card>
        </Box>
    );
}

export default CadastrarTag;
