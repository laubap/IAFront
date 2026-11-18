import { Alert, Box } from "@mui/material";

import SettingsIcon from "@mui/icons-material/Settings";
import SectionTitle from "../../components/SectionTitle/SectionTitle";
import { useCliente } from "../../contexts/ClienteContext";

// Área de configuração do cliente. Por enquanto só o esqueleto (D1 do PLANO_PRODUTO);
// as telas Treino do perfil (D4) e Regime (D7) entram aqui.
function Configuracao() {
    const { clienteId } = useCliente();

    return (
        <Box>
            <SectionTitle
                titulo="Configuração"
                subtitulo={`Configuração da detecção do cliente ${clienteId}.`}
                icon={<SettingsIcon />}
            />

            <Alert severity="info">
                Treino do perfil e Regime chegam nas próximas etapas.
            </Alert>
        </Box>
    );
}

export default Configuracao;
