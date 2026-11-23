import type { ReactNode } from "react";
import { Accordion, AccordionDetails, AccordionSummary, Typography } from "@mui/material";

import ExpandMoreIcon from "@mui/icons-material/ExpandMore";

import { COR, RAIO } from "./estilo";

// Bloco recolhível com o que só interessa a quem é técnico (fechado por padrão).
function DetalhesTecnicos({ titulo = "Detalhes técnicos", children }: { titulo?: string; children: ReactNode }) {
    return (
        <Accordion
            disableGutters
            elevation={0}
            sx={{
                backgroundColor: "transparent",
                border: `1px solid ${COR.borda}`,
                borderRadius: `${RAIO} !important`,
                "&::before": { display: "none" },
            }}
        >
            <AccordionSummary expandIcon={<ExpandMoreIcon sx={{ color: "text.secondary" }} />}>
                <Typography variant="body2" sx={{ color: "text.secondary" }}>
                    {titulo}
                </Typography>
            </AccordionSummary>
            <AccordionDetails sx={{ color: "text.primary" }}>{children}</AccordionDetails>
        </Accordion>
    );
}

export default DetalhesTecnicos;
