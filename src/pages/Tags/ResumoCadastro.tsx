import { Link as RouterLink } from "react-router-dom";
import { Alert, Button, Typography } from "@mui/material";

import ProximoPasso from "../../components/ProximoPasso/ProximoPasso";
import { caminhoTreinoLote } from "../Configuracao/TreinoPerfil/linhaLote";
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

    // O treino em lote já abre com as tags do lote marcadas.
    const prontas = [...cadastradas, ...reativadas, ...jaExistiam];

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
                <ProximoPasso
                    texto="Importar a configuração técnica"
                    para="/configuracao/configuracao-tecnica"
                    detalhe={`Depois, "Treinar tags" abre o treino em lote com ${
                        prontas.length === 1 ? "esta tag marcada" : `estas ${prontas.length} tags marcadas`
                    }.`}
                >
                    <Button variant="outlined" component={RouterLink} to={caminhoTreinoLote(prontas)}>
                        Treinar tags
                    </Button>
                </ProximoPasso>
            )}
        </Alert>
    );
}

export default ResumoCadastro;
