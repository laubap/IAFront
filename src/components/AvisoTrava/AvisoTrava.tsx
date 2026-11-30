import { Tooltip, Typography } from "@mui/material";

import type { Trava } from "../../utils/trava";

// Frase da trava de gravação, com o motivo e a variável só na dica do mouse (utils/trava).
function AvisoTrava({ trava }: { trava: Trava }) {
    return (
        <Tooltip title={trava.dica} arrow placement="bottom-start">
            <Typography variant="caption" sx={{ display: "table", mt: 1, color: "text.secondary", cursor: "help" }}>
                {trava.texto}
            </Typography>
        </Tooltip>
    );
}

export default AvisoTrava;
