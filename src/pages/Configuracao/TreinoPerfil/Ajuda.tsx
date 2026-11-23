import { IconButton, Tooltip } from "@mui/material";

import HelpOutlineIcon from "@mui/icons-material/HelpOutlineOutlined";

// Ícone (?) com uma frase de ajuda (passar o mouse ou tocar).
function Ajuda({ texto }: { texto: string }) {
    return (
        <Tooltip title={texto} arrow placement="top" enterTouchDelay={0} leaveTouchDelay={6000}>
            <IconButton size="small" aria-label={`Ajuda: ${texto}`} sx={{ color: "text.secondary", p: 0.25 }}>
                <HelpOutlineIcon sx={{ fontSize: 18 }} />
            </IconButton>
        </Tooltip>
    );
}

export default Ajuda;
