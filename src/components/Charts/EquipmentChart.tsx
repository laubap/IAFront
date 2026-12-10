import { Box } from "@mui/material";
import {
    BarChart,
    Bar,
    XAxis,
    YAxis,
    Tooltip,
    ResponsiveContainer,
    CartesianGrid,
} from "recharts";

import { corSerie, raio, superficie, texto } from "../../theme/theme";

interface EquipamentoResumo {
    nome: string;
    criticidade: string | null;
}

interface EquipmentChartProps {
    equipamentos: EquipamentoResumo[];
}

function EquipmentChart({ equipamentos }: EquipmentChartProps) {
    const data = equipamentos.map((equipamento) => ({
        nome: equipamento.nome,
        criticidade:
            equipamento.criticidade?.toLowerCase() === "alta"
                ? 3
                : equipamento.criticidade?.toLowerCase() === "media" ||
                    equipamento.criticidade?.toLowerCase() === "média"
                  ? 2
                  : 1,
    }));

    return (
        <Box sx={{ height: 280 }}>
            <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data}>
                    <CartesianGrid strokeDasharray="3 3" stroke={superficie.borda} />
                    <XAxis dataKey="nome" stroke={texto.secundario} />
                    <YAxis stroke={texto.secundario} />
                    <Tooltip
                        cursor={{ fill: superficie.hover }}
                        contentStyle={{
                            backgroundColor: superficie.elevada,
                            border: `1px solid ${superficie.borda}`,
                            borderRadius: raio.controle,
                        }}
                        itemStyle={{ color: texto.principal }}
                    />
                    <Bar dataKey="criticidade" fill={corSerie.medido} radius={[8, 8, 0, 0]} />
                </BarChart>
            </ResponsiveContainer>
        </Box>
    );
}

export default EquipmentChart;