import { Alert, Box, Card, CardActionArea, CardContent, Grid, Typography } from "@mui/material";
import { useNavigate } from "react-router-dom";

import HubIcon from "@mui/icons-material/Hub";
import ModelTrainingIcon from "@mui/icons-material/ModelTraining";
import PsychologyIcon from "@mui/icons-material/Psychology";
import RuleIcon from "@mui/icons-material/Rule";
import SettingsIcon from "@mui/icons-material/Settings";
import SectionTitle from "../../components/SectionTitle/SectionTitle";
import { useCliente } from "../../contexts/ClienteContext";

// Área de configuração do cliente (PLANO_PRODUTO §3 e §4). Treino do perfil (D4) e
// Relações entre tags (BACKLOG 45) já entram aqui, com a Configuração técnica (importação) e a
// Configuração da IA (painel só leitura). Os
// regimes de operação entram pela Configuração técnica.
function Configuracao() {
    const { clienteId } = useCliente();
    const navigate = useNavigate();

    return (
        <Box>
            <SectionTitle
                titulo="Configuração"
                subtitulo={`Configuração da detecção do cliente ${clienteId}.`}
                icon={<SettingsIcon />}
            />

            <Grid container spacing={3} sx={{ mb: 3 }}>
                <Grid size={{ xs: 12, md: 6 }}>
                    <Card sx={{ backgroundColor: "#1F2937", borderRadius: 3, height: "100%" }}>
                        <CardActionArea onClick={() => navigate("/configuracao/treino-perfil")} sx={{ height: "100%" }}>
                            <CardContent>
                                <Box sx={{ display: "flex", alignItems: "center", gap: 1, mb: 1, color: "#60A5FA" }}>
                                    <ModelTrainingIcon />
                                    <Typography variant="h6" sx={{ color: "#F9FAFB" }}>
                                        Treino do perfil
                                    </Typography>
                                </Box>

                                <Typography color="text.secondary">
                                    Escolher o período de treino de uma tag, simular e comparar o perfil atual com o
                                    candidato.
                                </Typography>
                            </CardContent>
                        </CardActionArea>
                    </Card>
                </Grid>

                <Grid size={{ xs: 12, md: 6 }}>
                    <Card sx={{ backgroundColor: "#1F2937", borderRadius: 3, height: "100%" }}>
                        <CardActionArea onClick={() => navigate("/configuracao/relacoes-tags")} sx={{ height: "100%" }}>
                            <CardContent>
                                <Box sx={{ display: "flex", alignItems: "center", gap: 1, mb: 1, color: "#60A5FA" }}>
                                    <HubIcon />
                                    <Typography variant="h6" sx={{ color: "#F9FAFB" }}>
                                        Relações entre tags
                                    </Typography>
                                </Box>

                                <Typography color="text.secondary">
                                    Estimar uma tag a partir de outras e avisar quando o valor medido se afastar do
                                    estimado.
                                </Typography>
                            </CardContent>
                        </CardActionArea>
                    </Card>
                </Grid>

                <Grid size={{ xs: 12, md: 6 }}>
                    <Card sx={{ backgroundColor: "#1F2937", borderRadius: 3, height: "100%" }}>
                        <CardActionArea onClick={() => navigate("/configuracao/configuracao-tecnica")} sx={{ height: "100%" }}>
                            <CardContent>
                                <Box sx={{ display: "flex", alignItems: "center", gap: 1, mb: 1, color: "#60A5FA" }}>
                                    <RuleIcon />
                                    <Typography variant="h6" sx={{ color: "#F9FAFB" }}>
                                        Configuração técnica
                                    </Typography>
                                </Box>

                                <Typography color="text.secondary">
                                    Importar de um arquivo as regras das tags (tipos, regimes, faixas, estados), com prévia antes
                                    de gravar.
                                </Typography>
                            </CardContent>
                        </CardActionArea>
                    </Card>
                </Grid>

                <Grid size={{ xs: 12, md: 6 }}>
                    <Card sx={{ backgroundColor: "#1F2937", borderRadius: 3, height: "100%" }}>
                        <CardActionArea onClick={() => navigate("/configuracao/configuracao-ia")} sx={{ height: "100%" }}>
                            <CardContent>
                                <Box sx={{ display: "flex", alignItems: "center", gap: 1, mb: 1, color: "#60A5FA" }}>
                                    <PsychologyIcon />
                                    <Typography variant="h6" sx={{ color: "#F9FAFB" }}>
                                        Configuração da IA
                                    </Typography>
                                </Box>

                                <Typography color="text.secondary">
                                    Ver o que a IA usa para decidir: detectores, pesos, limites, janelas e chaves. Só leitura.
                                </Typography>
                            </CardContent>
                        </CardActionArea>
                    </Card>
                </Grid>
            </Grid>

            <Alert severity="info">
                Os regimes de operação entram pela Configuração técnica, no arquivo importado.
            </Alert>
        </Box>
    );
}

export default Configuracao;
