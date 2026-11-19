import type { ReactNode } from "react";
import { Accordion, AccordionDetails, AccordionSummary, Typography } from "@mui/material";

import ExpandMoreIcon from "@mui/icons-material/ExpandMore";

// Bloco recolhível com o que só interessa a quem é técnico (fechado por padrão).
function DetalhesTecnicos({ children }: { children: ReactNode }) {
    return (
        <Accordion
            disableGutters
            sx={{ mt: 2, backgroundColor: "#111827", "&::before": { display: "none" }, borderRadius: 2 }}
        >
            <AccordionSummary expandIcon={<ExpandMoreIcon />}>
                <Typography variant="body2" color="text.secondary">
                    Detalhes técnicos
                </Typography>
            </AccordionSummary>
            <AccordionDetails>{children}</AccordionDetails>
        </Accordion>
    );
}

export default DetalhesTecnicos;
