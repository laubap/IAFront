import { Alert, AlertTitle, Box, Button, Divider, Typography } from "@mui/material";

import type { PerfilTagConsulta } from "../../../services/treinoPerfil";
import AvisoTrava from "./AvisoTrava";
import ConfirmarAlteracaoDialog from "./ConfirmarAlteracaoDialog";
import { faixaEmTexto, faixaNormal, perfilSemNegativos } from "./faixaNormal";
import { formatarDataHora } from "./formatar";

export type ResultadoVoltar =
    | { tipo: "voltou"; hora: string }
    | { tipo: "perfil_mudou" | "sem_versao_anterior" | "sem_perfil_atual" | "erro"; mensagem: string };

interface VoltarAnteriorProps {
    consulta: PerfilTagConsulta | null;
    unidade?: string;
    permitido: boolean;
    processando: boolean;
    resultado: ResultadoVoltar | null;
    dialogAberto: boolean;
    aoAbrir: () => void;
    aoFechar: () => void;
    aoConfirmar: () => void;
    aoRecarregar: () => void;
}

// "Voltar ao anterior": restaura a versão anterior da tag (POST restaurar-anterior com o carimbo).
// Voltar de novo desfaz. Usa o resumo da versaoAnterior do GET do perfil.
function VoltarAnterior({
    consulta,
    unidade,
    permitido,
    processando,
    resultado,
    dialogAberto,
    aoAbrir,
    aoFechar,
    aoConfirmar,
    aoRecarregar,
}: VoltarAnteriorProps) {
    const anterior = consulta?.versaoAnterior ?? null;
    // O resumo da versão não traz o mínimo: o corte em zero segue o perfil de hoje da mesma tag.
    const cortar = consulta ? perfilSemNegativos(consulta.perfil) : false;
    const faixaHoje = consulta ? faixaEmTexto(faixaNormal(consulta.perfil, cortar), unidade) : "";
    const faixaAnterior = anterior ? faixaEmTexto(faixaNormal(anterior, cortar), unidade) : "";

    return (
        <Box>
            <Divider sx={{ my: 2 }} />

            <Typography variant="subtitle1" sx={{ fontWeight: 600, mb: 1 }}>
                Voltar ao anterior
            </Typography>

            {resultado?.tipo === "voltou" && (
                <Alert severity="success" sx={{ mb: 2 }}>
                    <AlertTitle>Perfil anterior restaurado em {formatarDataHora(resultado.hora)}</AlertTitle>
                    A detecção desta tag volta a usá-lo a partir da próxima leitura. Para desfazer, use "Voltar ao
                    anterior" de novo.
                </Alert>
            )}

            {resultado?.tipo === "perfil_mudou" && (
                <Alert
                    severity="error"
                    sx={{ mb: 2 }}
                    action={
                        <Button color="inherit" size="small" onClick={aoRecarregar}>
                            Recarregar
                        </Button>
                    }
                >
                    <AlertTitle>O perfil mudou, recarregue</AlertTitle>
                    O perfil desta tag foi alterado depois que esta tela o leu. Nada foi alterado agora. Recarregue e
                    tente de novo.
                </Alert>
            )}

            {(resultado?.tipo === "sem_versao_anterior" || resultado?.tipo === "sem_perfil_atual") && (
                <Alert
                    severity="error"
                    sx={{ mb: 2 }}
                    action={
                        <Button color="inherit" size="small" onClick={aoRecarregar}>
                            Recarregar
                        </Button>
                    }
                >
                    Não há perfil anterior para voltar nesta tag. Nada foi alterado.
                </Alert>
            )}

            {resultado?.tipo === "erro" && (
                <Alert severity="error" sx={{ mb: 2 }}>
                    Não foi possível voltar: {resultado.mensagem}
                </Alert>
            )}

            <Typography variant="body2" color="text.secondary" sx={{ mb: 1.5 }}>
                {!consulta
                    ? "Esta tag não tem perfil: não há o que voltar."
                    : anterior
                      ? `Perfil anterior: de ${formatarDataHora(anterior.dataTreinamento)}, que considerava normal ` +
                        `entre ${faixaAnterior} (aproximado).`
                      : "Não há perfil anterior guardado para esta tag."}
            </Typography>

            <Button variant="outlined" color="warning" disabled={!permitido || !anterior || processando} onClick={aoAbrir}>
                Voltar ao anterior
            </Button>

            {!permitido && <AvisoTrava />}

            {consulta && anterior && (
                <ConfirmarAlteracaoDialog
                    aberto={dialogAberto}
                    titulo="Voltar ao perfil anterior?"
                    textoConfirmar="Sim, voltar"
                    processando={processando}
                    aoConfirmar={aoConfirmar}
                    aoCancelar={aoFechar}
                >
                    <Typography sx={{ mb: 1 }}>
                        Hoje a IA considera normal entre {faixaHoje}. Voltando, ela passará a considerar normal{" "}
                        <b>entre {faixaAnterior}</b> (perfil de {formatarDataHora(anterior.dataTreinamento)}),
                        aproximadamente.
                    </Typography>

                    <Typography variant="body2" color="text.secondary">
                        Dá para desfazer: usar "Voltar ao anterior" de novo traz de volta o perfil de hoje.
                    </Typography>
                </ConfirmarAlteracaoDialog>
            )}
        </Box>
    );
}

export default VoltarAnterior;
