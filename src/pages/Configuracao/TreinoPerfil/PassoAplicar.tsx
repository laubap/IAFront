import { useState } from "react";
import { Alert, AlertTitle, Box, Button, Typography } from "@mui/material";

import type { SimulacaoPerfil } from "../../../services/treinoPerfil";
import { AvisosSimulacao } from "./AvisosSimulacao";
import AvisoTrava from "./AvisoTrava";
import ConfirmarAlteracaoDialog from "./ConfirmarAlteracaoDialog";
import { faixaEmTexto, faixaNormal } from "./faixaNormal";
import { formatarDataHora } from "./formatar";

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
    podeVoltar: boolean;
    aoAplicar: () => Promise<void>;
    aoGerarOutra: () => void;
    aoRecarregarEGerar: () => void;
    aoVoltar: () => void;
}

function formatarRestante(ms: number): string {
    const segundos = Math.max(0, Math.floor(ms / 1000));
    return `${Math.floor(segundos / 60)}:${String(segundos % 60).padStart(2, "0")}`;
}

// ④ Aplicar: grava exatamente a prévia (POST treinar-perfil com simulacaoId), depois de confirmar.
function PassoAplicar({
    previa,
    unidade,
    cortarEmZero,
    restanteMs,
    permitido,
    processando,
    resultado,
    podeVoltar,
    aoAplicar,
    aoGerarOutra,
    aoRecarregarEGerar,
    aoVoltar,
}: PassoAplicarProps) {
    const [confirmando, setConfirmando] = useState(false);

    if (resultado?.tipo === "aplicado") {
        return (
            <Alert
                severity="success"
                action={
                    <Button color="inherit" size="small" disabled={!permitido || !podeVoltar} onClick={aoVoltar}>
                        Voltar ao anterior
                    </Button>
                }
            >
                <AlertTitle>Perfil aplicado em {formatarDataHora(resultado.hora)}</AlertTitle>
                A detecção desta tag passa a usar o novo perfil a partir da próxima leitura. Se precisar desfazer, use
                "Voltar ao anterior".
            </Alert>
        );
    }

    const vencida = restanteMs === null || restanteMs <= 0;
    // Depois de um 409 a prévia não serve mais (o id foi consumido ou se perdeu).
    const inutilizada = resultado?.tipo === "previa_vencida" || resultado?.tipo === "perfil_mudou";

    async function confirmar() {
        await aoAplicar();
        setConfirmando(false);
    }

    const nova = previa.candidato ? faixaEmTexto(faixaNormal(previa.candidato, cortarEmZero), unidade) : "";
    const hoje = previa.perfilAtual ? faixaEmTexto(faixaNormal(previa.perfilAtual, cortarEmZero), unidade) : null;

    return (
        <Box>
            {resultado?.tipo === "previa_vencida" && (
                <Alert
                    severity="error"
                    sx={{ mb: 2 }}
                    action={
                        <Button color="inherit" size="small" onClick={aoGerarOutra}>
                            Gerar outra prévia
                        </Button>
                    }
                >
                    <AlertTitle>A prévia venceu, gere outra</AlertTitle>
                    Ela passou do prazo ou se perdeu (por exemplo, se a IAApi reiniciou). Nada foi aplicado.
                </Alert>
            )}

            {resultado?.tipo === "perfil_mudou" && (
                <Alert
                    severity="error"
                    sx={{ mb: 2 }}
                    action={
                        <Button color="inherit" size="small" onClick={aoRecarregarEGerar}>
                            Recarregar
                        </Button>
                    }
                >
                    <AlertTitle>O perfil mudou, recarregue</AlertTitle>
                    O perfil desta tag foi alterado depois da prévia (outra aplicação ou um "voltar ao anterior"). Nada
                    foi aplicado. Recarregue para ver o perfil de hoje e uma prévia nova.
                </Alert>
            )}

            {resultado?.tipo === "erro" && (
                <Alert severity="error" sx={{ mb: 2 }}>
                    Não foi possível aplicar: {resultado.mensagem}
                </Alert>
            )}

            {!inutilizada &&
                (vencida ? (
                    <Alert
                        severity="warning"
                        sx={{ mb: 2 }}
                        action={
                            <Button color="inherit" size="small" onClick={aoGerarOutra}>
                                Gerar outra prévia
                            </Button>
                        }
                    >
                        A prévia venceu, gere outra antes de aplicar.
                    </Alert>
                ) : (
                    <Typography sx={{ mb: 2 }}>
                        Esta prévia pode ser aplicada até {formatarDataHora(previa.validaAte)} (faltam{" "}
                        {formatarRestante(restanteMs ?? 0)}).
                    </Typography>
                ))}

            <Button
                variant="contained"
                color="success"
                disabled={!permitido || vencida || inutilizada || processando}
                onClick={() => setConfirmando(true)}
            >
                Aplicar este perfil
            </Button>

            {!permitido && <AvisoTrava />}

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

                <Typography variant="body2" color="text.secondary" sx={{ mt: 2 }}>
                    {previa.perfilAtual
                        ? 'Dá para desfazer depois com "Voltar ao anterior".'
                        : "Esta tag ainda não tem perfil: este será o primeiro, e não haverá versão anterior para voltar."}
                </Typography>
            </ConfirmarAlteracaoDialog>
        </Box>
    );
}

export default PassoAplicar;
