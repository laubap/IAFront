import { useState } from "react";
import type { ReactNode } from "react";
import { Alert, AlertTitle, Box, Button, Typography } from "@mui/material";

import AvisoTrava from "../../../components/AvisoTrava/AvisoTrava";
import type { Trava } from "../../../utils/trava";
import type { AvisoTreinoPerfil } from "../../../services/treinoPerfil";
import { AvisosSimulacao } from "./AvisosSimulacao";
import ConfirmarAlteracaoDialog from "./ConfirmarAlteracaoDialog";
import { formatarDataHora } from "./formatar";
import type { ContextoAviso } from "./textosAvisos";

// Genérico: os textos e o resumo do que muda vêm da tela (perfil ou relação entre tags).

export type ResultadoAplicar =
    | { tipo: "aplicado"; hora: string }
    // mudou = 409 (o item mudou depois da prévia).
    | { tipo: "previa_vencida" | "mudou" | "erro"; mensagem: string };

export interface TextosAplicar {
    botao: string;
    tituloConfirmar: string;
    tituloMudou: string;
    textoMudou: string;
}

interface PassoAplicarProps {
    // Frase acima do botão: o que passa a valer ao aplicar.
    resumo: ReactNode;
    // 1º parágrafo do diálogo de confirmação.
    resumoConfirmacao: ReactNode;
    // Aviso em amarelo acima do resumo e no diálogo (ex.: a relação inativa volta a ficar ativa); opcional.
    avisoAntes?: ReactNode;
    // Última linha do diálogo (como desfazer).
    textoDesfazer: string;
    // Avisos da prévia (com a tag, quando a API manda) e os textos da tela ("perfil" por padrão).
    avisos: (AvisoTreinoPerfil & { tag?: string | null })[];
    informacoes: AvisoTreinoPerfil[];
    contextoAvisos?: ContextoAviso;
    validaAte: string | null;
    textos: TextosAplicar;
    restanteMs: number | null;
    permitido: boolean;
    // Mostrada quando a gravação está travada (utils/trava).
    trava: Trava;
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

// Aplicar (antes de aplicar): grava exatamente a prévia, depois de confirmar.
function PassoAplicar({
    resumo,
    resumoConfirmacao,
    avisoAntes,
    textoDesfazer,
    avisos,
    informacoes,
    contextoAvisos = "perfil",
    validaAte,
    textos,
    restanteMs,
    permitido,
    trava,
    processando,
    resultado,
    aoAplicar,
    aoGerarOutra,
    aoRecarregarEGerar,
}: PassoAplicarProps) {
    const [confirmando, setConfirmando] = useState(false);

    const vencida = restanteMs === null || restanteMs <= 0;
    // Depois de um 409 a prévia não serve mais (o id foi consumido ou se perdeu).
    const inutilizada = resultado?.tipo === "previa_vencida" || resultado?.tipo === "mudou";

    async function confirmar() {
        await aoAplicar();
        setConfirmando(false);
    }

    return (
        <Box>
            {avisoAntes && (
                <Alert variant="outlined" severity="warning" sx={{ mb: 2, color: "text.primary" }}>
                    {avisoAntes}
                </Alert>
            )}

            <Typography sx={{ mb: 2, color: "text.primary" }}>{resumo}</Typography>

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

            {resultado?.tipo === "mudou" && (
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
                    <AlertTitle sx={{ color: "error.main" }}>{textos.tituloMudou}</AlertTitle>
                    {textos.textoMudou}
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
                    {textos.botao}
                </Button>

                {!inutilizada && !vencida && (
                    <Typography variant="body2" sx={{ color: "text.secondary" }}>
                        A prévia vale até {formatarDataHora(validaAte)} (faltam {formatarRestante(restanteMs ?? 0)}).
                    </Typography>
                )}
            </Box>

            {!permitido && <AvisoTrava trava={trava} />}

            <ConfirmarAlteracaoDialog
                aberto={confirmando}
                titulo={textos.tituloConfirmar}
                textoConfirmar="Sim, aplicar"
                processando={processando}
                aoConfirmar={confirmar}
                aoCancelar={() => setConfirmando(false)}
            >
                {avisoAntes && (
                    <Alert variant="outlined" severity="warning" sx={{ mb: 2, color: "text.primary" }}>
                        {avisoAntes}
                    </Alert>
                )}

                <Typography sx={{ mb: 2 }}>{resumoConfirmacao}</Typography>

                <Typography variant="subtitle2" sx={{ mb: 1 }}>
                    Pontos de atenção da prévia
                </Typography>
                <AvisosSimulacao avisos={avisos} informacoes={informacoes} contexto={contextoAvisos} />

                <Typography variant="body2" sx={{ mt: 2, color: "text.secondary" }}>
                    {textoDesfazer}
                </Typography>
            </ConfirmarAlteracaoDialog>
        </Box>
    );
}

export default PassoAplicar;
