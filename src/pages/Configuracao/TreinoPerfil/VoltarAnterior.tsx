import type { ReactNode } from "react";
import { Alert, AlertTitle, Box, Button, Tooltip, Typography } from "@mui/material";

import type { Trava } from "../../../utils/trava";
import ConfirmarAlteracaoDialog from "./ConfirmarAlteracaoDialog";
import { formatarDataHora } from "./formatar";

// "Voltar ao anterior": restaura a versão anterior (POST restaurar-anterior com o carimbo).
// Voltar de novo desfaz. Genérico: os textos vêm da tela (perfil ou relação entre tags).

export type ResultadoVoltar =
    | { tipo: "voltou"; hora: string }
    // mudou = 409 (o item mudou depois que a tela o leu); sem_anterior = 404 sem versão para voltar.
    | { tipo: "mudou" | "sem_anterior" | "erro"; mensagem: string };

export interface TextosResultadoVoltar {
    // Recebe a hora já formatada.
    voltou: (hora: string) => string;
    tituloMudou: string;
    textoMudou: string;
    semAnterior: string;
}

interface BotaoVoltarProps {
    temAnterior: boolean;
    // Motivo mostrado quando não há versão anterior.
    textoSemAnterior: string;
    permitido: boolean;
    // Mostrada quando a gravação está travada (utils/trava).
    trava: Trava;
    desabilitado: boolean;
    aoClicar: () => void;
}

// Botão da linha de resumo. Desabilitado, explica o motivo ao passar o mouse.
export function BotaoVoltar({
    temAnterior,
    textoSemAnterior,
    permitido,
    trava,
    desabilitado,
    aoClicar,
}: BotaoVoltarProps) {
    const motivo = !temAnterior ? textoSemAnterior : !permitido ? `${trava.texto}. ${trava.dica}` : null;

    const botao = (
        <Button size="small" color="inherit" disabled={Boolean(motivo) || desabilitado} onClick={aoClicar}>
            Voltar ao anterior
        </Button>
    );

    return motivo ? (
        <Tooltip title={motivo} arrow>
            <span>{botao}</span>
        </Tooltip>
    ) : (
        botao
    );
}

interface AvisoResultadoVoltarProps {
    resultado: ResultadoVoltar;
    textos: TextosResultadoVoltar;
    aoRecarregar: () => void;
}

export function AvisoResultadoVoltar({ resultado, textos, aoRecarregar }: AvisoResultadoVoltarProps) {
    if (resultado.tipo === "voltou") {
        return (
            <Alert variant="outlined" severity="success" sx={{ color: "text.primary" }}>
                {textos.voltou(formatarDataHora(resultado.hora))}
            </Alert>
        );
    }

    const recarregar = (
        <Button color="inherit" size="small" onClick={aoRecarregar}>
            Recarregar
        </Button>
    );

    if (resultado.tipo === "mudou") {
        return (
            <Alert variant="outlined" severity="error" sx={{ color: "text.primary" }} action={recarregar}>
                <AlertTitle sx={{ color: "error.main" }}>{textos.tituloMudou}</AlertTitle>
                {textos.textoMudou}
            </Alert>
        );
    }

    if (resultado.tipo === "erro") {
        return (
            <Alert variant="outlined" severity="error" sx={{ color: "text.primary" }}>
                Não foi possível voltar: {resultado.mensagem}
            </Alert>
        );
    }

    return (
        <Alert variant="outlined" severity="error" sx={{ color: "text.primary" }} action={recarregar}>
            {textos.semAnterior}
        </Alert>
    );
}

interface VoltarAnteriorDialogProps {
    titulo: string;
    // O que muda ao voltar (montado pela tela).
    resumo: ReactNode;
    textoDesfazer: string;
    aberto: boolean;
    processando: boolean;
    aoConfirmar: () => void;
    aoFechar: () => void;
}

function VoltarAnteriorDialog({
    titulo,
    resumo,
    textoDesfazer,
    aberto,
    processando,
    aoConfirmar,
    aoFechar,
}: VoltarAnteriorDialogProps) {
    return (
        <ConfirmarAlteracaoDialog
            aberto={aberto}
            titulo={titulo}
            textoConfirmar="Sim, voltar"
            processando={processando}
            aoConfirmar={aoConfirmar}
            aoCancelar={aoFechar}
        >
            <Box>
                <Typography sx={{ mb: 1 }}>{resumo}</Typography>

                <Typography variant="body2" sx={{ color: "text.secondary" }}>
                    {textoDesfazer}
                </Typography>
            </Box>
        </ConfirmarAlteracaoDialog>
    );
}

export default VoltarAnteriorDialog;
