import type { RotuloEstado, TagEstadoCadastrada } from "../services/relacoesTags";
import type { DadosDescricaoTag } from "./nomeTag";
import { descricaoParaMostrar, tagCurta } from "./nomeTag";
import { lerPares } from "./paresTagNumero";

// Rótulos dos estados (BACKLOG 45.5 da IAApi): "Bomba B-01 = Operando" em vez de "TAG42 = 2".
// Sem rótulo cadastrado, mostra o número. tagsEstado null (ainda lendo) também cai no número.
// Usado pelas Relações entre tags e pelas Regras desta tag (lista de Tags).

// Folga para casar a leitura com o valor do rótulo (a mesma da condição na detecção).
const TOLERANCIA_VALOR = 0.001;

// Rótulo de um valor numa lista de rótulos (null sem rótulo para ele).
export function rotuloNaLista(rotulos: RotuloEstado[] | null | undefined, valor: number): string | null {
    if (!Number.isFinite(valor)) return null;
    return (rotulos ?? []).find((r) => Math.abs(r.valor - valor) <= TOLERANCIA_VALOR)?.rotulo ?? null;
}

// O número de um estado em texto ("2"; "?" quando não é número).
export function numeroDoEstado(valor: number): string {
    return Number.isFinite(valor) ? valor.toLocaleString("pt-BR", { maximumFractionDigits: 3 }) : "?";
}

const igual = (a: string, b: string) => a.trim().toUpperCase() === b.trim().toUpperCase();

export function tagEstadoDe(
    tag: string,
    tagsEstado: TagEstadoCadastrada[] | null | undefined
): TagEstadoCadastrada | undefined {
    return (tagsEstado ?? []).find((item) => igual(item.tag, tag));
}

// Só para mostrar: tag de estado sem equipamento cadastrado aparece com a descrição do catálogo, se houver.
export function estadosComDescricao(
    tagsEstado: TagEstadoCadastrada[],
    dadosDe: (tag: string) => DadosDescricaoTag | undefined
): TagEstadoCadastrada[] {
    return tagsEstado.map((item) =>
        item.equipamento ? item : { ...item, equipamento: descricaoParaMostrar(dadosDe(item.tag)) || null }
    );
}

// Rótulos da tag (vazio quando não há).
export function rotulosDe(tag: string, tagsEstado: TagEstadoCadastrada[] | null | undefined): RotuloEstado[] {
    return tagEstadoDe(tag, tagsEstado)?.rotulosEstados ?? [];
}

export function rotuloDoValor(
    tag: string,
    valor: number,
    tagsEstado: TagEstadoCadastrada[] | null | undefined
): string | null {
    return rotuloNaLista(rotulosDe(tag, tagsEstado), valor);
}

// Nome curto do estado: o equipamento, quando cadastrado; senão a tag sem o prefixo do cliente.
export function nomeDoEstado(tag: string, tagsEstado: TagEstadoCadastrada[] | null | undefined): string {
    return tagEstadoDe(tag, tagsEstado)?.equipamento ?? tagCurta(tag);
}

// "Operando" (rótulo) ou "2" (número), conforme o cadastro.
export function valorEstadoEmTexto(
    tag: string,
    valor: number,
    tagsEstado: TagEstadoCadastrada[] | null | undefined,
    rotuloDaApi?: string | null
): string {
    const rotulo = rotuloDaApi ?? rotuloDoValor(tag, valor, tagsEstado);
    if (rotulo) return rotulo;
    return numeroDoEstado(valor);
}

// "Bomba B-01 = Operando".
export function estadoEmTexto(
    tag: string,
    valor: number,
    tagsEstado: TagEstadoCadastrada[] | null | undefined,
    rotuloDaApi?: string | null
): string {
    return `${nomeDoEstado(tag, tagsEstado)} = ${valorEstadoEmTexto(tag, valor, tagsEstado, rotuloDaApi)}`;
}

// Cada par de uma condição em texto ("tag=valor;..." já lido); lista vazia = qualquer estado.
export function condicaoRotulada(
    pares: { tag: string; numero: number }[],
    tagsEstado: TagEstadoCadastrada[] | null | undefined
): string[] {
    return pares.map((par) => estadoEmTexto(par.tag, par.numero, tagsEstado));
}

// Condição gravada ("tag=valor;...") em texto: "Bomba B-01 = Operando · Bomba B-02 = Parada".
export function condicaoEmTextoRotulada(
    condicao: string | null | undefined,
    tagsEstado: TagEstadoCadastrada[] | null | undefined
): string {
    const pares = lerPares(condicao);
    return pares.length ? condicaoRotulada(pares, tagsEstado).join(" · ") : "qualquer estado";
}
