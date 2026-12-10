import CircleIcon from "@mui/icons-material/Circle";
import type { SvgIconProps } from "@mui/material/SvgIcon";

// Ponto das pílulas de estado (Chip icon={<PontoPilula />}): na mesma cor do texto da pílula.
// Os props vão para o ícone porque o Chip passa a classe de posição por eles.
function PontoPilula(props: SvgIconProps) {
    return <CircleIcon {...props} sx={{ fontSize: 9, "&&": { color: "inherit" } }} />;
}

export default PontoPilula;
