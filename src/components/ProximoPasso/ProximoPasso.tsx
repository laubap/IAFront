import type { ReactNode } from "react";
import { Link as RouterLink } from "react-router-dom";
import { Box, Button, Typography } from "@mui/material";

import ArrowForwardIcon from "@mui/icons-material/ArrowForward";

interface ProximoPassoProps {
    // "Importar a configuração técnica"
    texto: string;
    para: string;
    // Frase curta abaixo do botão (ex.: quais tags já vão marcadas).
    detalhe?: ReactNode;
    // Ações secundárias ao lado (botões outlined).
    children?: ReactNode;
}

// Caminho guiado da demo: o fim de cada tela aponta a próxima, em destaque.
// Cadastrar tags → Configuração técnica → Treino em lote → Relações entre tags.
function ProximoPasso({ texto, para, detalhe, children }: ProximoPassoProps) {
    return (
        <Box
            data-proximo-passo
            sx={{
                mt: 2,
                p: 1.5,
                border: "1px solid rgba(139, 144, 240, 0.55)",
                borderRadius: "12px",
                backgroundColor: "rgba(91, 95, 214, 0.12)",
            }}
        >
            <Typography variant="caption" sx={{ display: "block", mb: 1, color: "primary.light", fontWeight: 600 }}>
                PRÓXIMO PASSO
            </Typography>
            <Box sx={{ display: "flex", gap: 1.5, flexWrap: "wrap", alignItems: "center" }}>
                <Button variant="contained" component={RouterLink} to={para} endIcon={<ArrowForwardIcon />}>
                    {texto}
                </Button>
                {children}
            </Box>
            {detalhe && (
                <Typography variant="body2" sx={{ mt: 1, color: "text.secondary" }}>
                    {detalhe}
                </Typography>
            )}
        </Box>
    );
}

export default ProximoPasso;
