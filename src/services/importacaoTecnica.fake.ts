// Modo de dados falsos da Configuração técnica (VITE_IMPORTACAO_TECNICA_FAKE=1).
// Responde no lugar da IAApi, no navegador, com o contrato de Docs/CONTRATO_TELAS_DEMO.md (parte A).
// Nenhuma chamada sai daqui. Só é carregado com a variável ligada.
//
// A prévia é a do exemplo do contrato, filtrada pelas seções que o arquivo tem (as tags não são as do arquivo).
// Exceção: equipamentosTag é a do arquivo, com "entra" para cada tag. TAG33 é a "não cadastrada" do exemplo, a não
// ser que esteja em equipamentosTag (aí todas entram). Seção ausente não mexe e vira aviso secao_ausente; relacoesTags vira relacoes_ignoradas. Aplicar só muda a
// memória da aba: simular de novo o mesmo arquivo dá tudo igual. Recarregar a página zera.
//
// Erros conferidos de verdade (422): json_invalido (com linha e coluna), cliente_diferente,
// campo_desconhecido (seção), tipo_desconhecido e nada_a_importar.
// Cenários por um comentário em qualquer lugar do arquivo:
//   // fake: mudou      o 1º Aplicar dá 409 previa_diferente, com a prévia nova
//   // fake: unidades   Bridge fora: valores na escala da leitura (unidadesDisponiveis false)
//   // fake: migration  500 banco_sem_migration

import type {
    AvisoImportacao,
    ErroImportacao,
    ImportacaoAplicada,
    ItemImportacao,
    PreviaImportacao,
    ResumoImportacao,
    TagImportacao,
} from "./importacaoTecnica";
import type { Metodo, Resposta } from "./treinoPerfil";
import { textoLocal } from "./treinoPerfil";

const ATRASO_MS = 900;
const SECOES = [
    "tiposTag",
    "equipamentosTag",
    "regimes",
    "contadorVida",
    "estadoEquipamento",
    "faixaValida",
    "valorCongelado",
    "somenteEvidenciaIndependente",
    "balancoMassa",
];
// Os da tela de contexto também são aceitos (não mudam a detecção).
const TIPOS = ["analogico", "digital", "contador", "setpoint", "temperatura", "pressao", "vazao", "nivel", "vibracao"];
const IGUAL_NO_EXEMPLO = 1;
const TAG_NAO_CADASTRADA = "TAG33";
// Como na IAApi (RegrasTagValidacao.TamanhoMaximoNome).
const TAMANHO_MAXIMO_NOME = 100;

// Textos já aplicados nesta aba (cliente + conteúdo) e os que já deram o 409 do cenário "mudou".
const aplicados = new Set<string>();
const jaMudou = new Set<string>();

function esperar(ms: number) {
    return new Promise((resolve) => setTimeout(resolve, ms));
}

// Tira comentários e vírgulas finais, sem mexer no que está entre aspas (as posições não mudam de linha).
function limparJson(texto: string): string {
    const semComentarios = texto.replace(
        /"(?:\\.|[^"\\\r\n])*"|\/\/[^\r\n]*|\/\*[\s\S]*?\*\//g,
        (trecho) => (trecho.startsWith('"') ? trecho : trecho.replace(/[^\r\n]/g, " "))
    );
    return semComentarios.replace(/"(?:\\.|[^"\\\r\n])*"|,(?=\s*[}\]])/g, (trecho) => (trecho === "," ? " " : trecho));
}

// Hash do conteúdo (sem espaços nem comentários) e do que já foi aplicado: 64 dígitos, só para o exemplo.
function hashDe(conteudo: string): string {
    let saida = "";
    for (let semente = 1; saida.length < 64; semente++) {
        let h = 2166136261 ^ semente;
        for (let i = 0; i < conteudo.length; i++) h = Math.imul(h ^ conteudo.charCodeAt(i), 16777619);
        saida += (h >>> 0).toString(16).padStart(8, "0");
    }
    return saida;
}

function exemplo(clienteId: string, comUnidades: boolean): TagImportacao[] {
    const u = (texto: string, leitura: string) => (comUnidades ? texto : leitura);
    return [
        {
            tagName: `${clienteId}.TAG22`,
            tagArquivo: "TAG22",
            descricao: "Nível do reservatório",
            situacao: "muda",
            itens: [
                {
                    secao: "faixaValida",
                    titulo: "Faixa válida",
                    situacao: "muda",
                    frase: u("Faixa válida passa de 0 a 90 % para 0 a 100 %.", "Faixa válida passa de 0 a 900 para 0 a 1000."),
                    campos: [
                        { campo: "maximo", titulo: "Máximo", antes: u("90 %", "900"), depois: u("100 %", "1000"), leituraAntes: 900, leituraDepois: 1000, mudou: true },
                        { campo: "minimo", titulo: "Mínimo", antes: u("0 %", "0"), depois: u("0 %", "0"), leituraAntes: 0, leituraDepois: 0, mudou: false },
                    ],
                },
                {
                    secao: "balancoMassa",
                    titulo: "Balanço de massa",
                    situacao: "entra",
                    frase:
                        "Nível comparado com a vazão que entra (TAG26) e a que sai (TAG25); avisa se faltar mais de " +
                        `${u("0,295 %", "2,95")} por minuto.`,
                    campos: [
                        { campo: "fluxos", titulo: "Vazões", antes: null, depois: "entra TAG26; sai TAG25", leituraAntes: null, leituraDepois: null, mudou: true },
                        { campo: "toleranciaDeficit", titulo: "Tolerância", antes: null, depois: u("0,295 % por minuto", "2,95 por minuto"), leituraAntes: null, leituraDepois: 2.95, mudou: true },
                    ],
                },
            ],
        },
        {
            tagName: `${clienteId}.TAG28`,
            tagArquivo: "TAG28",
            descricao: "Corrente M-02",
            situacao: "entra",
            itens: [
                {
                    secao: "regimes",
                    titulo: "Regime de operação",
                    situacao: "entra",
                    frase: "O normal passa a ser separado por TAG43 (2 ou outro), TAG42 (2 ou outro) e TAG46 (380 ou outro).",
                    campos: [
                        { campo: "componentes", titulo: "Tags do regime", antes: null, depois: "TAG43; TAG42; TAG46", leituraAntes: null, leituraDepois: null, mudou: true },
                    ],
                },
            ],
        },
        {
            tagName: `${clienteId}.TAG42`,
            tagArquivo: "TAG42",
            descricao: "Estado B-01",
            situacao: "entra",
            itens: [
                {
                    secao: "tiposTag",
                    titulo: "Tipo da tag",
                    situacao: "entra",
                    frase: "Tipo passa a ser digital: os detectores estatísticos deixam de avaliar esta tag.",
                    campos: [
                        { campo: "tipo", titulo: "Tipo", antes: null, depois: "digital", leituraAntes: null, leituraDepois: null, mudou: true },
                    ],
                },
                {
                    secao: "estadoEquipamento",
                    titulo: "Estado do equipamento",
                    situacao: "entra",
                    frase: "Bomba B-01: avisa quando o estado for Falha (4).",
                    campos: [
                        { campo: "equipamento", titulo: "Equipamento", antes: null, depois: "Bomba B-01", leituraAntes: null, leituraDepois: null, mudou: true },
                        { campo: "estadosAnomalos", titulo: "Estados que avisam", antes: null, depois: "4 = Falha", leituraAntes: null, leituraDepois: null, mudou: true },
                    ],
                },
            ],
        },
        {
            tagName: `${clienteId}.TAG24`,
            tagArquivo: null,
            descricao: "Pressão de recalque",
            situacao: "sai",
            itens: [
                {
                    secao: "valorCongelado",
                    titulo: "Valor congelado",
                    situacao: "sai",
                    frase: "O ajuste de valor congelado (15 min) é removido; volta a valer o padrão de 10 min.",
                    campos: [
                        { campo: "minimoMinutos", titulo: "Minutos parado", antes: "15 min", depois: null, leituraAntes: 15, leituraDepois: null, mudou: true },
                    ],
                },
            ],
        },
    ];
}

interface EquipamentoDaTag {
    tag: string;
    equipamento: string;
}

function lerEquipamentos(arquivo: Record<string, unknown>): EquipamentoDaTag[] {
    const lista = Array.isArray(arquivo.equipamentosTag) ? (arquivo.equipamentosTag as Partial<EquipamentoDaTag>[]) : [];
    return lista.map((item) => ({ tag: String(item?.tag ?? "").trim(), equipamento: String(item?.equipamento ?? "").trim() }));
}

// Mesmas recusas da IAApi: tag e equipamento obrigatórios, nome até 100 caracteres, tag uma vez só.
function errosDosEquipamentos(equipamentos: EquipamentoDaTag[]): ErroImportacao[] {
    const vistas = new Set<string>();
    return equipamentos.flatMap(({ tag, equipamento }, indice) => {
        const recusa = (codigo: string, campo: string, mensagem: string) =>
            erro(codigo, mensagem, { secao: "equipamentosTag", indice, tag: tag || null, campo });
        const chave = curta(tag);
        const repetida = chave !== "" && vistas.has(chave);
        vistas.add(chave);

        if (!tag) return [recusa("campo_obrigatorio", "tag", "'tag' é obrigatório.")];
        if (!equipamento) return [recusa("campo_obrigatorio", "equipamento", "'equipamento' é obrigatório.")];
        if (equipamento.length > TAMANHO_MAXIMO_NOME) {
            return [recusa("valor_invalido", "equipamento", `O nome do equipamento passa de ${TAMANHO_MAXIMO_NOME} caracteres.`)];
        }
        return repetida ? [recusa("tag_repetida", "tag", `${tag} aparece mais de uma vez na seção.`)] : [];
    });
}

// "PK2.TAG22" e "tag22" são a mesma tag.
function curta(tag: string): string {
    return tag.split(".").pop()?.toUpperCase() ?? "";
}

// Um item "entra" por tag (frase e campo como na IAApi): junto da tag do exemplo, ou numa tag nova.
function comEquipamentos(clienteId: string, tags: TagImportacao[], equipamentos: EquipamentoDaTag[]): TagImportacao[] {
    const saida = [...tags];
    for (const { tag, equipamento } of equipamentos) {
        const item: ItemImportacao = {
            secao: "equipamentosTag",
            titulo: "Equipamento da tag",
            situacao: "entra",
            frase: `Equipamento da tag passa a ser ${equipamento}.`,
            campos: [
                { campo: "equipamento", titulo: "Equipamento", antes: null, depois: equipamento, leituraAntes: null, leituraDepois: null, mudou: true },
            ],
        };
        const posicao = saida.findIndex((outra) => curta(outra.tagName) === curta(tag));
        if (posicao >= 0) {
            const outra = saida[posicao];
            const itens = [...outra.itens, item].sort((a, b) => SECOES.indexOf(a.secao) - SECOES.indexOf(b.secao));
            saida[posicao] = { ...outra, tagArquivo: tag, itens };
        } else {
            const tagName = tag.includes(".") ? tag : `${clienteId}.${tag}`;
            saida.push({ tagName, tagArquivo: tag, descricao: null, situacao: "entra", itens: [item] });
        }
    }
    return saida;
}

const RESUMO_VAZIO: ResumoImportacao = { tags: 0, entra: 0, muda: 0, sai: 0, igual: 0, ignorado: 0 };

function comErros(clienteId: string, erros: ErroImportacao[]): PreviaImportacao {
    return {
        clienteId,
        podeAplicar: false,
        hash: null,
        unidadesDisponiveis: true,
        resumo: RESUMO_VAZIO,
        erros,
        avisos: [],
        equipamentos: [],
        tags: [],
    };
}

function erro(codigo: string, mensagem: string, parte: Partial<ErroImportacao> = {}): ErroImportacao {
    return { codigo, secao: null, indice: null, tag: null, campo: null, mensagem, ...parte };
}

// Posição do erro do JSON.parse em linha e coluna (o texto limpo tem as mesmas linhas do arquivo).
function ondeParou(texto: string, error: unknown): string {
    const mensagem = error instanceof Error ? error.message : "";
    const posicao = Number(mensagem.match(/position (\d+)/)?.[1] ?? NaN);
    if (!Number.isFinite(posicao)) return "";
    const antes = texto.slice(0, posicao).split("\n");
    return ` Linha ${antes.length}, coluna ${antes[antes.length - 1].length + 1}.`;
}

function simular(clienteId: string, texto: string): PreviaImportacao {
    const limpo = limparJson(texto);
    let arquivo: Record<string, unknown>;
    try {
        arquivo = JSON.parse(limpo) as Record<string, unknown>;
    } catch (error) {
        return comErros(clienteId, [erro("json_invalido", `O arquivo não é um JSON válido.${ondeParou(limpo, error)}`)]);
    }

    const erros: ErroImportacao[] = [];
    if (String(arquivo.cliente ?? "").toUpperCase() !== clienteId.toUpperCase()) {
        erros.push(
            erro("cliente_diferente", `O arquivo é do cliente ${String(arquivo.cliente ?? "(não informado)")}, e a tela é do ${clienteId}.`, {
                campo: "cliente",
            })
        );
    }
    for (const secao of Object.keys(arquivo)) {
        if (secao !== "cliente" && secao !== "relacoesTags" && !SECOES.includes(secao)) {
            erros.push(erro("campo_desconhecido", `A seção '${secao}' não existe.`, { secao }));
        }
    }
    const tipos = Array.isArray(arquivo.tiposTag) ? (arquivo.tiposTag as { tag?: string; tipo?: string }[]) : [];
    tipos.forEach((item, indice) => {
        if (!TIPOS.includes(item.tipo ?? "")) {
            erros.push(
                erro("tipo_desconhecido", `Tipo '${item.tipo ?? ""}' não existe. Use analogico, digital, contador ou setpoint.`, {
                    secao: "tiposTag",
                    indice,
                    tag: item.tag ?? null,
                    campo: "tipo",
                })
            );
        }
    });
    const equipamentosTag = lerEquipamentos(arquivo);
    erros.push(...errosDosEquipamentos(equipamentosTag));
    const presentes = SECOES.filter((secao) => Array.isArray(arquivo[secao]));
    if (erros.length === 0 && presentes.length === 0) {
        erros.push(erro("nada_a_importar", "O arquivo não tem nenhuma seção para importar."));
    }
    if (erros.length > 0) return comErros(clienteId, erros);

    const comUnidades = !texto.includes("fake: unidades");
    const conteudo = `${clienteId.toUpperCase()}|${JSON.stringify(arquivo)}`;
    const feito = aplicados.has(conteudo);

    const doExemplo = exemplo(clienteId, comUnidades)
        .map((tag) => ({ ...tag, itens: tag.itens.filter((item) => presentes.includes(item.secao)) }))
        .filter((tag) => tag.itens.length > 0);
    const todas = comEquipamentos(clienteId, doExemplo, equipamentosTag)
        // Itens iguais entre si dão a situação da tag; diferentes, "muda".
        .map((tag): TagImportacao => ({
            ...tag,
            situacao: tag.itens.every((item) => item.situacao === tag.itens[0].situacao) ? tag.itens[0].situacao : "muda",
        }));
    const itens = todas.flatMap((tag) => tag.itens);
    const conta = (situacao: string) => itens.filter((item) => item.situacao === situacao).length;
    const tags = feito ? [] : todas;

    const comNaoCadastrada =
        presentes.includes("faixaValida") && !equipamentosTag.some((item) => curta(item.tag) === TAG_NAO_CADASTRADA);

    const avisos: AvisoImportacao[] = [];
    if (!comUnidades) {
        avisos.push({
            codigo: "unidade_indisponivel",
            secao: null,
            tag: null,
            mensagem: "O Bridge não respondeu: os valores aparecem na escala da leitura, sem unidade.",
        });
    }
    const relacoes = arquivo.relacoesTags;
    if (Array.isArray(relacoes)) {
        avisos.push({
            codigo: "relacoes_ignoradas",
            secao: "relacoesTags",
            tag: null,
            mensagem:
                `O arquivo tem ${relacoes.length} relações entre tags. Elas não são importadas: crie as relações na ` +
                "tela Relações entre tags.",
        });
    }
    if (comNaoCadastrada) {
        avisos.push({
            codigo: "tag_nao_cadastrada",
            secao: "faixaValida",
            tag: TAG_NAO_CADASTRADA,
            mensagem: `${TAG_NAO_CADASTRADA} não está cadastrada. A regra dela fica de fora; cadastre a tag e importe de novo.`,
        });
    }
    if (presentes.includes("tiposTag") && !feito) {
        avisos.push({
            codigo: "tipo_muda_deteccao",
            secao: "tiposTag",
            tag: `${clienteId}.TAG42`,
            mensagem: "O tipo digital muda quais detectores avaliam a TAG42.",
        });
    }
    if (presentes.includes("estadoEquipamento") && !feito) {
        avisos.push({
            codigo: "equipamento_sera_criado",
            secao: "estadoEquipamento",
            tag: `${clienteId}.TAG42`,
            mensagem: "O equipamento Bomba B-01 ainda não existe e será criado.",
        });
    }
    if (presentes.includes("balancoMassa")) {
        avisos.push({
            codigo: "detector_desligado",
            secao: "balancoMassa",
            tag: null,
            mensagem: `O detector de balanço de massa está desligado para o ${clienteId}. A regra é gravada, mas só vale depois de ligar.`,
        });
    }
    for (const secao of SECOES.filter((s) => !presentes.includes(s))) {
        avisos.push({
            codigo: "secao_ausente",
            secao,
            tag: null,
            mensagem: `A seção ${secao} não está no arquivo: o que já existe fica como está.`,
        });
    }

    return {
        clienteId,
        podeAplicar: true,
        hash: hashDe(`${conteudo}|${feito}|${jaMudou.has(conteudo)}`),
        unidadesDisponiveis: comUnidades,
        resumo: {
            tags: tags.length,
            entra: feito ? 0 : conta("entra"),
            muda: feito ? 0 : conta("muda"),
            sai: feito ? 0 : conta("sai"),
            igual: IGUAL_NO_EXEMPLO + (feito ? itens.length - conta("sai") : 0),
            ignorado: comNaoCadastrada ? 1 : 0,
        },
        erros: [],
        avisos,
        equipamentos: presentes.includes("estadoEquipamento") && !feito ? [{ nome: "Bomba B-01", situacao: "entra" }] : [],
        tags,
    };
}

function aplicar(clienteId: string, texto: string, hash: string | null): Resposta<unknown> {
    if (!hash) return { status: 400, data: { erro: "Informe o hash da prévia.", motivo: "hash_ausente" } };

    let previa = simular(clienteId, texto);
    if (!previa.podeAplicar) return { status: 422, data: previa };

    const conteudo = `${clienteId.toUpperCase()}|${JSON.stringify(JSON.parse(limparJson(texto)))}`;
    if (texto.includes("fake: mudou") && !jaMudou.has(conteudo)) {
        jaMudou.add(conteudo);
        previa = simular(clienteId, texto);
    }
    if (previa.hash !== hash) {
        return {
            status: 409,
            data: {
                erro: "A configuração mudou desde a prévia. Confira a prévia nova antes de aplicar.",
                motivo: "previa_diferente",
                previa,
            },
        };
    }

    const alterado = !aplicados.has(conteudo);
    aplicados.add(conteudo);
    const resposta: ImportacaoAplicada = {
        clienteId,
        alterado,
        hash,
        aplicadoEm: textoLocal(new Date()),
        resumo: previa.resumo,
        equipamentosCriados: previa.equipamentos.map((equipamento) => equipamento.nome),
        avisos: previa.avisos,
        arquivoAnterior: {
            cliente: clienteId,
            tiposTag: [],
            equipamentosTag: [],
            regimes: [],
            contadorVida: [],
            estadoEquipamento: [],
            faixaValida: [
                { tag: `${clienteId}.TAG22`, minimo: 0, maximo: 900, minimoIndicaFalha: true, maximoIndicaFalha: true },
            ],
            valorCongelado: [{ tag: `${clienteId}.TAG24`, minimoMinutos: 15 }],
            somenteEvidenciaIndependente: [],
            balancoMassa: [],
        },
    };
    return { status: 200, data: resposta };
}

export async function responderFake(metodo: Metodo, url: string, corpo: unknown): Promise<Resposta<unknown>> {
    await esperar(ATRASO_MS);

    const endereco = new URL(url, "http://modo-falso");
    const [rota, clienteId, acao] = endereco.pathname.split("/").filter(Boolean).map(decodeURIComponent);
    const texto = typeof corpo === "string" ? corpo : "";

    if (metodo === "post" && rota === "importacao-tecnica" && (acao === "simular" || acao === "aplicar")) {
        if (!texto.trim()) return { status: 400, data: { erro: "O arquivo está vazio.", motivo: "corpo_vazio" } };
        if (texto.includes("fake: migration")) {
            // Na API real é 500, que a tela recebe como exceção com esta frase.
            throw new Error("O banco da IAApi ainda não tem a atualização desta tela (migration).");
        }
        if (acao === "aplicar") return aplicar(clienteId, texto, endereco.searchParams.get("hash"));
        const previa = simular(clienteId, texto);
        return { status: previa.podeAplicar ? 200 : 422, data: previa };
    }

    return { status: 404, data: { erro: `Modo falso: rota não simulada (${metodo.toUpperCase()} ${url}).`, motivo: "fake" } };
}
