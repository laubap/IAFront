import type { PerfilTagConsulta, SimulacaoPerfil } from "../../../services/treinoPerfil";
import { faixaEmTexto, faixaNormal, perfilSemNegativos } from "./faixaNormal";
import { formatarDataHora } from "./formatar";

// Frases da tela Treino do perfil que os componentes genéricos PassoAplicar e
// VoltarAnteriorDialog mostram (o que muda ao aplicar ou ao voltar).

interface ResumoAplicarPerfilProps {
    previa: SimulacaoPerfil;
    unidade?: string;
    cortarEmZero: boolean;
    // true: frase do diálogo de confirmação.
    confirmacao?: boolean;
}

export function ResumoAplicarPerfil({ previa, unidade, cortarEmZero, confirmacao = false }: ResumoAplicarPerfilProps) {
    const nova = previa.candidato ? faixaEmTexto(faixaNormal(previa.candidato, cortarEmZero), unidade) : "";
    const hoje = previa.perfilAtual ? faixaEmTexto(faixaNormal(previa.perfilAtual, cortarEmZero), unidade) : null;

    if (confirmacao) {
        return (
            <>
                A IA passará a considerar normal <b>entre {nova}</b>
                {hoje ? ` (hoje: entre ${hoje})` : ""}, aproximadamente, para a tag <b>{previa.tagName}</b>.
            </>
        );
    }

    return (
        <>
            Ao aplicar, a IA passa a considerar normal <b>entre {nova}</b>
            {hoje ? ` (hoje: entre ${hoje})` : ""} para a tag <b>{previa.tagName}</b>.
        </>
    );
}

interface ResumoVoltarPerfilProps {
    consulta: PerfilTagConsulta;
    unidade?: string;
}

export function ResumoVoltarPerfil({ consulta, unidade }: ResumoVoltarPerfilProps) {
    const anterior = consulta.versaoAnterior;
    if (!anterior) return null;

    // O resumo da versão não traz o mínimo: o corte em zero segue o perfil de hoje da mesma tag.
    const cortar = perfilSemNegativos(consulta.perfil);
    const faixaHoje = faixaEmTexto(faixaNormal(consulta.perfil, cortar), unidade);
    const faixaAnterior = faixaEmTexto(faixaNormal(anterior, cortar), unidade);

    return (
        <>
            Hoje a IA considera normal entre {faixaHoje}. Voltando, ela passará a considerar normal{" "}
            <b>entre {faixaAnterior}</b> (perfil de {formatarDataHora(anterior.dataTreinamento)}), aproximadamente.
        </>
    );
}
