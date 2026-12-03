// Modo de dados falsos da tela Relações entre tags (VITE_RELACOES_TAGS_FAKE=1).
// Responde no lugar da IAApi, no navegador, com o mesmo status e corpo do contrato
// (RelacoesTagsController). Nenhuma chamada sai daqui. Só é carregado com a variável ligada.
//
// O estado (relações, versão anterior e prévias) fica na memória da aba: aplicar, voltar,
// ativar e desativar mudam só essa memória. Recarregar a página zera tudo.
//
// Cenários (nomes montados com o cliente da tela, ex.: PK2.TAG25):
//   lista       3 relações da TAG25 ← TAG33, TAG24 (uma por estado das bombas TAG42/TAG43) e 6 relações
//               ativas, em qualquer estado, da TAG34 à TAG39 (TAG38 ← TAG27), para o selo "ao vivo"
//               (VITE_STATUS_RELACOES_FAKE: TAG34–37 e TAG25 verdes, TAG38 amarela, TAG39 cinza);
//   estados     TAG42/TAG43 (bombas) e TAG45 (válvula) com os rótulos do PK2; TAG44 (regime) sem rótulos;
//               a "só B-01" tem versão anterior guardada; a "as duas" está inativa
//   cliente VAZIO  lista vazia (VITE_CLIENTE_ID=VAZIO)
//   prévia, pela tag prevista:
//     TAG25  normal, nenhum aviso
//     TAG26  r2_baixo
//     TAG27  pouco_aplicavel (o estado troca muito)
//     TAG28  folga_baixa
//     TAG22  buraco em duas tags ao mesmo tempo (a prevista e a 1ª entrada)
//     TAG30  na 1ª aplicação, a prévia "se perde" (como num reinício da API): 409 vencida
//     TAG31  o Bridge não devolve pontos (bloqueio com detalheBridge)
//   recalibrar a relação "só B-02": logo depois da prévia, "outra pessoa" muda a relação:
//     aplicar dá 409 relacao_mudou
//   τ e descontinuidade: a relação "as duas" tem τ = 45 min e queda (recalibrar e duplicar os trazem);
//     prévia da TAG23 com sentido: 2 descontinuidades; nas outras tags, nenhuma. A série falsa ignora o τ
//   entradas TAG41 e TAG42 juntas: entradas_redundantes; nome já usado na mesma tag: nome_repetido
// Série longa (mais de 2 dias): pico de 1 minuto (+6 no real) a 70 % do período.
// Regras iguais às da API: período (fim > início, fim não futuro, até 7 dias), até 4 entradas,
// 300 minutos válidos no mínimo, prevista fora das entradas, sem tag repetida. Prévia vale 15 min.

import type {
    AvisoRelacao,
    CandidatoRelacao,
    DescontinuidadeRelacao,
    EstadoObservado,
    PontoSerieRelacao,
    RelacaoTag,
    RelacaoTagConsulta,
    RelacaoTagResumo,
    SimulacaoRelacao,
    SimularRelacaoPedido,
    TagEstadoCadastrada,
    ValorEstado,
    VersaoRelacaoResumo,
} from "./relacoesTags";
import type { AvisoTreinoPerfil, Metodo, Resposta } from "./treinoPerfil";
import { textoLocal } from "./treinoPerfil";

const ATRASO_MS = 900;
const VALIDADE_MS = 15 * 60 * 1000;
const MINUTOS_MINIMOS = 300;
const ENTRADAS_MAXIMAS = 4;
const JANELA = 10;
const PERSISTENCIA = 3;
const MULTIPLICADOR = 6;
const MULTIPLICADOR_DESCONTINUIDADE = 8;
const DIAS_MAXIMOS = 7;

function esperar(ms: number) {
    return new Promise((resolve) => setTimeout(resolve, ms));
}

// Sufixo da tag (PK2.TAG25 → TAG25), para os cenários não dependerem do cliente.
function sufixo(tag: string): string {
    const partes = tag.toUpperCase().split(".");
    return partes[partes.length - 1];
}

function nomeTag(clienteId: string, suf: string): string {
    return `${clienteId}.${suf}`;
}

// Pseudoaleatório estável por minuto (mesma prévia, mesmos números).
function ruido(i: number, semente: number): number {
    const x = Math.sin(i * 12.9898 + semente * 78.233) * 43758.5453;
    return x - Math.floor(x) - 0.5;
}

interface EstadoRelacao {
    relacao: RelacaoTag;
    // Versão para a qual o "voltar" leva (a última guardada).
    anterior: RelacaoTag | null;
    origemAnterior: string;
    dataAnterior: string;
    versaoCarimbo: number;
}

interface SimulacaoGuardada {
    clienteId: string;
    relacaoId: number | null;
    carimbo: string;
    validaAte: number;
    candidato: CandidatoRelacao;
}

const relacoesPorCliente = new Map<string, Map<number, EstadoRelacao>>();
const simulacoes = new Map<string, SimulacaoGuardada>();
let proximoId = 100;
let vencidaUsada = false;
const mudancaPendente = new Set<number>();

function carimboDe(estado: EstadoRelacao): string {
    return `fake-${estado.relacao.id}-${estado.versaoCarimbo}`;
}

function relacaoBase(clienteId: string, id: number, nome: string, condicao: string, ativo: boolean): RelacaoTag {
    const t = (s: string) => nomeTag(clienteId, s);
    return {
        id,
        clienteId,
        tagName: t("TAG25"),
        nome,
        ativo,
        entradas: `${t("TAG33")}=0.82;${t("TAG24")}=-0.37`,
        intercepto: 4.1,
        sigma1Minuto: 0.21,
        toleranciaDesvio: 0.74,
        multiplicador: MULTIPLICADOR,
        condicaoEstado: condicao,
        janelaMinutos: JANELA,
        persistenciaMinutos: PERSISTENCIA,
        periodoInicio: "2026-11-12T15:00:00",
        periodoFim: "2026-11-13T15:00:00",
        pontos: 512,
        r2: 0.962,
        simulacaoId: null,
        tauMinutos: null,
        sentidoDescontinuidade: null,
        multiplicadorDescontinuidade: null,
        equipamentoIaId: null,
        observacao: null,
        dataCriacao: "2026-11-20T10:00:00",
        dataAtualizacao: null,
    };
}

function relacoesDo(clienteId: string): Map<number, EstadoRelacao> {
    let mapa = relacoesPorCliente.get(clienteId);
    if (mapa) return mapa;

    mapa = new Map();
    relacoesPorCliente.set(clienteId, mapa);
    if (clienteId.toUpperCase() === "VAZIO") return mapa;

    const t = (s: string) => nomeTag(clienteId, s);
    // Bombas: 2 = Operando, 0 = Parada (rótulos do PK2).
    const so1 = relacaoBase(clienteId, 1, "TAG25 · só B-01", `${t("TAG42")}=2;${t("TAG43")}=0`, true);
    const so2 = relacaoBase(clienteId, 2, "TAG25 · só B-02", `${t("TAG42")}=0;${t("TAG43")}=2`, true);
    const duas = relacaoBase(clienteId, 3, "TAG25 · as duas", `${t("TAG42")}=2;${t("TAG43")}=2`, false);
    so2.toleranciaDesvio = 0.91;
    so2.r2 = 0.948;
    duas.r2 = 0.931;
    duas.tauMinutos = 45;
    duas.sentidoDescontinuidade = "queda";

    const anteriorSo1: RelacaoTag = { ...so1, toleranciaDesvio: 0.88, r2: 0.951, intercepto: 3.7, pontos: 431 };
    anteriorSo1.periodoInicio = "2026-11-10T08:00:00";
    anteriorSo1.periodoFim = "2026-11-11T08:00:00";
    so1.dataAtualizacao = "2026-11-24T16:30:00";

    mapa.set(1, { relacao: so1, anterior: anteriorSo1, origemAnterior: "calibracao", dataAnterior: "2026-11-24T16:30:00", versaoCarimbo: 2 });
    mapa.set(2, { relacao: so2, anterior: null, origemAnterior: "", dataAnterior: "", versaoCarimbo: 1 });
    mapa.set(3, { relacao: duas, anterior: null, origemAnterior: "", dataAnterior: "", versaoCarimbo: 1 });

    // TAG34 a TAG39, ids 4 a 9: uma entrada cada, qualquer estado.
    const entradasAoVivo: [string, string][] = [
        ["TAG34", "TAG33"],
        ["TAG35", "TAG33"],
        ["TAG36", "TAG24"],
        ["TAG37", "TAG24"],
        ["TAG38", "TAG27"],
        ["TAG39", "TAG33"],
    ];
    entradasAoVivo.forEach(([prevista, entrada], indice) => {
        const id = 4 + indice;
        const relacao = relacaoBase(clienteId, id, `${prevista} · qualquer estado`, "", true);
        relacao.tagName = t(prevista);
        relacao.entradas = `${t(entrada)}=0.9`;
        relacao.condicaoEstado = null;
        mapa.set(id, { relacao, anterior: null, origemAnterior: "", dataAnterior: "", versaoCarimbo: 1 });
    });
    return mapa;
}

function resumoVersao(estado: EstadoRelacao): VersaoRelacaoResumo | null {
    const a = estado.anterior;
    if (!a) return null;
    return {
        id: estado.versaoCarimbo * 10 + a.id,
        origem: estado.origemAnterior,
        dataVersao: estado.dataAnterior,
        nome: a.nome,
        ativo: a.ativo,
        entradas: a.entradas,
        intercepto: a.intercepto,
        toleranciaDesvio: a.toleranciaDesvio,
        condicaoEstado: a.condicaoEstado,
        janelaMinutos: a.janelaMinutos,
        persistenciaMinutos: a.persistenciaMinutos,
        periodoInicio: a.periodoInicio,
        periodoFim: a.periodoFim,
        pontos: a.pontos,
        r2: a.r2,
        simulacaoId: a.simulacaoId,
    };
}

function consultaDe(clienteId: string, estado: EstadoRelacao): RelacaoTagConsulta {
    return { clienteId, relacao: { ...estado.relacao }, carimbo: carimboDe(estado), versaoAnterior: resumoVersao(estado) };
}

function resumoLista(estado: EstadoRelacao): RelacaoTagResumo {
    const r = estado.relacao;
    return {
        id: r.id,
        nome: r.nome,
        tagPrevista: r.tagName,
        ativo: r.ativo,
        entradas: r.entradas,
        condicaoEstado: r.condicaoEstado,
        toleranciaDesvio: r.toleranciaDesvio,
        r2: r.r2,
        periodoInicio: r.periodoInicio,
        periodoFim: r.periodoFim,
        dataCalibracao: r.dataAtualizacao ?? r.dataCriacao,
    };
}

// Grava: guarda a linha atual como versão anterior e troca pela nova (mesma "transação").
function gravar(estado: EstadoRelacao, nova: RelacaoTag, origem: string) {
    estado.anterior = { ...estado.relacao };
    estado.origemAnterior = origem;
    estado.dataAnterior = textoLocal(new Date());
    estado.relacao = { ...nova, dataAtualizacao: textoLocal(new Date()) };
    estado.versaoCarimbo += 1;
}

function aviso(codigo: string, mensagem: string, valor: number | null = null, limite: number | null = null): AvisoTreinoPerfil {
    return { codigo, mensagem, valor, limite };
}

function avisoTag(codigo: string, mensagem: string, tag: string | null, valor: number | null, limite: number | null): AvisoRelacao {
    return { codigo, mensagem, valor, limite, tag };
}

function lerData(texto: unknown): Date | null {
    if (typeof texto !== "string" || !texto) return null;
    const data = new Date(texto);
    return Number.isNaN(data.getTime()) ? null : data;
}

function bloqueiosDoPeriodo(inicio: Date, fim: Date): AvisoTreinoPerfil[] {
    const bloqueios: AvisoTreinoPerfil[] = [];
    if (fim <= inicio) bloqueios.push(aviso("periodo_invertido", "O fim do período precisa ser depois do início."));
    if (fim.getTime() > Date.now()) bloqueios.push(aviso("periodo_no_futuro", "O fim do período não pode estar no futuro."));
    const dias = (fim.getTime() - inicio.getTime()) / 86_400_000;
    if (dias > DIAS_MAXIMOS) {
        bloqueios.push(aviso("periodo_longo", `O período pode ter no máximo ${DIAS_MAXIMOS} dias.`, dias, DIAS_MAXIMOS));
    }
    return bloqueios;
}

// Valor de cada tag de estado nas 3 combinações: só B-01, só B-02, as duas bombas.
const VALORES_POR_TAG: Record<string, number[]> = {
    TAG42: [2, 0, 2], // Bomba B-01: Operando, Parada, Operando
    TAG43: [0, 2, 2], // Bomba B-02: Parada, Operando, Operando
    TAG44: [0, 1, 1], // regime, sem rótulos
    TAG45: [2, 2, 0], // Válvula V-01: Aberta, Aberta, Fechada
};

function estadosNoPeriodo(tags: string[], minutos: number, trocaMuito: boolean): EstadoObservado[] {
    if (tags.length === 0) return [];
    const fatias = trocaMuito ? [0.4, 0.35, 0.25] : [0.55, 0.3, 0.15];
    return fatias.map((fatia, i) => ({
        valores: tags.map((tag) => ({ tag, valor: (VALORES_POR_TAG[sufixo(tag)] ?? [1, 0, 1])[i] })),
        minutos: Math.round(minutos * fatia),
        percentual: Math.round(fatia * 1000) / 10,
    }));
}

// Rótulos do PK2 (dicionário do CLP): bombas e válvula.
const ROTULOS_BOMBA = ["Parada", "Partindo", "Operando", "Parando", "Falha", "Manutenção"].map((rotulo, valor) => ({
    valor,
    rotulo,
}));
const ROTULOS_VALVULA = ["Fechada", "Abrindo", "Aberta", "Fechando", "Falha"].map((rotulo, valor) => ({ valor, rotulo }));

// Rota estados: cada valor com o rótulo do cadastro (null sem rótulo), como na API.
function comRotulos(clienteId: string, combinacoes: EstadoObservado[]) {
    const cadastro = tagsEstado(clienteId);
    return combinacoes.map((c) => ({
        ...c,
        valores: c.valores.map((v) => ({
            ...v,
            rotulo:
                cadastro
                    .find((e) => e.tag.toUpperCase() === v.tag.toUpperCase())
                    ?.rotulosEstados?.find((r) => Math.abs(r.valor - v.valor) <= 0.001)?.rotulo ?? null,
        })),
    }));
}

function responderEstados(clienteId: string, url: URL): Resposta<unknown> {
    const tags = (url.searchParams.get("tags") ?? "").split(/[,;]/).map((t) => t.trim()).filter(Boolean);
    const inicio = lerData(url.searchParams.get("inicio"));
    const fim = lerData(url.searchParams.get("fim"));
    if (!inicio || !fim) return { status: 400, data: { erro: "Informe inicio e fim juntos." } };

    const bloqueios = bloqueiosDoPeriodo(inicio, fim);
    if (tags.length === 0) bloqueios.push(aviso("sem_tags", "Informe ao menos uma tag de estado."));
    if (tags.some((t) => sufixo(t) === "TAG31")) {
        bloqueios.push(aviso("bridge_sem_pontos", "O Bridge não devolveu pontos para o período."));
    }

    const minutos = Math.max(0, Math.round((fim.getTime() - inicio.getTime()) / 60_000));
    const corpo = {
        clienteId,
        tags,
        inicio: textoLocal(inicio),
        fim: textoLocal(fim),
        minutosPeriodo: bloqueios.length ? null : minutos,
        minutosSemLeitura: bloqueios.length ? null : Math.round(minutos * 0.01),
        combinacoes: bloqueios.length ? [] : comRotulos(clienteId, estadosNoPeriodo(tags, minutos, false)),
        bloqueios,
        detalheBridge: bloqueios.some((b) => b.codigo === "bridge_sem_pontos") ? "Bridge: 0 pontos (simulado)." : null,
    };
    return { status: bloqueios.length ? 400 : 200, data: corpo };
}

function tagsEstado(clienteId: string): TagEstadoCadastrada[] {
    if (clienteId.toUpperCase() === "VAZIO") return [];
    const t = (s: string) => nomeTag(clienteId, s);
    const equipamento = (tag: string, id: number, nome: string, rotulos: { valor: number; rotulo: string }[]) => ({
        tag: t(tag),
        estadoEquipamento: true,
        estadoEquipamentoAtivo: true,
        equipamentoIaId: id,
        equipamento: nome,
        rotulosEstados: rotulos,
    });
    return [
        { ...equipamento("TAG42", 7, "Bomba B-01", ROTULOS_BOMBA), regime: true, tagsDosRegimes: [t("TAG25"), t("TAG33")] },
        { ...equipamento("TAG43", 8, "Bomba B-02", ROTULOS_BOMBA), regime: true, tagsDosRegimes: [t("TAG25")] },
        // Só de regime: sem equipamento e sem rótulos (a tela mostra o número).
        {
            tag: t("TAG44"),
            estadoEquipamento: false,
            estadoEquipamentoAtivo: null,
            equipamentoIaId: null,
            equipamento: null,
            rotulosEstados: null,
            regime: true,
            tagsDosRegimes: [t("TAG27")],
        },
        { ...equipamento("TAG45", 9, "Válvula V-01", ROTULOS_VALVULA), regime: false, tagsDosRegimes: [] },
    ];
}

// Bloqueios do pedido que não dependem do Bridge (como na API: antes de buscar).
function bloqueiosDoPedido(clienteId: string, p: SimularRelacaoPedido): AvisoTreinoPerfil[] {
    const bloqueios: AvisoTreinoPerfil[] = [];
    const prevista = p.tagPrevista.toUpperCase();
    const entradas = p.entradas.map((e) => e.toUpperCase());
    const condicao = p.condicao.map((c) => c.tag.toUpperCase());

    if (entradas.includes(prevista) || condicao.includes(prevista)) {
        bloqueios.push(aviso("prevista_nas_entradas", "A tag prevista não pode ser entrada nem fazer parte da condição."));
    }
    const todas = [...entradas, ...condicao];
    if (new Set(todas).size !== todas.length) {
        bloqueios.push(aviso("tag_repetida", "Uma tag aparece mais de uma vez nas entradas ou na condição."));
    }
    if (entradas.length > ENTRADAS_MAXIMAS) {
        bloqueios.push(
            aviso("entradas_demais", `Use no máximo ${ENTRADAS_MAXIMAS} entradas.`, entradas.length, ENTRADAS_MAXIMAS)
        );
    }

    const relacoes = relacoesDo(clienteId);
    if (p.relacaoId !== null) {
        const atual = relacoes.get(p.relacaoId);
        if (!atual) bloqueios.push(aviso("relacao_inexistente", "Relação não encontrada para o cliente."));
        else if (atual.relacao.tagName.toUpperCase() !== prevista) {
            bloqueios.push(aviso("relacao_de_outra_tag", "A relação escolhida é de outra tag prevista."));
        }
    }
    const repetido = [...relacoes.values()].some(
        (e) =>
            e.relacao.id !== p.relacaoId &&
            e.relacao.tagName.toUpperCase() === prevista &&
            e.relacao.nome.trim().toUpperCase() === p.nome.trim().toUpperCase()
    );
    if (repetido) bloqueios.push(aviso("nome_repetido", "Já existe uma relação com este nome para esta tag."));

    // Mesmas mensagens do RegrasTagValidacao (T46.1).
    const invalido = (mensagem: string) => bloqueios.push(aviso("cadastro_invalido", mensagem));
    if (p.tauMinutos != null && !(p.tauMinutos >= 1 && p.tauMinutos <= 2000)) {
        invalido("TauMinutos deve estar entre 1 e 2000 (ou vazio: relação estática).");
    }
    if (p.sentidoDescontinuidade != null && p.tauMinutos == null) {
        invalido("SentidoDescontinuidade exige TauMinutos (a descontinuidade só vale na relação dinâmica).");
    }
    if (p.multiplicadorDescontinuidade != null) {
        if (!(p.multiplicadorDescontinuidade > 0)) {
            invalido("MultiplicadorDescontinuidade deve ser finito e > 0 (ou vazio: padrão da chave).");
        }
        if (p.sentidoDescontinuidade == null) {
            invalido("MultiplicadorDescontinuidade exige SentidoDescontinuidade.");
        }
    }

    return bloqueios;
}

function responderSimular(clienteId: string, corpo: unknown): Resposta<unknown> {
    const p = corpo as SimularRelacaoPedido;
    if (!p?.clienteId || !p.tagPrevista || !p.nome) {
        return { status: 400, data: { erro: "clienteId, nome e tagPrevista são obrigatórios." } };
    }
    if (!p.entradas?.length || p.entradas.some((e) => !e?.trim())) {
        return { status: 400, data: { erro: "Informe ao menos uma entrada, sem tag vazia." } };
    }
    const inicio = lerData(p.inicio);
    const fim = lerData(p.fim);
    if (!inicio || !fim) return { status: 400, data: { erro: "Informe inicio e fim juntos." } };

    const condicao: ValorEstado[] = p.condicao ?? [];
    const pedido: SimularRelacaoPedido = { ...p, relacaoId: p.relacaoId ?? null, condicao };
    const cenario = sufixo(p.tagPrevista);
    const sufixosEntradas = p.entradas.map(sufixo);

    const bloqueios = [...bloqueiosDoPeriodo(inicio, fim), ...bloqueiosDoPedido(clienteId, pedido)];
    if (bloqueios.length === 0 && cenario === "TAG31") {
        bloqueios.push(aviso("bridge_sem_pontos", "O Bridge não devolveu pontos para uma das tags no período."));
    }
    if (bloqueios.length === 0 && sufixosEntradas.includes("TAG41") && sufixosEntradas.includes("TAG42")) {
        bloqueios.push(aviso("entradas_redundantes", "As entradas TAG41 e TAG42 andam juntas: use só uma delas."));
    }

    const minutosPeriodo = Math.round((fim.getTime() - inicio.getTime()) / 60_000);
    const trocaMuito = cenario === "TAG27";
    const serie = bloqueios.length ? [] : montarSerie(inicio, minutosPeriodo, condicao.length > 0, cenario);
    const naCondicao = serie.filter((s) => s.naCondicao && s.real !== null && s.previsto !== null).length;
    if (bloqueios.length === 0 && naCondicao < MINUTOS_MINIMOS) {
        bloqueios.push(
            aviso(
                "minutos_insuficientes",
                `Só ${naCondicao} minutos válidos no período (mínimo ${MINUTOS_MINIMOS}).`,
                naCondicao,
                MINUTOS_MINIMOS
            )
        );
    }

    const base = {
        mensagem: bloqueios.length ? "Prévia bloqueada." : "Prévia pronta (nada foi gravado).",
        gravado: false,
        clienteId,
        relacaoId: pedido.relacaoId,
        nome: p.nome,
        tagPrevista: p.tagPrevista,
        inicio: textoLocal(inicio),
        fim: textoLocal(fim),
    };

    if (bloqueios.length) {
        const vazia: SimulacaoRelacao = {
            ...base,
            bloqueios,
            detalheBridge: bloqueios.some((b) => b.codigo === "bridge_sem_pontos") ? "Bridge: 0 pontos (simulado)." : null,
            simulacaoId: null,
            validaAte: null,
            carimboAtual: null,
            candidato: null,
            atual: null,
            minutosPeriodo: null,
            aplicabilidade: null,
            folgaPeriodo: null,
            serie: [],
            estadosObservados: [],
            avisos: [],
            informacoes: [],
        };
        return { status: 400, data: vazia };
    }

    const sigma = cenario === "TAG26" ? 1.9 : 0.2;
    const tolerancia = Math.round(MULTIPLICADOR * sigma * 1000) / 1000;
    const avaliaveis = serie.filter((s) => s.desvio !== null);
    const maiorDesvio = Math.max(...avaliaveis.map((s) => Math.abs(s.desvio as number)));
    const folga = cenario === "TAG28" ? 0.93 : Math.round((maiorDesvio / tolerancia) * 100) / 100;
    const aplicabilidade = trocaMuito ? 14.6 : Math.round((avaliaveis.length / serie.length) * 1000) / 10;
    const r2 = cenario === "TAG26" ? 0.71 : 0.962;

    const avisos: AvisoRelacao[] = [];
    if (r2 < 0.9) avisos.push(avisoTag("r2_baixo", `R² ${r2} abaixo de 0,9.`, null, r2, 0.9));
    if (aplicabilidade < 20) {
        avisos.push(avisoTag("pouco_aplicavel", `Só ${aplicabilidade} % dos minutos com janela avaliável.`, null, aplicabilidade, 20));
    }
    if (folga > 0.8) avisos.push(avisoTag("folga_baixa", `Maior desvio a ${folga} da tolerância.`, null, folga, 0.8));
    if (cenario === "TAG22") {
        for (const tag of [p.tagPrevista, p.entradas[0]]) {
            avisos.push(avisoTag("buraco", `${tag}: maior trecho sem leitura de 95 min.`, tag, 95, 60));
        }
    }
    if (condicao.length === 0 && tagsEstado(clienteId).length > 0) {
        avisos.push(
            avisoTag("estados_misturados", "Sem condição, e as tags de estado tiveram 3 combinações no período.", null, 3, 1)
        );
    }

    const tagsCondicao = condicao.map((c) => c.tag);
    const estadosObservados = estadosNoPeriodo(
        tagsCondicao.length ? tagsCondicao : tagsEstado(clienteId).slice(0, 2).map((t) => t.tag),
        minutosPeriodo,
        trocaMuito
    );
    // Como na API: valor = % dos minutos do período na condição.
    const naCondicaoPercentual =
        Math.round((serie.filter((s) => s.naCondicao).length / Math.max(1, serie.length)) * 1000) / 10;
    const informacoes = condicao.length
        ? [
              aviso(
                  "minutos_na_condicao",
                  `A condição vale em ${naCondicaoPercentual} % do período; ${naCondicao} minutos têm todas as tags.`,
                  naCondicaoPercentual,
                  null
              ),
          ]
        : [];

    const coeficientes = p.entradas.map((tag, i) => ({ tag, coeficiente: i === 0 ? 0.82 : -0.37 / i }));
    const candidato: CandidatoRelacao = {
        tagPrevista: p.tagPrevista,
        nome: p.nome,
        intercepto: 4.1,
        coeficientes,
        entradas: coeficientes.map((c) => `${c.tag}=${c.coeficiente}`).join(";"),
        condicaoEstado: condicao.length ? condicao.map((c) => `${c.tag}=${c.valor}`).join(";") : null,
        sigma1Minuto: sigma * 1.4,
        sigmaJanela: sigma,
        toleranciaDesvio: tolerancia,
        multiplicador: MULTIPLICADOR,
        janelaMinutos: JANELA,
        persistenciaMinutos: PERSISTENCIA,
        r2,
        pontos: naCondicao,
        janelasAvaliaveis: avaliaveis.length,
        periodoInicio: textoLocal(inicio),
        periodoFim: textoLocal(fim),
    };

    // Como na API: os campos da resposta no tempo só aparecem quando usados.
    let descontinuidades: DescontinuidadeRelacao[] | undefined;
    if (p.tauMinutos != null) {
        candidato.tauMinutos = p.tauMinutos;
        descontinuidades = [];
        if (p.sentidoDescontinuidade != null) {
            const limite = (p.multiplicadorDescontinuidade ?? MULTIPLICADOR_DESCONTINUIDADE) * candidato.sigma1Minuto;
            candidato.sentidoDescontinuidade = p.sentidoDescontinuidade;
            if (p.multiplicadorDescontinuidade != null) {
                candidato.multiplicadorDescontinuidade = p.multiplicadorDescontinuidade;
            }
            candidato.limiteDescontinuidade = limite;
            if (cenario === "TAG23") {
                const sinal = p.sentidoDescontinuidade === "subida" ? 1 : -1;
                descontinuidades = [0.3, 0.6].map((fracao) => ({
                    dataHora: serie[Math.floor(serie.length * fracao)].dataHora,
                    passo: sinal * limite * 2,
                }));
            }
        }
    }

    const relacoes = relacoesDo(clienteId);
    const atual = pedido.relacaoId !== null ? relacoes.get(pedido.relacaoId) ?? null : null;
    const simulacaoId = crypto.randomUUID();
    const validaAte = Date.now() + VALIDADE_MS;
    const carimbo = atual ? carimboDe(atual) : "sem-relacao";

    // TAG30: a 1ª prévia não fica guardada (como se a API tivesse reiniciado).
    if (!(cenario === "TAG30" && !vencidaUsada)) {
        simulacoes.set(simulacaoId, { clienteId, relacaoId: pedido.relacaoId, carimbo, validaAte, candidato });
    } else {
        vencidaUsada = true;
    }
    // "Só B-02": logo depois da prévia, "outra pessoa" muda a relação.
    if (atual && atual.relacao.id === 2 && !mudancaPendente.has(2)) {
        mudancaPendente.add(2);
        gravar(atual, { ...atual.relacao, observacao: "alterada por outra pessoa (simulado)" }, "calibracao");
    }

    const resposta: SimulacaoRelacao = {
        ...base,
        bloqueios: [],
        detalheBridge: null,
        simulacaoId,
        validaAte: textoLocal(new Date(validaAte)),
        carimboAtual: carimbo,
        candidato,
        atual: atual ? { ...atual.relacao } : null,
        minutosPeriodo,
        aplicabilidade,
        folgaPeriodo: folga,
        serie,
        descontinuidades,
        estadosObservados,
        avisos,
        informacoes,
    };
    return { status: 200, data: resposta };
}

// Série por minuto: real, previsto, resíduo e desvio (média de JANELA minutos na condição).
function montarSerie(inicio: Date, minutos: number, comCondicao: boolean, cenario: string): PontoSerieRelacao[] {
    const serie: PontoSerieRelacao[] = [];
    const residuos: (number | null)[] = [];
    const escala = cenario === "TAG26" ? 4 : 0.6;

    for (let i = 0; i < minutos; i++) {
        const data = new Date(inicio.getTime() + i * 60_000);
        // Estado: blocos de 90 min (TAG27: blocos de 8 min, troca muito).
        const bloco = cenario === "TAG27" ? 8 : 90;
        const naCondicao = !comCondicao || Math.floor(i / bloco) % 3 !== 2;
        const semLeitura = cenario === "TAG22" && i >= 200 && i < 295;

        const previsto = semLeitura ? null : 50 + 8 * Math.sin(i / 120) + 3 * Math.sin(i / 17);
        // Série longa (mais de 2 dias): um pico de 1 minuto a 70 % do período, para conferir que a
        // redução de pontos do gráfico não o esconde.
        const pico = minutos > 2 * 1440 && i === Math.floor(minutos * 0.7) ? 6 : 0;
        const residuo =
            previsto === null
                ? null
                : ruido(i, 1) * escala + (cenario === "TAG28" ? 0.4 * Math.sin(i / 40) : 0) + pico;
        const real = previsto === null || residuo === null ? null : previsto + residuo;

        residuos.push(naCondicao ? residuo : null);
        const janela = residuos.slice(-JANELA);
        const desvio =
            janela.length === JANELA && janela.every((r) => r !== null)
                ? (janela as number[]).reduce((s, r) => s + r, 0) / JANELA
                : null;

        serie.push({ dataHora: textoLocal(data), real, previsto, residuo, desvio, naCondicao });
    }
    return serie;
}

function responderAplicar(clienteId: string, corpo: unknown): Resposta<unknown> {
    const { simulacaoId } = (corpo ?? {}) as { simulacaoId?: string };
    if (!simulacaoId) return { status: 400, data: { erro: "simulacaoId inválido." } };

    const sim = simulacoes.get(simulacaoId);
    if (sim && sim.clienteId !== clienteId) {
        return { status: 400, data: { erro: "A prévia é de outro cliente." } };
    }
    if (!sim || sim.validaAte < Date.now()) {
        simulacoes.delete(simulacaoId);
        return {
            status: 409,
            data: { erro: "Prévia desconhecida ou vencida: gere outra.", motivo: "simulacao_desconhecida_ou_vencida" },
        };
    }
    simulacoes.delete(simulacaoId);

    const relacoes = relacoesDo(clienteId);
    let estado: EstadoRelacao;
    if (sim.relacaoId !== null) {
        const atual = relacoes.get(sim.relacaoId);
        if (!atual || carimboDe(atual) !== sim.carimbo) {
            return { status: 409, data: { erro: "A relação mudou depois da prévia.", motivo: "relacao_mudou" } };
        }
        estado = atual;
    } else {
        const id = proximoId++;
        estado = {
            relacao: relacaoBase(clienteId, id, sim.candidato.nome, "", true),
            anterior: null,
            origemAnterior: "",
            dataAnterior: "",
            versaoCarimbo: 0,
        };
        relacoes.set(id, estado);
    }

    const c = sim.candidato;
    const nova: RelacaoTag = {
        ...estado.relacao,
        tagName: c.tagPrevista,
        nome: c.nome,
        ativo: true,
        entradas: c.entradas,
        intercepto: c.intercepto,
        sigma1Minuto: c.sigma1Minuto,
        toleranciaDesvio: c.toleranciaDesvio,
        multiplicador: c.multiplicador,
        condicaoEstado: c.condicaoEstado,
        janelaMinutos: c.janelaMinutos,
        persistenciaMinutos: c.persistenciaMinutos,
        periodoInicio: c.periodoInicio,
        periodoFim: c.periodoFim,
        pontos: c.pontos,
        r2: c.r2,
        tauMinutos: c.tauMinutos ?? null,
        sentidoDescontinuidade: c.sentidoDescontinuidade ?? null,
        multiplicadorDescontinuidade: c.multiplicadorDescontinuidade ?? null,
        simulacaoId,
    };

    if (estado.versaoCarimbo === 0) {
        // Relação nova: sem versão anterior.
        estado.relacao = { ...nova, dataCriacao: textoLocal(new Date()) };
        estado.versaoCarimbo = 1;
    } else {
        gravar(estado, nova, "calibracao");
    }
    return gravado(clienteId, estado, "aplicado", true, simulacaoId);
}

function gravado(
    clienteId: string,
    estado: EstadoRelacao,
    acao: string,
    alterado: boolean,
    simulacaoId: string | null = null
): Resposta<unknown> {
    const mensagens: Record<string, string> = {
        aplicado: "Relação gravada e ativa.",
        restaurado: "Versão anterior restaurada.",
        ativado: alterado ? "Relação ativada." : "A relação já estava ativa.",
        desativado: alterado ? "Relação desativada." : "A relação já estava inativa.",
    };
    return { status: 200, data: { mensagem: mensagens[acao], acao, alterado, simulacaoId, ...consultaDe(clienteId, estado) } };
}

function responderGravacaoDaRelacao(
    clienteId: string,
    id: number,
    acao: string,
    corpo: unknown
): Resposta<unknown> {
    const { carimboAtual } = (corpo ?? {}) as { carimboAtual?: string };
    if (!carimboAtual) {
        return { status: 400, data: { erro: "carimboAtual é obrigatório: envie o carimbo da relação que a tela mostrou." } };
    }
    const estado = relacoesDo(clienteId).get(id);
    if (!estado) {
        return { status: 404, data: { erro: "Relação não encontrada para o cliente.", motivo: "relacao_inexistente" } };
    }
    if (carimboDe(estado) !== carimboAtual) {
        return { status: 409, data: { erro: "A relação mudou depois que a tela a leu.", motivo: "relacao_mudou" } };
    }

    if (acao === "restaurar-anterior") {
        if (!estado.anterior) {
            return { status: 404, data: { erro: "A relação não tem versão anterior guardada.", motivo: "sem_versao_anterior" } };
        }
        const anterior = estado.anterior;
        gravar(estado, anterior, "restauracao");
        return gravado(clienteId, estado, "restaurado", true);
    }

    const ativar = acao === "ativar";
    if (estado.relacao.ativo === ativar) return gravado(clienteId, estado, ativar ? "ativado" : "desativado", false);
    gravar(estado, { ...estado.relacao, ativo: ativar }, ativar ? "ativacao" : "desativacao");
    return gravado(clienteId, estado, ativar ? "ativado" : "desativado", true);
}

export async function responderFake(
    metodo: Metodo,
    url: string,
    corpo: unknown,
    clienteDaTela: string
): Promise<Resposta<unknown>> {
    await esperar(metodo === "get" ? ATRASO_MS / 3 : ATRASO_MS);

    const endereco = new URL(url, "http://fake");
    const partes = endereco.pathname.split("/").filter(Boolean).map(decodeURIComponent);
    // partes[0] = "relacoes-tags"
    const [, primeira, segunda, terceira] = partes;

    if (metodo === "post" && primeira === "simular") return responderSimular(clienteDaTela, corpo);
    if (metodo === "post" && primeira === "aplicar") {
        const cliente = (corpo as { clienteId?: string } | null)?.clienteId ?? clienteDaTela;
        return responderAplicar(cliente, corpo);
    }

    const clienteId = primeira ?? clienteDaTela;
    if (metodo === "get" && partes.length === 2) {
        return { status: 200, data: [...relacoesDo(clienteId).values()].map(resumoLista) };
    }
    if (metodo === "get" && segunda === "tags-estado") {
        return { status: 200, data: { clienteId, tags: tagsEstado(clienteId) } };
    }
    if (metodo === "get" && segunda === "estados") return responderEstados(clienteId, endereco);

    const id = Number(segunda);
    if (Number.isInteger(id)) {
        if (metodo === "get" && partes.length === 3) {
            const estado = relacoesDo(clienteId).get(id);
            return estado
                ? { status: 200, data: consultaDe(clienteId, estado) }
                : { status: 404, data: { erro: "Relação não encontrada para o cliente.", motivo: "relacao_inexistente" } };
        }
        if (
            (metodo === "post" && terceira === "restaurar-anterior") ||
            (metodo === "patch" && (terceira === "ativar" || terceira === "desativar"))
        ) {
            return responderGravacaoDaRelacao(clienteId, id, terceira, corpo);
        }
    }

    return { status: 404, data: { erro: `Rota falsa não encontrada: ${metodo.toUpperCase()} ${url}` } };
}
