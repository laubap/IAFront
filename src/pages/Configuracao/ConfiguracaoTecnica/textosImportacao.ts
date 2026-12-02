import type {
    AvisoImportacao,
    PreviaImportacao,
    ResumoImportacao,
    SituacaoImportacao,
} from "../../../services/importacaoTecnica";
import { tagCurta } from "../../../utils/nomeTag";

// Textos da tela Configuração técnica.

export const AJUDA = {
    arquivo:
        "O arquivo de regras do cliente (o mesmo formato do regras_PK2.json), até 1 MB. Ele é enviado como está: " +
        "comentários são aceitos. Escolher o arquivo só gera a prévia.",
    previa: "O que mudaria, tag por tag. Nada é gravado até o Aplicar.",
    entra: "Não existe hoje e passa a existir.",
    muda: "Já existe e fica com outros valores.",
    sai: "Existe hoje, a seção está no arquivo e o item não: ele é apagado.",
    igual: "Já está como no arquivo. Não aparece na lista abaixo.",
    ignorado: "Está no arquivo, mas fica de fora. O motivo está nos avisos.",
    aplicar: "Grava tudo da prévia ou nada. Vale a partir da próxima leitura.",
    equipamentos: "Citados no arquivo e ainda não cadastrados. São criados ao aplicar; desfazer não os apaga.",
    anterior:
        "As regras de antes, no formato deste arquivo. Importar esse arquivo aqui desfaz a importação (equipamento " +
        "criado continua).",
};

const SECOES: Record<string, string> = {
    tiposTag: "Tipo da tag",
    equipamentosTag: "Equipamento de cada tag",
    regimes: "Regime de operação",
    contadorVida: "Contador de vida",
    estadoEquipamento: "Estado do equipamento",
    faixaValida: "Faixa válida",
    valorCongelado: "Valor congelado",
    somenteEvidenciaIndependente: "Só regras",
    balancoMassa: "Balanço de massa",
    relacoesTags: "Relações entre tags",
};

// Seção que a tela não conhece aparece com o nome do arquivo.
export function nomeDaSecao(secao: string): string {
    return SECOES[secao] ?? secao;
}

// Na linha de resumo do bloco fechado da tag: "TAG22 · Nível do reservatório: faixa, balanço".
const SECOES_CURTAS: Record<string, string> = {
    tiposTag: "tipo",
    equipamentosTag: "equipamento",
    regimes: "regime",
    contadorVida: "contador de vida",
    estadoEquipamento: "estado do equipamento",
    faixaValida: "faixa",
    valorCongelado: "valor congelado",
    somenteEvidenciaIndependente: "só regras",
    balancoMassa: "balanço",
    relacoesTags: "relações",
};

export function nomeCurtoDaSecao(secao: string): string {
    return SECOES_CURTAS[secao] ?? nomeDaSecao(secao);
}

export const ROTULO_SITUACAO: Record<SituacaoImportacao, string> = { entra: "entra", muda: "muda", sai: "sai" };

// "Faixa válida · item 1 · TAG22 · maximo": onde está o erro no arquivo (o índice da API começa em 0).
export function ondeEsta(parte: {
    secao: string | null;
    tag: string | null;
    indice?: number | null;
    campo?: string | null;
}): string {
    return [
        parte.secao ? nomeDaSecao(parte.secao) : null,
        parte.indice !== null && parte.indice !== undefined ? `item ${parte.indice + 1}` : null,
        parte.tag ? tagCurta(parte.tag) : null,
        parte.campo ? `campo ${parte.campo}` : null,
    ]
        .filter(Boolean)
        .join(" · ");
}

// "1 item" / "3 itens".
export function itens(quantidade: number): string {
    return `${quantidade.toLocaleString("pt-BR")} ${quantidade === 1 ? "item" : "itens"}`;
}

export function nadaMuda(resumo: ResumoImportacao): boolean {
    return resumo.entra === 0 && resumo.muda === 0 && resumo.sai === 0;
}

// "4 itens entram, 1 item muda e 1 item sai".
export function resumoEmTexto(resumo: ResumoImportacao): string {
    const partes = [
        resumo.entra > 0 ? `${itens(resumo.entra)} ${resumo.entra === 1 ? "entra" : "entram"}` : null,
        resumo.muda > 0 ? `${itens(resumo.muda)} ${resumo.muda === 1 ? "muda" : "mudam"}` : null,
        resumo.sai > 0 ? `${itens(resumo.sai)} ${resumo.sai === 1 ? "sai" : "saem"}` : null,
    ].filter((parte) => parte !== null);

    if (partes.length === 0) return "nada muda";
    return partes.length === 1 ? partes[0] : `${partes.slice(0, -1).join(", ")} e ${partes[partes.length - 1]}`;
}

// Itens que o Aplicar apaga: "TAG24 · Valor congelado".
export function itensQueSaem(previa: PreviaImportacao): string[] {
    return previa.tags.flatMap((tag) =>
        tag.itens.filter((item) => item.situacao === "sai").map((item) => `${tagCurta(tag.tagName)} · ${item.titulo}`)
    );
}

// Avisos repetidos (o mesmo código para várias tags) viram uma linha só; avisos diferentes continuam separados.
// "20 tags ainda não treinadas (TAG22 … TAG45): a IA começa a avaliá-las depois do treino."
export interface AvisoAgrupado {
    chave: string;
    secao: string | null;
    // A tela põe a lista de nomes entre "antes" e "depois"; sem nomes, a frase é só "antes".
    antes: string;
    depois: string;
    // Tags (nome curto) ou seções.
    nomes: string[];
    tipoNomes: "tags" | "secoes";
}

// Códigos com uma frase para o grupo (o texto da API traz o nome de uma tag só).
const FRASES_GRUPO: Record<string, (quantidade: number, secao: string) => [string, string]> = {
    tag_sem_perfil: (n) => [`${n} tags ainda não treinadas`, ": a IA começa a avaliá-las depois do treino."],
    tag_nao_cadastrada: (n, secao) => [
        `${n} tags não cadastradas`,
        `: a entrada delas em ${secao} fica de fora; cadastre as tags e importe de novo.`,
    ],
    mapa_ignorado: (n) => [`${n} regimes com uma tag só`, ": o mapa deles não é usado e não é gravado."],
};

function semPontoFinal(texto: string): string {
    return texto.trim().replace(/\.$/, "");
}

export function agruparAvisos(avisos: AvisoImportacao[]): AvisoAgrupado[] {
    const grupos = new Map<string, AvisoImportacao[]>();

    for (const aviso of avisos) {
        const chave =
            aviso.codigo === "secao_ausente"
                ? aviso.codigo
                : FRASES_GRUPO[aviso.codigo] && aviso.tag
                  ? `${aviso.codigo}|${aviso.secao ?? ""}`
                  : // Outros: só junta o que tem a mesma frase (ex.: o mesmo equipamento citado por várias tags).
                    `${aviso.codigo}|${aviso.secao ?? ""}|${aviso.mensagem}`;
        grupos.set(chave, [...(grupos.get(chave) ?? []), aviso]);
    }

    return [...grupos.entries()].map(([chave, grupo]) => {
        const primeiro = grupo[0];
        const sozinho: AvisoAgrupado = {
            chave,
            secao: primeiro.secao,
            antes: primeiro.mensagem,
            depois: "",
            nomes: [],
            tipoNomes: "tags",
        };

        if (primeiro.codigo === "secao_ausente") {
            const secoes = [...new Set(grupo.flatMap((aviso) => (aviso.secao ? [nomeDaSecao(aviso.secao)] : [])))];
            if (secoes.length < 2) return sozinho;
            return {
                ...sozinho,
                secao: null,
                antes: `O arquivo não tem ${secoes.length} seções`,
                depois: ": o que já existe nelas fica como está.",
                nomes: secoes,
                tipoNomes: "secoes",
            };
        }

        const tags = [...new Set(grupo.flatMap((aviso) => (aviso.tag ? [tagCurta(aviso.tag)] : [])))];
        if (tags.length < 2) return sozinho;

        const frase = FRASES_GRUPO[primeiro.codigo];
        const [antes, depois] = frase ? frase(tags.length, nomeDaSecao(primeiro.secao ?? "")) : [semPontoFinal(primeiro.mensagem), "."];
        return { ...sozinho, antes, depois, nomes: tags };
    });
}
