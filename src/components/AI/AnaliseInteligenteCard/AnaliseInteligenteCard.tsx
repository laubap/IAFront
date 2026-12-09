import type { ReactNode } from "react";
import { Box, Chip, Divider, Typography } from "@mui/material";

import PsychologyIcon from "@mui/icons-material/Psychology";

import MensagemIA from "../../MensagemIA/MensagemIA";
import NomeTag, { LegendaTags } from "../../NomeTag/NomeTag";
import { tagsNoTexto } from "../../../utils/nomeTag";
import { mostrarRiscoAnomalia } from "../../../services/anomalias";

import { superficie } from "../../../theme/theme";
interface Props {
    mensagem: string;
    // Cliente da anomalia: os nomes de tag dele aparecem curtos na mensagem.
    clienteId: string;
    // Tag da anomalia (nome completo).
    tagName: string;
    classificacao: string | null;
    tipoTag: string;
    // Quando a leitura foi detectada (DataDeteccao).
    data: string;
    // Episódio (lista de Anomalias): mostra início, fim e leituras no lugar de "Detectada em".
    episodio?: { inicio: string; fim: string; leituras: number };
}

function AnaliseInteligenteCard({
    mensagem,
    clienteId,
    tagName,
    classificacao,
    tipoTag,
    data,
    episodio,
}: Props) {

    // As outras tags da mensagem (ex.: as entradas de uma relação): a mensagem traz só os códigos.
    const citadas = tagsNoTexto(mensagem ?? "", clienteId).filter(
        (tag) => tag.toUpperCase() !== tagName.toUpperCase()
    );

    function corStatus(status: string | null) {

        const valor = status?.toLowerCase();

        if (valor === "alto" || valor === "crítico" || valor === "critico")
            return "error";

        if (valor === "médio" || valor === "medio")
            return "warning";

        return "success";
    }

    return (
        <Box
            sx={{
                backgroundColor: superficie.card,
                border: `1px solid ${superficie.borda}`,
                borderRadius: 3,
                p: 3,
            }}
        >
            <Box
                sx={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "flex-start",
                }}
            >
                <Box>

                    <Box
                        sx={{
                            display: "flex",
                            alignItems: "center",
                            gap: 1,
                            mb: 1,
                        }}
                    >
                        <PsychologyIcon color="primary" />

                        <Typography
                            variant="h6"
                            sx={{ fontWeight: 800 }}
                        >
                            Análise Inteligente
                        </Typography>

                    </Box>

                    <Typography
                        color="text.secondary"
                    >
                        Interpretação automática realizada pela IA Marrari.
                    </Typography>

                </Box>

                {mostrarRiscoAnomalia && (
                    <Chip
                        label={classificacao ?? "Normal"}
                        color={corStatus(classificacao)}
                    />
                )}

            </Box>

            <Divider sx={{ my: 3 }} />

            {/* Inteira, com as ações recomendadas separadas (mensagem G1 da IAApi). */}
            <MensagemIA mensagem={mensagem} clienteId={clienteId} />

            {citadas.length > 0 && (
                <Box sx={{ mt: 1.5 }}>
                    <LegendaTags tags={citadas} />
                </Box>
            )}

            <Divider sx={{ my: 3 }} />

            <Box
                sx={{
                    display: "flex",
                    gap: 6,
                    flexWrap: "wrap",
                }}
            >
                <Dado rotulo="Tag" valor={<NomeTag tag={tagName} />} />

                {mostrarRiscoAnomalia && <Dado rotulo="Tipo da Tag" valor={tipoTag} />}

                {episodio ? (
                    <>
                        <Dado rotulo="Início do episódio" valor={new Date(episodio.inicio).toLocaleString("pt-BR")} />
                        <Dado rotulo="Última leitura anômala" valor={new Date(episodio.fim).toLocaleString("pt-BR")} />
                        <Dado rotulo="Leituras" valor={episodio.leituras.toLocaleString("pt-BR")} />
                    </>
                ) : (
                    <Dado rotulo="Detectada em" valor={new Date(data).toLocaleString("pt-BR")} />
                )}

            </Box>

        </Box>
    );
}

function Dado({ rotulo, valor }: { rotulo: string; valor: ReactNode }) {
    return (
        <Box>
            <Typography color="text.secondary" sx={{ fontSize: 13 }}>
                {rotulo}
            </Typography>
            <Typography sx={{ fontWeight: 700 }}>{valor}</Typography>
        </Box>
    );
}

export default AnaliseInteligenteCard;