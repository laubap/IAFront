import { useEffect, useState } from "react";
import { Alert, Box, Button, CircularProgress, Tooltip, Typography } from "@mui/material";

import AddIcon from "@mui/icons-material/AddOutlined";
import HubIcon from "@mui/icons-material/Hub";

import SectionTitle from "../../../components/SectionTitle/SectionTitle";
import { useCliente } from "../../../contexts/ClienteContext";
import type { RelacaoTagResumo } from "../../../services/relacoesTags";
import { listarRelacoes, relacoesTagsModoFake } from "../../../services/relacoesTags";
import { mensagemDeErro } from "../../../services/treinoPerfil";
import Ajuda from "../TreinoPerfil/Ajuda";
import { COR, RAIO } from "../TreinoPerfil/estilo";
import ListaRelacoes from "./ListaRelacoes";
import { AJUDA, TEXTO_CHAVE, TEXTO_PROXIMA_ETAPA } from "./textosAjuda";

const LARGURA_COLUNA = 1100;

// Configuração → Relações entre tags (BACKLOG 45 da IAApi, padrão da tela Treino do perfil).
// R1: só a lista. Nova, Recalibrar e Duplicar ficam desabilitadas até os passos guiados (R2).
function RelacoesTags() {
    const { clienteId } = useCliente();

    const [relacoes, setRelacoes] = useState<RelacaoTagResumo[] | null>(null);
    const [erro, setErro] = useState<string | null>(null);

    useEffect(() => {
        let ativo = true;

        listarRelacoes(clienteId)
            .then((lista) => {
                if (ativo) {
                    setRelacoes(lista);
                    setErro(null);
                }
            })
            .catch((error) => {
                console.error("Erro ao listar as relações entre tags:", error);
                if (ativo) setErro(mensagemDeErro(error));
            });

        return () => {
            ativo = false;
        };
    }, [clienteId]);

    // Ações ainda sem destino (R2 em diante).
    const motivoAcoes = TEXTO_PROXIMA_ETAPA;
    const nada = () => undefined;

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
                }}
            >
                <Box sx={{ display: "flex", alignItems: "center", gap: 1, mb: 1.5, flexWrap: "wrap" }}>
                    <Box sx={{ display: "flex", alignItems: "center", gap: 0.5, flexGrow: 1 }}>
                        <Typography sx={{ fontWeight: 600 }}>Relações cadastradas</Typography>
                        <Ajuda texto={AJUDA.relacao} />
                    </Box>

                    <Tooltip title={motivoAcoes} arrow>
                        <span>
                            <Button variant="contained" size="small" startIcon={<AddIcon />} disabled onClick={nada}>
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
                        Nenhuma relação cadastrada para o cliente {clienteId}. Use "Nova relação" para criar a
                        primeira.
                    </Typography>
                )}

                {!erro && relacoes !== null && relacoes.length > 0 && (
                    <ListaRelacoes
                        relacoes={relacoes}
                        motivoAcoesDesabilitadas={motivoAcoes}
                        aoRecalibrar={nada}
                        aoDuplicar={nada}
                    />
                )}
            </Box>
        </Box>
    );
}

export default RelacoesTags;
