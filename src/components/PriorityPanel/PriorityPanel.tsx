import {
    Box,
    Card,
    CardContent,
    Chip,
    Divider,
    Typography,
} from "@mui/material";

import SmartToyIcon from "@mui/icons-material/SmartToy";

import PontoPilula from "../PontoPilula/PontoPilula";

interface Prioridade {
    tipo: "equipamento" | "processo" | "tag";
    titulo: string;
    descricao: string;
    nivel: "alto" | "medio" | "baixo";
}

interface PriorityPanelProps {
    prioridades?: Prioridade[];
}

// Sem `prioridades`, mostra uma lista fixa de exemplo (ainda não vem da IA): marcada como "Exemplo".
function PriorityPanel({ prioridades }: PriorityPanelProps) {
    const exemplo = prioridades === undefined;
    const lista = prioridades ?? [
        {
            tipo: "equipamento",
            titulo: "Motor Principal Linha 2",
            descricao: "Equipamento saudável no momento, mas com alta criticidade operacional.",
            nivel: "medio",
        },
        {
            tipo: "processo",
            titulo: "Sistema de Resfriamento Linha 2",
            descricao: "Processo monitorado pela IA, sem anomalias críticas recentes.",
            nivel: "baixo",
        },
        {
            tipo: "tag",
            titulo: "PK7.TAG7",
            descricao: "Tag treinada e vinculada ao equipamento principal.",
            nivel: "baixo",
        },
    ];

    function corNivel(nivel: Prioridade["nivel"]) {
        if (nivel === "alto") return "error";
        if (nivel === "medio") return "warning";
        return "success";
    }

    return (
        <Card sx={{ height: "100%" }}>
            <CardContent>
                <Box sx={{ display: "flex", alignItems: "center", gap: 1.5, mb: 3 }}>
                    <SmartToyIcon sx={{ color: "primary.light" }} />

                    <Typography variant="h6">
                        Prioridades da IA
                    </Typography>

                    {exemplo && <Chip label="Exemplo" size="small" variant="outlined" />}
                </Box>

                {exemplo && (
                    <Typography color="text.secondary" sx={{ fontSize: 13, mt: -2, mb: 2 }}>
                        Dados ilustrativos: este painel ainda não vem da IA.
                    </Typography>
                )}

                {lista.map((item, index) => (
                    <Box key={`${item.tipo}-${item.titulo}`}>
                        <Box sx={{ mb: 2 }}>
                            <Box sx={{ display: "flex", justifyContent: "space-between", gap: 2 }}>
                                <Typography sx={{ fontWeight: 700 }}>
                                    {item.titulo}
                                </Typography>

                                <Chip
                                    icon={<PontoPilula />}
                                    label={item.nivel}
                                    color={corNivel(item.nivel)}
                                    size="small"
                                />
                            </Box>

                            <Typography color="text.secondary" sx={{ fontSize: 14, mt: 0.5 }}>
                                {item.descricao}
                            </Typography>
                        </Box>

                        {index < lista.length - 1 && <Divider sx={{ my: 2 }} />}
                    </Box>
                ))}
            </CardContent>
        </Card>
    );
}

export default PriorityPanel;