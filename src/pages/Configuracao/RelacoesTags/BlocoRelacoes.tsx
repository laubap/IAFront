import { Alert, Box, Button, CircularProgress, Tooltip, Typography } from "@mui/material";

import AddIcon from "@mui/icons-material/AddOutlined";

import NomeTag from "../../../components/NomeTag/NomeTag";
import type { RelacaoTagResumo, StatusRelacoes, TagEstadoCadastrada } from "../../../services/relacoesTags";
import Ajuda from "../TreinoPerfil/Ajuda";
import { COR, RAIO } from "../TreinoPerfil/estilo";
import ListaRelacoes from "./ListaRelacoes";
import SeloAoVivo from "./SeloAoVivo";
import { situacaoAoVivo } from "./statusAoVivo";
import { AJUDA } from "./textosAjuda";

const TEXTO_OCUPADO = "Aguarde a ação em andamento terminar.";

// Situação ao vivo lida da IAApi e quando foi lida (base dos "últimos 5 min").
export interface AoVivo {
    status: StatusRelacoes;
    lidoEm: number;
}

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
    // null = ainda lendo ou indisponível (sem selos).
    aoVivo: AoVivo | null;
    erroAoVivo: string | null;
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
    aoVivo,
    erroAoVivo,
}: BlocoRelacoesProps) {
    const itens = aoVivo?.status.itens ?? [];
    const selo = (item: (typeof itens)[number] | undefined) =>
        aoVivo ? <SeloAoVivo situacao={situacaoAoVivo(item, aoVivo.status.desde, aoVivo.lidoEm)} /> : null;
    const balancos = itens.filter((item) => item.tipo === "balanco");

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
                    seloDe={
                        aoVivo
                            ? (relacao) =>
                                  // Inativa: sem selo (a coluna Situação já diz "inativa").
                                  // A IAApi conta por tag prevista: as relações da mesma tag têm o mesmo selo.
                                  relacao.ativo
                                      ? selo(
                                            itens.find(
                                                (item) =>
                                                    item.tipo === "relacao" &&
                                                    item.tagPrevista.toUpperCase() === relacao.tagPrevista.toUpperCase()
                                            )
                                        )
                                      : null
                            : undefined
                    }
                />
            )}

            {balancos.length > 0 && (
                <Box sx={{ mt: 2, pt: 1.5, borderTop: `1px solid ${COR.borda}` }}>
                    <Typography sx={{ fontWeight: 600, mb: 1 }}>Balanço de massa</Typography>
                    {balancos.map((item) => (
                        <Box key={item.tagPrevista} sx={{ display: "flex", alignItems: "center", gap: 1.5, flexWrap: "wrap", mb: 0.5 }}>
                            <NomeTag tag={item.tagPrevista} />
                            {selo(item)}
                        </Box>
                    ))}
                </Box>
            )}

            {erroAoVivo && (
                <Typography variant="caption" sx={{ display: "block", mt: 1, color: "text.secondary" }}>
                    Situação ao vivo indisponível: {erroAoVivo}
                </Typography>
            )}
        </Box>
    );
}

export default BlocoRelacoes;
