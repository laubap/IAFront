import type { ReactNode } from "react";
import { Link as RouterLink } from "react-router-dom";
import { Alert, Box, Button, Typography } from "@mui/material";

import NomeTag from "../../components/NomeTag/NomeTag";

export interface ResultadoLote {
    cadastradas: string[];
    jaExistiam: string[];
    comErro: { tagName: string; motivo: string }[];
}

function tags(quantidade: number): string {
    return `${quantidade.toLocaleString("pt-BR")} ${quantidade === 1 ? "tag" : "tags"}`;
}

function Grupo({
    titulo,
    nomes,
    detalheDe,
}: {
    titulo: string;
    nomes: string[];
    detalheDe?: (indice: number) => ReactNode;
}) {
    if (nomes.length === 0) return null;

    return (
        <Box sx={{ mt: 1.5 }}>
            <Typography sx={{ fontWeight: 600 }}>
                {titulo}: {nomes.length.toLocaleString("pt-BR")}
            </Typography>
            <Box component="ul" sx={{ m: 0, pl: 2.5, maxHeight: 200, overflowY: "auto" }}>
                {nomes.map((nome, indice) => (
                    <li key={nome}>
                        <NomeTag tag={nome} />
                        {detalheDe?.(indice)}
                    </li>
                ))}
            </Box>
        </Box>
    );
}

// Fim do cadastro em lote. O próximo passo é importar a configuração técnica; o treino vem depois.
function ResumoCadastro({ resultado }: { resultado: ResultadoLote }) {
    const { cadastradas, jaExistiam, comErro } = resultado;

    // Uma tag só: o treino já abre com ela escolhida.
    const prontas = [...cadastradas, ...jaExistiam];
    const treino =
        prontas.length === 1
            ? `/configuracao/treino-perfil?tag=${encodeURIComponent(prontas[0])}`
            : "/configuracao/treino-perfil";

    return (
        <Alert
            variant="outlined"
            severity={comErro.length === 0 ? "success" : prontas.length === 0 ? "error" : "warning"}
            sx={{ color: "text.primary", "& .MuiAlert-message": { flexGrow: 1, minWidth: 0 } }}
        >
            <Typography sx={{ fontWeight: 600 }}>
                {cadastradas.length === 0
                    ? "Nenhuma tag nova cadastrada."
                    : `${tags(cadastradas.length)} ${cadastradas.length === 1 ? "cadastrada" : "cadastradas"}.`}
            </Typography>

            <Grupo titulo="Cadastradas" nomes={cadastradas} />
            <Grupo titulo="Já existiam" nomes={jaExistiam} />
            <Grupo
                titulo="Com erro"
                nomes={comErro.map((item) => item.tagName)}
                detalheDe={(indice) => `: ${comErro[indice].motivo}`}
            />

            {comErro.length > 0 && (
                <Typography variant="body2" sx={{ mt: 1.5, color: "text.secondary" }}>
                    As tags com erro continuam selecionadas, para tentar de novo.
                </Typography>
            )}

            {prontas.length > 0 && (
                <Box sx={{ display: "flex", gap: 1.5, flexWrap: "wrap", mt: 2 }}>
                    <Button variant="contained" component={RouterLink} to="/configuracao/configuracao-tecnica">
                        Importar configuração técnica
                    </Button>
                    <Button variant="outlined" component={RouterLink} to={treino}>
                        Treinar tags
                    </Button>
                </Box>
            )}
        </Alert>
    );
}

export default ResumoCadastro;
