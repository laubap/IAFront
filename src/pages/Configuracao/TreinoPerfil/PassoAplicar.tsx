import { useState } from "react";
import { Alert, AlertTitle, Box, Button, Typography } from "@mui/material";

import type { SimulacaoPerfil } from "../../../services/treinoPerfil";
import { AvisosSimulacao } from "./AvisosSimulacao";
import ConfirmarAlteracaoDialog from "./ConfirmarAlteracaoDialog";
import { faixaEmTexto, faixaNormal } from "./faixaNormal";
import { formatarDataHora } from "./formatar";
import { TEXTO_TRAVA } from "./textosAjuda";

export type ResultadoAplicar =
    | { tipo: "aplicado"; hora: string }
    | { tipo: "previa_vencida" | "perfil_mudou" | "erro"; mensagem: string };

interface PassoAplicarProps {
    previa: SimulacaoPerfil;
    unidade?: string;
    cortarEmZero: boolean;
    restanteMs: number | null;
    permitido: boolean;
    processando: boolean;
    resultado: ResultadoAplicar | null;
    aoAplicar: () => Promise<void>;
    aoGerarOutra: () => void;
    aoRecarregarEGerar: () => void;
}

function formatarRestante(ms: number): string {
    const segundos = Math.max(0, Math.floor(ms / 1000));
    return `${Math.floor(segundos / 60)}:${String(segundos % 60).padStart(2, "0")}`;
}

const alertaErro = { color: "text.primary", mb: 2 };

// ④ Aplicar (antes de aplicar): grava exatamente a prévia, depois de confirmar.
function PassoAplicar({
    previa,
    unidade,
    cortarEmZero,
    restanteMs,
    permitido,
    processando,
    resultado,
    aoAplicar,
    aoGerarOutra,
    aoRecarregarEGerar,
}: PassoAplicarProps) {
    const [confirmando, setConfirmando] = useState(false);

    const vencida = restanteMs === null || restanteMs <= 0;
    // Depois de um 409 a prévia não serve mais (o id foi consumido ou se perdeu).
    const inutilizada = resultado?.tipo === "previa_vencida" || resultado?.tipo === "perfil_mudou";

    const nova = previa.candidato ? faixaEmTexto(faixaNormal(previa.candidato, cortarEmZero), unidade) : "";
    const hoje = previa.perfilAtual ? faixaEmTexto(faixaNormal(previa.perfilAtual, cortarEmZero), unidade) : null;

    async function confirmar() {
        await aoAplicar();
        setConfirmando(false);
    }

    return (
        <Box>
            <Typography sx={{ mb: 2, color: "text.primary" }}>
                Ao aplicar, a IA passa a considerar normal <b>entre {nova}</b>
                {hoje ? ` (hoje: entre ${hoje})` : ""} para a tag <b>{previa.tagName}</b>.
            </Typography>

            {resultado?.tipo === "previa_vencida" && (
                <Alert
                    variant="outlined"
                    severity="error"
                    sx={alertaErro}
                    action={
                        <Button color="inherit" size="small" onClick={aoGerarOutra}>
                            Gerar outra prévia
                        </Button>
                    }
                >
                    <AlertTitle sx={{ color: "error.main" }}>A prévia venceu, gere outra</AlertTitle>
                    Ela passou do prazo ou se perdeu (por exemplo, se a IAApi reiniciou). Nada foi aplicado.
                </Alert>
            )}

            {resultado?.tipo === "perfil_mudou" && (
                <Alert
                    variant="outlined"
                    severity="error"
                    sx={alertaErro}
                    action={
                        <Button color="inherit" size="small" onClick={aoRecarregarEGerar}>
                            Recarregar
                        </Button>
                    }
                >
                    <AlertTitle sx={{ color: "error.main" }}>O perfil mudou, recarregue</AlertTitle>
                    O perfil desta tag foi alterado depois da prévia (outra aplicação ou um "voltar ao anterior"). Nada
                    foi aplicado. Recarregue para ver o perfil de hoje e uma prévia nova.
                </Alert>
            )}

            {resultado?.tipo === "erro" && (
                <Alert variant="outlined" severity="error" sx={alertaErro}>
                    Não foi possível aplicar: {resultado.mensagem}
                </Alert>
            )}

            {!inutilizada && vencida && (
                <Alert
                    variant="outlined"
                    severity="warning"
                    sx={alertaErro}
                    action={
                        <Button color="inherit" size="small" onClick={aoGerarOutra}>
                            Gerar outra prévia
                        </Button>
                    }
                >
                    A prévia venceu, gere outra antes de aplicar.
                </Alert>
            )}

            <Box sx={{ display: "flex", alignItems: "center", gap: 2, flexWrap: "wrap" }}>
                <Button
                    variant="contained"
                    disabled={!permitido || vencida || inutilizada || processando}
                    onClick={() => setConfirmando(true)}
                >
                    Aplicar este perfil
                </Button>

                {!inutilizada && !vencida && (
                    <Typography variant="body2" sx={{ color: "text.secondary" }}>
                        A prévia vale até {formatarDataHora(previa.validaAte)} (faltam {formatarRestante(restanteMs ?? 0)}).
                    </Typography>
                )}
            </Box>

            {!permitido && (
                <Typography variant="caption" sx={{ display: "block", mt: 1, color: "text.secondary" }}>
                    {TEXTO_TRAVA}
                </Typography>
            )}

            <ConfirmarAlteracaoDialog
                aberto={confirmando}
                titulo="Aplicar o novo perfil?"
                textoConfirmar="Sim, aplicar"
                processando={processando}
                aoConfirmar={confirmar}
                aoCancelar={() => setConfirmando(false)}
            >
                <Typography sx={{ mb: 2 }}>
                    A IA passará a considerar normal <b>entre {nova}</b>
                    {hoje ? ` (hoje: entre ${hoje})` : ""}, aproximadamente, para a tag <b>{previa.tagName}</b>.
                </Typography>

                <Typography variant="subtitle2" sx={{ mb: 1 }}>
                    Pontos de atenção da prévia
                </Typography>
                <AvisosSimulacao avisos={previa.avisos} informacoes={previa.informacoes} />

                <Typography variant="body2" sx={{ mt: 2, color: "text.secondary" }}>
                    {previa.perfilAtual
                        ? 'Dá para desfazer depois com "Voltar ao anterior".'
                        : "Esta tag ainda não tem perfil: este será o primeiro, e não haverá versão anterior para voltar."}
                </Typography>
            </ConfirmarAlteracaoDialog>
        </Box>
    );
}

export default PassoAplicar;
