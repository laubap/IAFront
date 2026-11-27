import { Box, Typography } from "@mui/material";
import ScienceOutlinedIcon from "@mui/icons-material/ScienceOutlined";

import { ALTURA_FAIXA_EXEMPLO_PX, algumModoFake } from "../../services/modoFake";

// Faixa do topo (dentro da barra fixa do Header) com algum modo de dados falsos ligado; sem nenhum, não aparece.
function FaixaDadosExemplo() {
    if (!algumModoFake) return null;

    return (
        <Box
            role="status"
            sx={{
                height: ALTURA_FAIXA_EXEMPLO_PX,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                gap: 1,
                backgroundColor: "#F59E0B",
                color: "#111827",
            }}
        >
            <ScienceOutlinedIcon sx={{ fontSize: 18 }} />
            <Typography sx={{ fontSize: 14, fontWeight: 800 }}>
                Dados de exemplo — não são dados ao vivo
            </Typography>
        </Box>
    );
}

export default FaixaDadosExemplo;
