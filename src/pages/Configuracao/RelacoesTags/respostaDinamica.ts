// Resposta no tempo da relação (BACKLOG 46 da IAApi): tempo de resposta τ e descontinuidade.
// A descontinuidade só vale com τ, e o multiplicador só vale com o sentido (regras da API).
import type { RelacaoTag, SentidoDescontinuidade, SimularRelacaoPedido } from "../../../services/relacoesTags";
import { formatarNumero } from "../TreinoPerfil/formatar";
import { lerValor } from "./validarRelacao";

// Limites de TauMinutos na IAApi (RegrasTagValidacao).
export const TAU_MINIMO = 1;
export const TAU_MAXIMO = 2000;

// Campos em edição: os números ficam como texto até virarem número. "" = não usar.
export interface CamposDinamica {
    tau: string;
    sentido: SentidoDescontinuidade | "";
    multiplicador: string;
}

export const DINAMICA_VAZIA: CamposDinamica = { tau: "", sentido: "", multiplicador: "" };

// Ao recalibrar ou duplicar, os campos vêm da relação gravada (a lista não os traz).
export type LeituraDinamica = { estado: "pronta" | "lendo" } | { estado: "erro"; mensagem: string };

// O que a relação ou o candidato da prévia guardam (ausente ou null = não usado).
type Dinamica = Pick<RelacaoTag, "tauMinutos" | "sentidoDescontinuidade" | "multiplicadorDescontinuidade">;

export const ROTULOS_SENTIDO: Record<SentidoDescontinuidade, string> = {
    queda: "Queda",
    subida: "Subida",
    ambos: "Ambos",
};

// Número para o campo de texto ("44,8").
export function textoDoNumero(valor: number | null | undefined): string {
    return valor === null || valor === undefined ? "" : String(valor).replace(".", ",");
}

export function dinamicaDaRelacao(relacao: Dinamica): CamposDinamica {
    return {
        tau: textoDoNumero(relacao.tauMinutos),
        sentido: relacao.sentidoDescontinuidade ?? "",
        multiplicador: textoDoNumero(relacao.multiplicadorDescontinuidade),
    };
}

export function temTau(campos: CamposDinamica): boolean {
    return campos.tau.trim() !== "";
}

export function temSentido(campos: CamposDinamica): boolean {
    return temTau(campos) && campos.sentido !== "";
}

export function problemaDoTau(campos: CamposDinamica): string | null {
    if (!temTau(campos)) return null;
    const tau = lerValor(campos.tau);
    return tau === null || tau < TAU_MINIMO || tau > TAU_MAXIMO
        ? `O tempo de resposta deve ser um número de ${TAU_MINIMO} a ${TAU_MAXIMO} minutos.`
        : null;
}

export function problemaDoMultiplicador(campos: CamposDinamica): string | null {
    if (!temSentido(campos) || campos.multiplicador.trim() === "") return null;
    const multiplicador = lerValor(campos.multiplicador);
    return multiplicador === null || multiplicador <= 0 ? "O multiplicador deve ser um número maior que zero." : null;
}

export function problemasDaDinamica(campos: CamposDinamica): string[] {
    return [problemaDoTau(campos), problemaDoMultiplicador(campos)].filter((problema) => problema !== null);
}

// Só vai para a API o que vale: sem τ, nada; sem sentido, sem multiplicador.
export function dinamicaParaApi(
    campos: CamposDinamica
): Pick<SimularRelacaoPedido, "tauMinutos" | "sentidoDescontinuidade" | "multiplicadorDescontinuidade"> {
    const sentido = temSentido(campos) ? campos.sentido || null : null;
    return {
        tauMinutos: temTau(campos) ? lerValor(campos.tau) : null,
        sentidoDescontinuidade: sentido,
        multiplicadorDescontinuidade: sentido ? lerValor(campos.multiplicador) : null,
    };
}

// "imediata" ou "lenta, τ = 45 min".
export function respostaEmTexto(tau: number | null | undefined): string {
    return tau === null || tau === undefined ? "imediata" : `lenta, τ = ${formatarNumero(tau)} min`;
}

// "desligada", "queda, multiplicador 8" ou "queda, multiplicador padrão".
export function descontinuidadeEmTexto(
    sentido: SentidoDescontinuidade | null | undefined,
    multiplicador: number | null | undefined
): string {
    if (!sentido) return "desligada";
    return (
        `${ROTULOS_SENTIDO[sentido].toLowerCase()}, multiplicador ` +
        (multiplicador === null || multiplicador === undefined ? "padrão" : formatarNumero(multiplicador))
    );
}

// "resposta lenta, τ = 45 min; descontinuidade: queda, multiplicador padrão"; sem τ, "resposta imediata".
export function dinamicaEmTexto(d: Dinamica): string {
    const resposta = `resposta ${respostaEmTexto(d.tauMinutos)}`;
    if (d.tauMinutos === null || d.tauMinutos === undefined) return resposta;

    const descontinuidade = descontinuidadeEmTexto(d.sentidoDescontinuidade, d.multiplicadorDescontinuidade);
    return `${resposta}; descontinuidade: ${descontinuidade}`;
}
