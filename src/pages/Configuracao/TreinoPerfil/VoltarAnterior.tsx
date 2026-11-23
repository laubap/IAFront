import { Alert, AlertTitle, Box, Button, Tooltip, Typography } from "@mui/material";

import type { PerfilTagConsulta } from "../../../services/treinoPerfil";
import ConfirmarAlteracaoDialog from "./ConfirmarAlteracaoDialog";
import { faixaEmTexto, faixaNormal, perfilSemNegativos } from "./faixaNormal";
import { formatarDataHora } from "./formatar";
import { TEXTO_TRAVA } from "./textosAjuda";

// "Voltar ao anterior": restaura a versão anterior da tag (POST restaurar-anterior com o carimbo).
// Voltar de novo desfaz. Usa o resumo da versaoAnterior do GET do perfil.

export type ResultadoVoltar =
    | { tipo: "voltou"; hora: string }
    | { tipo: "perfil_mudou" | "sem_versao_anterior" | "sem_perfil_atual" | "erro"; mensagem: string };

interface BotaoVoltarProps {
    consulta: PerfilTagConsulta | null | undefined;
    permitido: boolean;
    desabilitado: boolean;
    aoClicar: () => void;
}

// Botão da linha de resumo. Desabilitado, explica o motivo ao passar o mouse.
export function BotaoVoltar({ consulta, permitido, desabilitado, aoClicar }: BotaoVoltarProps) {
    const motivo = !consulta?.versaoAnterior
        ? "Não há perfil anterior guardado para esta tag."
        : !permitido
          ? TEXTO_TRAVA
          : null;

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
    aoRecarregar: () => void;
}

export function AvisoResultadoVoltar({ resultado, aoRecarregar }: AvisoResultadoVoltarProps) {
    if (resultado.tipo === "voltou") {
        return (
            <Alert variant="outlined" severity="success" sx={{ color: "text.primary" }}>
                Perfil anterior restaurado em {formatarDataHora(resultado.hora)}. A detecção desta tag volta a usá-lo a
                partir da próxima leitura. Para desfazer, use "Voltar ao anterior" de novo.
            </Alert>
        );
    }

    const recarregar = (
        <Button color="inherit" size="small" onClick={aoRecarregar}>
            Recarregar
        </Button>
    );

    if (resultado.tipo === "perfil_mudou") {
        return (
            <Alert variant="outlined" severity="error" sx={{ color: "text.primary" }} action={recarregar}>
                <AlertTitle sx={{ color: "error.main" }}>O perfil mudou, recarregue</AlertTitle>
                O perfil desta tag foi alterado depois que esta tela o leu. Nada foi alterado agora.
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
            Não há perfil anterior para voltar nesta tag. Nada foi alterado.
        </Alert>
    );
}

interface VoltarAnteriorDialogProps {
    consulta: PerfilTagConsulta | null | undefined;
    unidade?: string;
    aberto: boolean;
    processando: boolean;
    aoConfirmar: () => void;
    aoFechar: () => void;
}

function VoltarAnteriorDialog({ consulta, unidade, aberto, processando, aoConfirmar, aoFechar }: VoltarAnteriorDialogProps) {
    const anterior = consulta?.versaoAnterior;
    if (!consulta || !anterior) return null;

    // O resumo da versão não traz o mínimo: o corte em zero segue o perfil de hoje da mesma tag.
    const cortar = perfilSemNegativos(consulta.perfil);
    const faixaHoje = faixaEmTexto(faixaNormal(consulta.perfil, cortar), unidade);
    const faixaAnterior = faixaEmTexto(faixaNormal(anterior, cortar), unidade);

    return (
        <ConfirmarAlteracaoDialog
            aberto={aberto}
            titulo="Voltar ao perfil anterior?"
            textoConfirmar="Sim, voltar"
            processando={processando}
            aoConfirmar={aoConfirmar}
            aoCancelar={aoFechar}
        >
            <Box>
                <Typography sx={{ mb: 1 }}>
                    Hoje a IA considera normal entre {faixaHoje}. Voltando, ela passará a considerar normal{" "}
                    <b>entre {faixaAnterior}</b> (perfil de {formatarDataHora(anterior.dataTreinamento)}),
                    aproximadamente.
                </Typography>

                <Typography variant="body2" sx={{ color: "text.secondary" }}>
                    Dá para desfazer: usar "Voltar ao anterior" de novo traz de volta o perfil de hoje.
                </Typography>
            </Box>
        </ConfirmarAlteracaoDialog>
    );
}

export default VoltarAnteriorDialog;
