import type { TagEstadoCadastrada, ValorEstado } from "../../../services/relacoesTags";
import { tagCurta } from "../../../utils/nomeTag";
import { estadoEmTexto, nomeDoEstado } from "../../../utils/rotulosEstado";

// Regras checadas já na tela, antes de chamar a API (a API confere de novo e bloqueia).
// Limite igual ao da IAApi (RelacaoTags:Calibracao:EntradasMaximas, decisão 2 da T45).
export const ENTRADAS_MAXIMAS = 4;

// Condição em edição: o valor fica como texto até virar número.
export interface ItemCondicao {
    tag: string;
    valor: string;
}

const igual = (a: string, b: string) => a.trim().toUpperCase() === b.trim().toUpperCase();

// Aceita vírgula decimal. null = inválido.
export function lerValor(texto: string): number | null {
    const limpo = texto.trim().replace(",", ".");
    if (limpo === "") return null;
    const numero = Number(limpo);
    return Number.isFinite(numero) ? numero : null;
}

export function condicaoParaApi(condicao: ItemCondicao[]): ValorEstado[] {
    return condicao.map((item) => ({ tag: item.tag, valor: lerValor(item.valor) ?? Number.NaN }));
}

// Problemas do passo ① (tag prevista e nome).
export function problemasDoPasso1(prevista: string, nome: string): string[] {
    const problemas: string[] = [];
    if (!prevista.trim()) problemas.push("Escolha a tag prevista.");
    if (!nome.trim()) problemas.push("Dê um nome à relação.");
    else if (nome.trim().length > 100) problemas.push("O nome pode ter até 100 caracteres.");
    return problemas;
}

// Problemas do passo ② (entradas e condição). Mesmas regras dos bloqueios da API.
export function problemasDoPasso2(prevista: string, entradas: string[], condicao: ItemCondicao[]): string[] {
    const problemas: string[] = [];

    if (entradas.length === 0) problemas.push("Escolha ao menos uma entrada.");
    if (entradas.length > ENTRADAS_MAXIMAS) {
        problemas.push(`Use no máximo ${ENTRADAS_MAXIMAS} entradas (hoje são ${entradas.length}).`);
    }
    if (entradas.some((tag) => igual(tag, prevista))) {
        problemas.push(`A tag prevista (${tagCurta(prevista)}) não pode ser entrada.`);
    }
    if (condicao.some((item) => igual(item.tag, prevista))) {
        problemas.push(`A tag prevista (${tagCurta(prevista)}) não pode fazer parte da condição.`);
    }

    const vistas = new Set<string>();
    for (const tag of [...entradas, ...condicao.map((item) => item.tag)]) {
        const chave = tag.trim().toUpperCase();
        if (vistas.has(chave)) {
            problemas.push(`${tagCurta(tag)} aparece mais de uma vez (nas entradas ou na condição).`);
        }
        vistas.add(chave);
    }

    for (const item of condicao) {
        if (lerValor(item.valor) === null) problemas.push(`Informe um número para ${tagCurta(item.tag)} na condição.`);
    }

    return [...new Set(problemas)];
}

// Nome da tag de estado para a tela: "TAG42 (Bomba B-01)"; sem equipamento cadastrado, a descrição do
// catálogo, se houver (estadosComDescricao): "TAG46 · Set-point de pressão (bar)".
export function rotuloTagEstado(tag: string, tagsEstado: TagEstadoCadastrada[]): string {
    const cadastrada = tagsEstado.find((item) => igual(item.tag, tag));
    if (!cadastrada?.equipamento) return tagCurta(tag);
    return cadastrada.equipamentoIaId === null
        ? `${tagCurta(tag)} · ${cadastrada.equipamento}`
        : `${tagCurta(tag)} (${cadastrada.equipamento})`;
}

// Nome sugerido: "TAG25 ← TAG33, TAG24 · Bomba B-01 = Operando, Bomba B-02 = Parada"
// (com o rótulo do estado quando houver; senão o número).
export function sugerirNome(
    prevista: string,
    entradas: string[],
    condicao: ItemCondicao[],
    tagsEstado: TagEstadoCadastrada[]
): string {
    if (!prevista.trim()) return "";

    let nome = tagCurta(prevista);
    if (entradas.length) nome += ` ← ${entradas.map(tagCurta).join(", ")}`;

    const partes = condicao
        .filter((item) => item.valor.trim() !== "")
        .map((item) => {
            const numero = lerValor(item.valor);
            return numero === null
                ? `${nomeDoEstado(item.tag, tagsEstado)} = ${item.valor.trim()}`
                : estadoEmTexto(item.tag, numero, tagsEstado);
        });
    if (partes.length) nome += ` · ${partes.join(", ")}`;

    return nome.slice(0, 100);
}
