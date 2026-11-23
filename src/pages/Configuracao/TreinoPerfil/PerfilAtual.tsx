import { Box, Typography } from "@mui/material";

import type { PerfilTagConsulta } from "../../../services/treinoPerfil";
import DetalhesTecnicos from "./DetalhesTecnicos";
import {
    faixaFoiCortada,
    faixaNormal,
    LEGENDA_APROXIMACAO,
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

// Perfil de hoje, para quem é técnico (recolhível). O resumo simples fica na linha do passo ①.
function PerfilAtual({ consulta }: { consulta: PerfilTagConsulta }) {
    const { perfil, versaoAnterior } = consulta;
    const faixa = faixaNormal(perfil, perfilSemNegativos(perfil));

    return (
        <DetalhesTecnicos titulo="Perfil de hoje: detalhes técnicos">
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
                <Linha rotulo="Treinado em" valor={formatarDataHora(perfil.dataTreinamento)} />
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
                <Typography variant="caption" sx={{ mt: 1, color: "text.secondary" }}>
                    Os 4 primeiros são os campos que a detecção lê. {LEGENDA_APROXIMACAO}
                    {faixaFoiCortada(faixa)
                        ? ` ${TEXTO_CORTE_PERFIL} (mínimo ${formatarNumero(perfil.minimo)}; sem o corte, ` +
                          `${formatarNumero(faixa.minSemCorte)}).`
                        : ""}
                </Typography>
            </Box>
        </DetalhesTecnicos>
    );
}

export default PerfilAtual;
