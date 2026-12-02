import { Link as RouterLink } from "react-router-dom";
import { Alert, Box, Button, Typography } from "@mui/material";

import GrupoTags from "./GrupoTags";

export interface ResultadoLote {
    cadastradas: string[];
    // Estavam desativadas: o cadastro religou o iaAtiva.
    reativadas: string[];
    jaExistiam: string[];
    comErro: { tagName: string; motivo: string }[];
}

function tags(quantidade: number): string {
    return `${quantidade.toLocaleString("pt-BR")} ${quantidade === 1 ? "tag" : "tags"}`;
}

// "2 tags cadastradas e 1 tag reativada."
function titulo(cadastradas: number, reativadas: number): string {
    const partes = [
        cadastradas > 0 ? `${tags(cadastradas)} ${cadastradas === 1 ? "cadastrada" : "cadastradas"}` : null,
        reativadas > 0 ? `${tags(reativadas)} ${reativadas === 1 ? "reativada" : "reativadas"}` : null,
    ].filter((parte) => parte !== null);
    return partes.length === 0 ? "Nenhuma tag nova cadastrada." : `${partes.join(" e ")}.`;
}

// Fim do cadastro em lote. O próximo passo é importar a configuração técnica; o treino vem depois.
function ResumoCadastro({ resultado }: { resultado: ResultadoLote }) {
    const { cadastradas, reativadas, jaExistiam, comErro } = resultado;

    // Uma tag só: o treino já abre com ela escolhida.
    const prontas = [...cadastradas, ...reativadas, ...jaExistiam];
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
                {titulo(cadastradas.length, reativadas.length)}
            </Typography>

            <GrupoTags titulo="Cadastradas" nomes={cadastradas} />
            <GrupoTags titulo="Reativadas" nomes={reativadas} />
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
