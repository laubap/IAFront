import { Box, Typography } from "@mui/material";
import {
    PieChart,
    Pie,
    Cell,
    Tooltip,
    ResponsiveContainer,
} from "recharts";

import { raio, severidade, superficie, texto } from "../../theme/theme";

interface AnomalyChartProps {
    totalAnomalias: number;
    totalTags: number;
}

function AnomalyChart({ totalAnomalias, totalTags }: AnomalyChartProps) {
    const normais = Math.max(totalTags - totalAnomalias, 0);

    const data = [
        { name: "Normais", value: normais, color: severidade.baixa.cor },
        { name: "Anomalias", value: totalAnomalias, color: severidade.alta.cor },
    ];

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
                Distribuição entre tags normais e anômalas
            </Typography>
        </Box>
    );
}

export default AnomalyChart;