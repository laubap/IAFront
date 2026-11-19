import { textoLocal } from "../../../services/treinoPerfil";

export function formatarNumero(valor: number | null | undefined): string {
    if (valor === null || valor === undefined || !Number.isFinite(valor)) return "—";

    return valor.toLocaleString("pt-BR", {
        maximumFractionDigits: Math.abs(valor) >= 100 ? 2 : 4,
    });
}

export function formatarPercentual(valor: number | null | undefined): string {
    if (valor === null || valor === undefined || !Number.isFinite(valor)) return "—";

    return `${valor.toLocaleString("pt-BR", { maximumFractionDigits: 1 })} %`;
}

// A API devolve datas em horário local, sem fuso; new Date() as lê como locais.
export function formatarDataHora(texto: string | null | undefined): string {
    if (!texto) return "—";

    const data = new Date(texto);
    if (Number.isNaN(data.getTime())) return texto;

    return data.toLocaleString("pt-BR", {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
    });
}

// Valor de um campo datetime-local: "YYYY-MM-DDTHH:mm".
export function paraCampoDataHora(data: Date): string {
    return textoLocal(data).slice(0, 16);
}

const FORMATO_CAMPO = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/;

export function campoValido(valor: string): boolean {
    return FORMATO_CAMPO.test(valor) && !Number.isNaN(new Date(valor).getTime());
}

export interface Periodo {
    inicio: string;
    fim: string;
}

// VITE_PERIODO_VALIDADO=2026-11-12T15:00/2026-11-13T15:00 (opcional; sem ela, não há atalho).
export function periodoValidadoConfigurado(): Periodo | null {
    const texto = import.meta.env.VITE_PERIODO_VALIDADO?.trim();
    if (!texto) return null;

    const [inicio, fim, ...resto] = texto.split("/").map((parte: string) => parte.trim().slice(0, 16));

    if (resto.length > 0 || !inicio || !fim || !campoValido(inicio) || !campoValido(fim)) {
        console.warn("VITE_PERIODO_VALIDADO ignorado: use AAAA-MM-DDTHH:mm/AAAA-MM-DDTHH:mm.");
        return null;
    }

    return { inicio, fim };
}

export function ultimas24Horas(): Periodo {
    const fim = new Date();
    fim.setSeconds(0, 0);

    return {
        inicio: paraCampoDataHora(new Date(fim.getTime() - 24 * 60 * 60 * 1000)),
        fim: paraCampoDataHora(fim),
    };
}

export function duracaoEmHoras(periodo: Periodo): number | null {
    if (!campoValido(periodo.inicio) || !campoValido(periodo.fim)) return null;

    return (new Date(periodo.fim).getTime() - new Date(periodo.inicio).getTime()) / 3_600_000;
}
