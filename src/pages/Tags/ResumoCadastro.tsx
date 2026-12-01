import { Link as RouterLink } from "react-router-dom";
import { Alert, Box, Button, Typography } from "@mui/material";

import GrupoTags from "./GrupoTags";

export interface ResultadoLote {
    cadastradas: string[];
    jaExistiam: string[];
    comErro: { tagName: string; motivo: string }[];
}

function tags(quantidade: number): string {
    return `${quantidade.toLocaleString("pt-BR")} ${quantidade === 1 ? "tag" : "tags"}`;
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

            <GrupoTags titulo="Cadastradas" nomes={cadastradas} />
            <GrupoTags titulo="Já existiam" nomes={jaExistiam} />
            <GrupoTags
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
