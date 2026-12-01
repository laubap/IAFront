// Modo de dados falsos do Detalhe técnico (VITE_DETALHE_TECNICO_FAKE=1).
// Responde no lugar da IAApi, no navegador, com o contrato de Docs/CONTRATO_TELAS_DEMO.md (parte C) e o equipamento
// de GET /api/tags/contexto. Números ilustrativos. Nenhuma chamada sai daqui. Só é carregado com a variável ligada.
//
// O cenário vem da tag da anomalia da tela (combina com VITE_ANOMALIAS_FAKE=1), com o início e o fim do episódio:
//   TAG25  relação entre tags decide; mudança de patamar junto; nível (TAG22) alarma junto; XV-01 sem leitura
//   TAG42  regra de estado (Bomba B-01 em Falha): sem faixa normal (tag digital)
//   TAG30  média decide; faixa normal por regime (duas faixas na série)
//   outras média decide, faixa do perfil; sem equipamento no contexto
//   TAG31  Bridge fora: série indisponível e sem unidades
// Mais de 24 h atrás: detalheDisponivel false (anomalia antiga).

import type {
    DetalheTecnico,
    DetectorDetalhe,
    EquipamentoDetalhe,
    FaixaNormalDetalhe,
    Medida,
    OutraTagDetalhe,
    PedidoDetalhe,
    RegraDetalhe,
    RelacaoDetalhe,
    SerieDetalhe,
} from "./detalheTecnico";
import type { Metodo, Resposta } from "./treinoPerfil";
import { textoLocal } from "./treinoPerfil";

const ATRASO_MS = 600;
const MINUTO = 60_000;
const SITUACAO_REGIME = "Bomba B-02 = Operando; Bomba B-01 diferente de Operando";
const EM_ANDAMENTO_MS = 5 * MINUTO;

function esperar(ms: number) {
    return new Promise((resolve) => setTimeout(resolve, ms));
}

const numero = (valor: number) => valor.toLocaleString("pt-BR", { maximumFractionDigits: 3 });

// Unidade com escala x10 no catálogo: a leitura vem multiplicada.
function medida(valor: number, unidade: string, fator = 10): Medida {
    return {
        valor,
        unidade,
        texto: `${numero(valor)} ${unidade}`.trim(),
        leitura: Math.round(valor * fator * 1000) / 1000,
    };
}

interface Cenario {
    descricao: string;
    unidade: string;
    fator: number;
    normal: number;
    anomalo: number;
    // Meia largura da faixa normal; null = tag sem faixa.
    faixa: number | null;
    ruido: number;
    equipamento: string | null;
}

function cenarioDe(sufixo: string): Cenario {
    switch (sufixo) {
        case "TAG25":
            return { descricao: "Vazão de recalque", unidade: "m3/h", fator: 10, normal: 118, anomalo: 105, faixa: 16, ruido: 0.6, equipamento: "Bomba B-01" };
        case "TAG42":
            return { descricao: "Estado da bomba B-01", unidade: "", fator: 1, normal: 2, anomalo: 4, faixa: null, ruido: 0, equipamento: "Bomba B-01" };
        case "TAG30":
            return { descricao: "Pressão de descarga", unidade: "bar", fator: 10, normal: 62, anomalo: 87.2, faixa: 8, ruido: 2, equipamento: "Bomba B-02" };
        default:
            return { descricao: "Tag de exemplo", unidade: "", fator: 1, normal: 50, anomalo: 64, faixa: 8, ruido: 2, equipamento: null };
    }
}

function serieDe(cenario: Cenario, inicio: number, fim: number, regime: boolean): SerieDetalhe {
    const de = inicio - 60 * MINUTO;
    const ate = Math.min(fim + 10 * MINUTO, Date.now());
    const pontos: SerieDetalhe["pontos"] = [];

    for (let t = de; t <= ate; t += MINUTO) {
        const i = Math.round((t - de) / MINUTO);
        const anomalia = t >= inicio && t <= fim;
        const onda = (Math.sin(i / 6) + Math.sin(i / 2.1) * 0.4) * cenario.ruido;
        const valor = Math.round(((anomalia ? cenario.anomalo : cenario.normal) + onda) * 100) / 100;
        pontos.push({
            dataHora: textoLocal(new Date(t)),
            valor,
            leitura: Math.round(valor * cenario.fator * 100) / 100,
            anomalia,
        });
    }

    const trecho = (a: number, b: number, meia: number, estado: string | null) => ({
        inicio: textoLocal(new Date(a)),
        fim: textoLocal(new Date(b)),
        minimo: cenario.normal - meia,
        maximo: cenario.normal + meia,
        media: cenario.normal,
        origem: regime ? "regime" : "perfil",
        estado,
    });
    const faixas =
        cenario.faixa === null
            ? []
            : regime
              ? [
                    trecho(de, inicio, cenario.faixa * 0.8, "Bomba B-02 operando, Bomba B-01 parada"),
                    trecho(inicio, ate, cenario.faixa, "Bomba B-02 operando, Bomba B-01 parada"),
                ]
              : [trecho(de, ate, cenario.faixa, null)];

    return {
        disponivel: true,
        unidade: cenario.unidade,
        inicio: textoLocal(new Date(de)),
        fim: textoLocal(new Date(ate)),
        pontos,
        faixas,
    };
}

function detector(
    id: string,
    nome: string,
    grupo: "media" | "regra",
    nota: number,
    leituras: number,
    inicio: string,
    frase: string
): DetectorDetalhe {
    return {
        id,
        nome,
        grupo,
        disparou: leituras > 0,
        nota,
        peso: grupo === "media" ? 0.15 : null,
        leiturasQueDisparou: leituras,
        primeiroDisparo: leituras > 0 ? inicio : null,
        frase,
    };
}

function montar(id: number, escopo: string, pedido: PedidoDetalhe): DetalheTecnico {
    const c = pedido.clienteId;
    const sufixo = pedido.tagName.split(".").pop()?.toUpperCase() ?? "";
    const cenario = cenarioDe(sufixo);
    const inicio = new Date(pedido.inicio).getTime();
    const fim = new Date(pedido.fim).getTime();
    const antiga = Date.now() - fim > 24 * 60 * MINUTO;
    const semBridge = sufixo === "TAG31";
    const leituras = Math.max(1, Math.round((fim - inicio) / MINUTO) + 1);
    const u = cenario.unidade;
    const m = (valor: number) => medida(valor, u, cenario.fator);

    const equipamentos: EquipamentoDetalhe[] = [
        {
            tagName: `${c}.TAG42`,
            equipamento: "Bomba B-01",
            leitura: sufixo === "TAG42" ? 4 : 2,
            rotulo: sufixo === "TAG42" ? "Falha" : "Operando",
            anomalo: sufixo === "TAG42",
            dataHora: pedido.fim,
        },
        { tagName: `${c}.TAG43`, equipamento: "Bomba B-02", leitura: 0, rotulo: "Parada", anomalo: false, dataHora: pedido.fim },
        { tagName: `${c}.TAG45`, equipamento: "Válvula de entrada XV-01", leitura: null, rotulo: null, anomalo: null, dataHora: null },
    ];

    let detectores: DetectorDetalhe[];
    let relacoes: RelacaoDetalhe[] = [];
    let regras: RegraDetalhe[] = [];
    let outrasTags: OutraTagDetalhe[] = [];
    let mensagem: string;
    let faixaNormal: FaixaNormalDetalhe | null = null;

    if (cenario.faixa !== null) {
        const minimo = m(cenario.normal - cenario.faixa);
        const maximo = m(cenario.normal + cenario.faixa);
        const posicao = cenario.anomalo > maximo.valor ? "acima" : cenario.anomalo < minimo.valor ? "abaixo" : "dentro";
        const regime = sufixo === "TAG30";
        faixaNormal = {
            origem: regime ? "regime" : "perfil",
            estado: regime
                ? { chave: "TAG43=2|TAG42=0", texto: SITUACAO_REGIME, amostras: 412 }
                : null,
            minimo,
            maximo,
            media: m(cenario.normal),
            posicao,
            frase:
                `${m(cenario.anomalo).texto} está ${posicao === "dentro" ? "dentro" : `${posicao}`} da faixa normal ` +
                `${regime ? `com ${SITUACAO_REGIME}` : "da tag"} (${numero(minimo.valor)} a ${maximo.texto}).`,
        };
    }

    if (sufixo === "TAG25") {
        mensagem =
            "Vazão de recalque em 105 m3/h, 13,65 m3/h abaixo do esperado pela potência e pela pressão (tolerância 6,15 m3/h).";
        detectores = [
            detector("relacaoTags", "Relação entre tags", "regra", 100, leituras, pedido.inicio, "Medido 13,65 m3/h abaixo do esperado, com tolerância de 6,15 m3/h."),
            detector("levelShift", "Mudança de patamar", "media", 74.2, Math.max(1, leituras - 1), pedido.inicio, "O patamar passou de 118,2 para 105,4 m3/h."),
            detector("zScore", "Z-Score", "media", 31, 0, pedido.inicio, "1,9 desvio da média; o limite é 3."),
        ];
        relacoes = [
            {
                relacaoId: 3,
                nome: "Vazão pela potência e pressão (só B-01)",
                decisiva: true,
                confirmada: true,
                esperado: m(118.65),
                medido: m(105),
                desvioMedio: m(-13.65),
                tolerancia: m(6.15),
                janelaMinutos: 10,
                persistenciaMinutos: 3,
                entradas: [
                    { tagName: `${c}.TAG33`, descricao: "Potência ativa da estação", medido: medida(25, "kW") },
                    { tagName: `${c}.TAG24`, descricao: "Pressão de recalque", medido: medida(4.5, "bar", 100) },
                ],
                condicao: [
                    { tagName: `${c}.TAG42`, equipamento: "Bomba B-01", rotulo: "Operando", leitura: 2 },
                    { tagName: `${c}.TAG43`, equipamento: "Bomba B-02", rotulo: "Parada", leitura: 0 },
                ],
                frase: "Com 25 kW e 4,5 bar, a vazão esperada é 118,65 m3/h (± 6,15); foi medido 105 m3/h.",
            },
        ];
        regras = [
            {
                regra: "faixaValida",
                nome: "Faixa válida",
                disparou: false,
                medido: m(105),
                limites: [
                    { nome: "Mínimo do instrumento", texto: "0 m3/h", leitura: 0 },
                    { nome: "Máximo do instrumento", texto: "150 m3/h", leitura: 1500 },
                ],
                frase: "105 m3/h está dentro da escala do instrumento (0 a 150 m3/h).",
            },
        ];
        outrasTags = [
            {
                tagName: `${c}.TAG22`,
                descricao: "Nível do reservatório",
                idAnomalia: id + 1,
                nota: 100,
                mesmoMinuto: true,
                inicio: textoLocal(new Date(inicio + MINUTO)),
                mensagem: "Nível caindo mais do que a entrada e a saída explicam.",
            },
        ];
    } else if (sufixo === "TAG42") {
        mensagem = "Bomba B-01 em Falha (estado 4).";
        detectores = [
            detector("estadoEquipamento", "Estado do equipamento", "regra", 100, leituras, pedido.inicio, "Bomba B-01 em Falha (4)."),
        ];
        regras = [
            {
                regra: "estadoEquipamento",
                nome: "Estado do equipamento",
                disparou: true,
                medido: m(4),
                limites: [{ nome: "Estados que avisam", texto: "Falha (4)", leitura: 4 }],
                frase: "Bomba B-01 está em Falha (4), um estado de alerta.",
            },
        ];
        outrasTags = [
            {
                tagName: `${c}.TAG25`,
                descricao: "Vazão de recalque",
                idAnomalia: id + 1,
                nota: 100,
                mesmoMinuto: false,
                inicio: textoLocal(new Date(inicio + 2 * MINUTO)),
                mensagem: "Vazão de recalque abaixo do esperado pela potência e pela pressão.",
            },
        ];
    } else {
        const texto = m(cenario.anomalo).texto;
        mensagem = `${cenario.descricao} em ${texto}, fora da faixa normal.`;
        detectores = [
            detector("zScore", "Z-Score", "media", 88.4, leituras, pedido.inicio, "4,6 desvios da média; o limite é 3."),
            detector("mad", "MAD", "media", 81, leituras, pedido.inicio, "4,1 desvios da mediana; o limite é 3,5."),
            detector("persistence", "Persistência", "media", 12, 0, pedido.inicio, "Poucas leituras seguidas fora do normal para confirmar."),
        ];
    }

    const regime = sufixo === "TAG30";
    return {
        id,
        clienteId: c,
        escopo,
        detalheDisponivel: !antiga,
        unidadesDisponiveis: !semBridge,
        tag: {
            tagName: pedido.tagName,
            descricao: cenario.descricao,
            tipo: sufixo === "TAG42" ? "digital" : null,
            unidade: u,
            unidadeCatalogo: u ? `${u} x10` : null,
            // Só a TAG25 traz; nas outras, a tela usa a reserva.
            equipamento: sufixo === "TAG25" ? "Estação de recalque" : null,
        },
        ehAnomalia: true,
        dataHoraLeitura: antiga ? null : pedido.fim,
        dataDeteccao: pedido.fim,
        episodio: {
            inicio: pedido.inicio,
            fim: pedido.fim,
            emAndamento: Date.now() - fim <= EM_ANDAMENTO_MS,
            leituras,
        },
        mensagem,
        medido: m(cenario.anomalo),
        faixaNormal: antiga ? null : faixaNormal,
        detectores: antiga ? [] : detectores,
        relacoes: antiga ? [] : relacoes,
        regras: antiga ? [] : regras,
        equipamentos,
        outrasTags,
        serie: semBridge
            ? { disponivel: false, unidade: "", inicio: null, fim: null, pontos: [], faixas: [] }
            : { ...serieDe(cenario, inicio, fim, regime), ...(antiga ? { faixas: [] } : {}) },
    };
}

export async function responderFake(metodo: Metodo, url: string, corpo: unknown): Promise<Resposta<unknown>> {
    await esperar(ATRASO_MS);

    const endereco = new URL(url, "http://modo-falso");
    const partes = endereco.pathname.split("/").filter(Boolean);

    if (metodo === "get" && partes.length === 3 && partes[0] === "anomalias" && partes[2] === "detalhe-tecnico") {
        const escopo = endereco.searchParams.get("escopo") ?? "episodio";
        if (!endereco.searchParams.get("clienteId")) {
            return { status: 400, data: { erro: "Informe o clienteId.", motivo: "cliente_obrigatorio" } };
        }
        if (escopo !== "leitura" && escopo !== "episodio") {
            return { status: 400, data: { erro: "O escopo é leitura ou episodio.", motivo: "escopo_invalido" } };
        }
        return { status: 200, data: montar(Number(partes[1]), escopo, corpo as PedidoDetalhe) };
    }

    if (metodo === "get" && partes.join("/") === "tags/contexto") {
        const sufixo = endereco.searchParams.get("tagName")?.split(".").pop()?.toUpperCase() ?? "";
        const { equipamento } = cenarioDe(sufixo);
        return equipamento
            ? { status: 200, data: { equipamento } }
            : { status: 404, data: { mensagem: "Contexto da tag não encontrado." } };
    }

    return { status: 404, data: { erro: `Modo falso: rota não simulada (${metodo.toUpperCase()} ${url}).`, motivo: "fake" } };
}
