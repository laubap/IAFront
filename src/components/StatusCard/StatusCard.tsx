import { Card, CardContent, Typography } from "@mui/material";

import { texto } from "../../theme/theme";

interface Props {
    titulo: string;
    valor: string | number;
    cor?: string;
}

function StatusCard({ titulo, valor, cor = texto.apagado }: Props) {
    return (
        <Card
            sx={{
                boxShadow: `inset 4px 0 0 ${cor}`,
                height: 130
            }}
        >
            <CardContent>

                <Typography
                    color="text.secondary"
                    sx={{ fontSize: 15 }}
                >
                    {titulo}
                </Typography>

                <Typography
                    variant="h3"
                    sx={{
                        mt: 2,
                        fontWeight: "bold"
                    }}
                >
                    {valor}
                </Typography>

            </CardContent>
        </Card>
    );
}

export default StatusCard;