import { Typography } from "@mui/material";

// Explica por que "Aplicar" e "Voltar ao anterior" estão desabilitados sem VITE_PERMITIR_GRAVAR_PERFIL=1.
function AvisoTrava() {
    return (
        <Typography variant="caption" color="text.secondary" sx={{ display: "block", mt: 1 }}>
            Travado neste computador: este botão muda a detecção de verdade. Para liberar, ligue
            VITE_PERMITIR_GRAVAR_PERFIL=1 no .env.local e reinicie o IAFront.
        </Typography>
    );
}

export default AvisoTrava;
