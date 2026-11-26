import { Alert, Box, Button, CircularProgress, Tooltip, Typography } from "@mui/material";

import AddIcon from "@mui/icons-material/AddOutlined";

import type { RelacaoTagResumo, TagEstadoCadastrada } from "../../../services/relacoesTags";
import Ajuda from "../TreinoPerfil/Ajuda";
import { COR, RAIO } from "../TreinoPerfil/estilo";
import ListaRelacoes from "./ListaRelacoes";
import { AJUDA } from "./textosAjuda";

const TEXTO_OCUPADO = "Aguarde a ação em andamento terminar.";

interface BlocoRelacoesProps {
    clienteId: string;
    // null = lendo.
    relacoes: RelacaoTagResumo[] | null;
    tagsEstado: TagEstadoCadastrada[] | null;
    erro: string | null;
    selecionada: number | null;
    ocupado: boolean;
    aoNova: () => void;
    aoSelecionar: (relacao: RelacaoTagResumo) => void;
    aoRecalibrar: (relacao: RelacaoTagResumo) => void;
    aoDuplicar: (relacao: RelacaoTagResumo) => void;
}

// Bloco "Relações cadastradas": botão Nova relação e a lista (lendo, erro, vazia ou com linhas).
function BlocoRelacoes({
    clienteId,
    relacoes,
    tagsEstado,
    erro,
    selecionada,
    ocupado,
    aoNova,
    aoSelecionar,
    aoRecalibrar,
    aoDuplicar,
}: BlocoRelacoesProps) {
    return (
        <Box
            component="section"
            aria-label="Relações cadastradas"
            sx={{ backgroundColor: COR.fundoBloco, border: `1px solid ${COR.borda}`, borderRadius: RAIO, p: 2, mb: 2 }}
        >
            <Box sx={{ display: "flex", alignItems: "center", gap: 1, mb: 1.5, flexWrap: "wrap" }}>
                <Box sx={{ display: "flex", alignItems: "center", gap: 0.5, flexGrow: 1 }}>
                    <Typography component="h2" sx={{ fontWeight: 600, fontSize: 17 }}>
                        Relações cadastradas
                    </Typography>
                    <Ajuda texto={AJUDA.relacao} />
                </Box>

                <Tooltip title={ocupado ? TEXTO_OCUPADO : ""} arrow>
                    <span>
                        <Button
                            variant="contained"
                            size="small"
                            startIcon={<AddIcon />}
                            disabled={ocupado}
                            onClick={aoNova}
                        >
                            Nova relação
                        </Button>
                    </span>
                </Tooltip>
            </Box>

            {erro && (
                <Alert variant="outlined" severity="error" sx={{ color: "text.primary" }}>
                    Não foi possível listar as relações: {erro}
                </Alert>
            )}

            {!erro && relacoes === null && (
                <Box sx={{ display: "flex", alignItems: "center", gap: 1, color: "text.secondary", py: 2 }}>
                    <CircularProgress size={18} color="inherit" />
                    Lendo as relações…
                </Box>
            )}

            {!erro && relacoes !== null && relacoes.length === 0 && (
                <Typography sx={{ color: "text.secondary", py: 2 }}>
                    Nenhuma relação cadastrada para o cliente {clienteId}. Use "Nova relação" para criar a primeira.
                </Typography>
            )}

            {!erro && relacoes !== null && relacoes.length > 0 && (
                <ListaRelacoes
                    relacoes={relacoes}
                    tagsEstado={tagsEstado}
                    selecionada={selecionada}
                    motivoAcoesDesabilitadas={ocupado ? TEXTO_OCUPADO : null}
                    aoSelecionar={(relacao) => !ocupado && aoSelecionar(relacao)}
                    aoRecalibrar={aoRecalibrar}
                    aoDuplicar={aoDuplicar}
                />
            )}
        </Box>
    );
}

export default BlocoRelacoes;
