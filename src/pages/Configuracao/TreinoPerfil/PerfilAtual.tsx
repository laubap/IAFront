import { Alert, Box, CircularProgress, Typography } from "@mui/material";

import type { PerfilTagConsulta } from "../../../services/treinoPerfil";
import DetalhesTecnicos from "./DetalhesTecnicos";
import {
    faixaEmTexto,
    faixaFoiCortada,
    faixaNormal,
    LEGENDA_APROXIMACAO,
    numeroSimples,
    perfilSemNegativos,
    TEXTO_CORTE_PERFIL,
} from "./faixaNormal";
import { formatarDataHora, formatarNumero, formatarPercentual } from "./formatar";

// "Origem" diz qual operação substituiu o conteúdo guardado na versão.
const ORIGENS: Record<string, string> = {
    gravacao: "gravação de uma simulação",
    treino_24h: "treino de 24 h",
    retreino_24h: "retreino de 24 h",
    restauracao: "voltar ao anterior",
};

interface PerfilAtualProps {
    // undefined = carregando; null = tag sem perfil.
    consulta: PerfilTagConsulta | null | undefined;
    erro: string | null;
    unidade?: string;
}

function Linha({ rotulo, valor }: { rotulo: string; valor: string }) {
    return (
        <Typography variant="body2">
            <Box component="span" sx={{ color: "text.secondary" }}>
                {rotulo}:
            </Box>{" "}
            {valor}
        </Typography>
    );
}

// Como a IA vê a tag hoje, em linguagem simples; números técnicos no bloco recolhível.
function PerfilAtual({ consulta, erro, unidade }: PerfilAtualProps) {
    if (erro) return <Alert severity="error">Não foi possível ler o perfil de hoje: {erro}</Alert>;

    if (consulta === undefined) return <CircularProgress size={24} />;

    if (consulta === null) {
        return (
            <Alert severity="info">
                Esta tag ainda não tem perfil: a IA ainda não sabe o que é normal para ela. A prévia funciona
                normalmente.
            </Alert>
        );
    }

    const { perfil, versaoAnterior } = consulta;
    const sufixo = unidade ? ` ${unidade}` : "";
    const faixa = faixaNormal(perfil, perfilSemNegativos(perfil));

    return (
        <Box>
            <Typography sx={{ fontSize: 17 }}>
                Hoje a IA considera normal <b>entre {faixaEmTexto(faixa, unidade)}</b>{" "}
                <Typography component="span" variant="body2" color="text.secondary">
                    (aproximado)
                </Typography>
                .
            </Typography>

            <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
                Valor típico {numeroSimples(perfil.media)}{sufixo}, variação normal ± {numeroSimples(perfil.desvioPadrao)}
                {sufixo}. Perfil de {formatarDataHora(perfil.dataTreinamento)}.
            </Typography>

            {versaoAnterior && (
                <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
                    Há uma versão anterior guardada (de {formatarDataHora(versaoAnterior.dataTreinamento)}), para a qual
                    é possível voltar.
                </Typography>
            )}

            <DetalhesTecnicos>
                <Box sx={{ display: "flex", flexDirection: "column", gap: 0.5 }}>
                    <Linha rotulo="Média" valor={formatarNumero(perfil.media)} />
                    <Linha rotulo="Desvio padrão" valor={formatarNumero(perfil.desvioPadrao)} />
                    <Linha rotulo="Variação mínima relevante (deadband)" valor={formatarNumero(perfil.variacaoMinimaRelevante)} />
                    <Linha rotulo="Confiança do deadband" valor={formatarPercentual(perfil.confiancaDeadband)} />
                    <Linha
                        rotulo="Pontos"
                        valor={`${perfil.totalRegistrosUsados} usados de ${perfil.totalRegistrosHistorico} (${perfil.totalOutliersRemovidos} removidos)`}
                    />
                    <Linha rotulo="% de zeros" valor={formatarPercentual(perfil.percentualZeros)} />
                    <Linha
                        rotulo="Versão anterior"
                        valor={
                            versaoAnterior
                                ? `id ${versaoAnterior.id}, média ${formatarNumero(versaoAnterior.media)}, desvio ` +
                                  `${formatarNumero(versaoAnterior.desvioPadrao)}, substituída por ` +
                                  `${ORIGENS[versaoAnterior.origem] ?? versaoAnterior.origem} em ` +
                                  `${formatarDataHora(versaoAnterior.dataVersao)}`
                                : "nenhuma"
                        }
                    />
                    <Linha rotulo="Carimbo" valor={consulta.carimbo} />
                    <Typography variant="caption" color="text.secondary" sx={{ mt: 1 }}>
                        Os 4 primeiros são os campos que a detecção lê. {LEGENDA_APROXIMACAO}
                        {faixaFoiCortada(faixa)
                            ? ` ${TEXTO_CORTE_PERFIL} (mínimo ${formatarNumero(perfil.minimo)}; sem o corte, ` +
                              `${formatarNumero(faixa.minSemCorte)}).`
                            : ""}
                    </Typography>
                </Box>
            </DetalhesTecnicos>
        </Box>
    );
}

export default PerfilAtual;
