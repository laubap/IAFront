import type { BridgeTag } from "../../../contexts/ClienteContext";
import type { TagEstadoCadastrada } from "../../../services/relacoesTags";
import type { AvisoTreinoPerfil, EstadoRegimeTreino, EstadosRegime } from "../../../services/treinoPerfil";
import { descricaoSemUnidade, tagCurta } from "../../../utils/nomeTag";
import { numeroDoEstado, rotuloNaLista } from "../../../utils/rotulosEstado";
import { valorConvertido } from "../../../utils/unidade";

// Estados do regime na prévia do treino (CONTRATO_TELAS_DEMO §E): a chave técnica em texto legível.
// "TAG42=2|TAG43=0|TAG46=380" → "Bomba B-01 operando, Bomba B-02 parada, set-point 3,8 bar".
// Rótulo do cadastro das tags de estado, quando há; senão o valor na escala de engenharia do catálogo; senão o número.

export const POUCAS_AMOSTRAS = "estado_poucas_amostras";
export const ESTADO_AUSENTE = "estado_ausente";

interface ParEstado {
    tag: string;
    texto: string;
}

export function lerChaveEstado(chave: string): ParEstado[] {
    return chave
        .split("|")
        .map((parte) => parte.trim())
        .filter(Boolean)
        .map((parte) => {
            const posicao = parte.lastIndexOf("=");
            return posicao < 0
                ? { tag: parte, texto: "" }
                : { tag: parte.slice(0, posicao).trim(), texto: parte.slice(posicao + 1).trim() };
        });
}

// "Operando" → "operando", no meio da frase; siglas ("CLP", "B-01") ficam como estão.
function minusculaInicial(texto: string): string {
    return /^\p{Lu}\p{Ll}/u.test(texto) ? texto[0].toLocaleLowerCase("pt-BR") + texto.slice(1) : texto;
}

// Compara pelo nome curto: a chave pode vir com ou sem o prefixo do cliente.
function cadastroDe(tag: string, tagsEstado: TagEstadoCadastrada[] | null): TagEstadoCadastrada | undefined {
    const curta = tagCurta(tag).toUpperCase();
    return (tagsEstado ?? []).find((item) => tagCurta(item.tag).toUpperCase() === curta);
}

export function estadoRegimeEmTexto(
    chave: string,
    tagsEstado: TagEstadoCadastrada[] | null,
    dadosDaTag: (tag: string) => BridgeTag | undefined
): string {
    const pares = lerChaveEstado(chave);
    if (pares.length === 0) return chave;

    return pares
        .map(({ tag, texto }, indice) => {
            const cadastro = cadastroDe(tag, tagsEstado);
            const dados = dadosDaTag(tag);
            const descricao = descricaoSemUnidade(dados);
            const nome =
                cadastro?.equipamento ||
                (descricao ? (indice > 0 ? minusculaInicial(descricao) : descricao) : tagCurta(tag));
            const valor = texto === "" ? Number.NaN : Number(texto);

            if (!Number.isFinite(valor)) return `${nome} = ${texto || "?"}`;

            const rotulo = rotuloNaLista(cadastro?.rotulosEstados, valor);
            if (rotulo) return `${nome} ${minusculaInicial(rotulo)}`;
            if (dados?.unidade?.trim()) return `${nome} ${valorConvertido(valor, dados.unidade)}`;
            return `${nome} = ${numeroDoEstado(valor)}`;
        })
        .join(", ");
}

// O aviso estado_ausente não traz a chave num campo próprio: ela vem na mensagem ("O estado TAG42=2|... não aparece").
export function chaveNaMensagem(aviso: AvisoTreinoPerfil): string | null {
    const achada = aviso.mensagem.match(/[^\s|=]+=[^\s|]+(?:\|[^\s|=]+=[^\s|]+)*/);
    return achada ? achada[0].replace(/[.,;:]+$/, "") : null;
}

export function temPoucasAmostras(estado: EstadoRegimeTreino): boolean {
    return estado.avisos.some((aviso) => aviso.codigo === POUCAS_AMOSTRAS);
}

// Estados com poucas amostras (o ícone da linha no treino em lote). Sem o campo: nenhum.
export function estadosComPoucasAmostras(estadosRegime: EstadosRegime | null | undefined): EstadoRegimeTreino[] {
    return (estadosRegime?.estados ?? []).filter(temPoucasAmostras);
}

export function estadosAusentes(estadosRegime: EstadosRegime): AvisoTreinoPerfil[] {
    return estadosRegime.avisos.filter((aviso) => aviso.codigo === ESTADO_AUSENTE);
}
