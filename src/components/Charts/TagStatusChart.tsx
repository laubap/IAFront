import { Box, Typography } from "@mui/material";
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from "recharts";

import { raio, severidade, superficie, texto } from "../../theme/theme";

interface TagStatusChartProps {
    normais: number;
    anomalas: number;
    semPerfil: number;
    semValorAtual: number;
}

function TagStatusChart({
    normais,
    anomalas,
    semPerfil,
    semValorAtual,
}: TagStatusChartProps) {
    const data = [
        { name: "Normais", value: normais, color: severidade.baixa.cor },
        { name: "Anômalas", value: anomalas, color: severidade.alta.cor },
        { name: "Sem perfil", value: semPerfil, color: severidade.media.cor },
        { name: "Sem valor", value: semValorAtual, color: texto.apagado },
    ].filter((item) => item.value > 0);

    return (
        <Box sx={{ height: 260 }}>
            <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                    <Pie
                        data={data}
                        dataKey="value"
                        nameKey="name"
                        innerRadius={65}
                        outerRadius={95}
                        paddingAngle={4}
                        stroke="none"
                    >
                        {data.map((entry) => (
                            <Cell key={entry.name} fill={entry.color} />
                        ))}
                    </Pie>

                    <Tooltip
                        contentStyle={{
                            backgroundColor: superficie.elevada,
                            border: `1px solid ${superficie.borda}`,
                            borderRadius: raio.controle,
                        }}
                        itemStyle={{ color: texto.principal }}
                    />
                </PieChart>
            </ResponsiveContainer>

            <Typography color="text.secondary" align="center">
                Distribuição das tags monitoradas
            </Typography>
        </Box>
    );
}

export default TagStatusChart;