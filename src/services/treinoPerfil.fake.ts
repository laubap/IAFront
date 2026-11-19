// Modo de dados falsos da tela Treino do perfil (VITE_TREINO_PERFIL_FAKE=1).
// Responde no lugar da IAApi, no navegador, com o mesmo status e corpo do contrato
// (PerfilTagController). Nenhuma chamada sai daqui. Só é carregado com a variável ligada.
//
// Cenários por tag (nomes montados com o cliente da tela):
//   TAG22  perfil e candidato parecidos: nenhum aviso
//   TAG24  muitos outliers (21 %) e mudança grande (razão dos desvios 0,08)
//   TAG27  mudança grande e tag com estados; tem versão anterior guardada
//   TAG28  perfil atual colapsado em zero (77 %); candidato normal
//   TAG30  configurada e sem perfil (GET 404 sem_perfil_atual)
//   TAG31  com perfil, sem configuração em GET /api/tags
//   TAG33  o Bridge não devolve pontos (bloqueio com detalheBridge)
// Regras de período iguais às da API: fim > início, fim não futuro, até 7 dias, 720 pontos
// (1 ponto por minuto); período < 24 h dá o aviso de período curto.

import type {
    AvisoTreinoPerfil,
    PerfilListado,
    PerfilTag,
    PerfilTagConsulta,
    PontoSeriePerfil,
    SimulacaoPerfil,
    TagIaConfig,
    VersaoPerfilResumo,
} from "./treinoPerfil";
import { textoLocal } from "./treinoPerfil";

interface Estatisticas {
    media: number;
    desvio: number;
    zeros: number;
    deadband: number;
    confianca: number;
    usados: number;
    removidos: number;
    dataTreinamento: string;
}

interface CenarioTag {
    sufixo: string;
    configurada: boolean;
    atual: Estatisticas | null;
    candidato: Omit<Estatisticas, "usados" | "removidos" | "dataTreinamento"> & {
        removidosPercentual: number;
    };
    versaoAnterior?: Omit<VersaoPerfilResumo, "id">;
    bridgeSemPontos?: boolean;
}

const CENARIOS: CenarioTag[] = [
    {
        sufixo: "TAG22",
        configurada: true,
        atual: { media: 52.14, desvio: 1.81, zeros: 0, deadband: 0.12, confianca: 82, usados: 214, removidos: 3, dataTreinamento: "2026-10-30T14:12:05" },
        candidato: { media: 52.09, desvio: 1.68, zeros: 0, deadband: 0.11, confianca: 90, removidosPercentual: 0.1 },
    },
    {
        sufixo: "TAG24",
        configurada: true,
        atual: { media: 3.21, desvio: 2.93, zeros: 4, deadband: 0.3, confianca: 70, usados: 161, removidos: 38, dataTreinamento: "2026-10-30T14:12:41" },
        candidato: { media: 5.23, desvio: 0.23, zeros: 0, deadband: 0.02, confianca: 88, removidosPercentual: 21 },
    },
    {
        sufixo: "TAG27",
        configurada: true,
        atual: { media: 18.42, desvio: 2.1, zeros: 22, deadband: 0.4, confianca: 74, usados: 190, removidos: 12, dataTreinamento: "2026-11-18T10:05:12" },
        candidato: { media: 14.91, desvio: 4.45, zeros: 31, deadband: 0.5, confianca: 90, removidosPercentual: 0.1 },
        versaoAnterior: {
            origem: "gravacao",
            dataVersao: "2026-11-18T10:05:12",
            periodoInicio: "2026-11-12T15:00:00",
            periodoFim: "2026-11-13T15:00:00",
            simulacaoId: "00000000-0000-0000-0000-000000000027",
            dataTreinamento: "2026-10-30T14:13:02",
            totalRegistrosUsados: 205,
            media: 17.9,
            desvioPadrao: 2.3,
            variacaoMinimaRelevante: 0.45,
            confiancaDeadband: 72,
        },
    },
    {
        sufixo: "TAG28",
        configurada: true,
        atual: { media: 0.04, desvio: 0.01, zeros: 77, deadband: 0, confianca: 40, usados: 232, removidos: 0, dataTreinamento: "2026-10-30T14:13:30" },
        candidato: { media: 11.62, desvio: 1.2, zeros: 28, deadband: 0.2, confianca: 90, removidosPercentual: 0.1 },
    },
    {
        sufixo: "TAG30",
        configurada: true,
        atual: null,
        candidato: { media: 7.35, desvio: 0.41, zeros: 0, deadband: 0.05, confianca: 90, removidosPercentual: 0 },
    },
    {
        sufixo: "TAG31",
        configurada: false,
        atual: { media: 9.8, desvio: 0.5, zeros: 18, deadband: 0.1, confianca: 76, usados: 180, removidos: 4, dataTreinamento: "2026-10-30T14:14:10" },
        candidato: { media: 8.35, desvio: 2.0, zeros: 25, deadband: 0.2, confianca: 90, removidosPercentual: 0.1 },
    },
    {
        sufixo: "TAG33",
        configurada: true,
        atual: { media: 101.3, desvio: 3.2, zeros: 0, deadband: 0.5, confianca: 80, usados: 199, removidos: 2, dataTreinamento: "2026-10-30T14:14:44" },
        candidato: { media: 101.3, desvio: 3.2, zeros: 0, deadband: 0.5, confianca: 80, removidosPercentual: 0 },
        bridgeSemPontos: true,
    },
];

const LIMITES = {
    duracaoMaximaDias: 7,
    pontosMinimos: 720,
    duracaoMinimaHoras: 24,
    zerosMaximo: 50,
    zerosInformativo: 10,
    outliersMaximo: 10,
    mudancaMediaDesvios: 2,
    razaoMinima: 0.5,
    razaoMaxima: 2,
};

const ATRASO_MS = 900;

function esperar(ms: number) {
    return new Promise((resolve) => setTimeout(resolve, ms));
}

function f1(valor: number) {
    return valor.toLocaleString("pt-BR", { maximumFractionDigits: 1 });
}

function f2(valor: number) {
    return valor.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function cenarioDe(clienteId: string, tagName: string) {
    return CENARIOS.find((c) => `${clienteId}.${c.sufixo}`.toUpperCase() === tagName.toUpperCase());
}

function perfilDe(
    clienteId: string,
    tagName: string,
    id: number,
    e: Estatisticas
): PerfilTag {
    const minimo = e.zeros > 0 ? 0 : e.media - 3 * e.desvio;
    const maximo = e.media + 3 * e.desvio;

    return {
        id,
        clienteId,
        tagName,
        media: e.media,
        desvioPadrao: e.desvio,
        minimo,
        maximo,
        amplitude: maximo - minimo,
        percentualZeros: e.zeros,
        variacaoMedia: e.desvio / 4,
        quantidadePicos: 3,
        totalRegistrosHistorico: e.usados + e.removidos,
        totalRegistrosUsados: e.usados,
        totalOutliersRemovidos: e.removidos,
        variacaoMinimaRelevante: e.deadband,
        deadbandSugerido: e.deadband,
        confiancaDeadband: e.confianca,
        variacaoMinimaCalculadaAutomaticamente: true,
        justificativaDeadbandSugerido: "Dados falsos (modo de teste da tela).",
        dataTreinamento: e.dataTreinamento,
    };
}

function listarConfigs(clienteId: string): TagIaConfig[] {
    return CENARIOS.filter((c) => c.configurada).map((c, indice) => ({
        id: indice + 1,
        clienteId,
        tagName: `${clienteId}.${c.sufixo}`,
        iaAtiva: true,
        dataConfiguracao: "2026-10-30T14:00:00",
    }));
}

function listarPerfis(clienteId: string): PerfilListado[] {
    return CENARIOS.flatMap((c, indice) => {
        if (!c.atual) return [];

        // Como na API: a lista não traz os campos de deadband.
        const p = perfilDe(clienteId, `${clienteId}.${c.sufixo}`, indice + 1, c.atual);

        const listado: PerfilListado = {
            id: p.id,
            clienteId: p.clienteId,
            tagName: p.tagName,
            media: p.media,
            desvioPadrao: p.desvioPadrao,
            minimo: p.minimo,
            maximo: p.maximo,
            amplitude: p.amplitude,
            percentualZeros: p.percentualZeros,
            variacaoMedia: p.variacaoMedia,
            quantidadePicos: p.quantidadePicos,
            totalRegistrosHistorico: p.totalRegistrosHistorico,
            totalRegistrosUsados: p.totalRegistrosUsados,
            totalOutliersRemovidos: p.totalOutliersRemovidos,
            dataTreinamento: p.dataTreinamento,
        };

        return [listado];
    });
}

function consultar(clienteId: string, tagName: string) {
    const cenario = cenarioDe(clienteId, tagName);

    if (!cenario?.atual) {
        return {
            status: 404,
            data: {
                erro: "Perfil da tag não encontrado. Treine a tag primeiro.",
                motivo: "sem_perfil_atual",
            },
        };
    }

    const consulta: PerfilTagConsulta = {
        clienteId,
        tagName,
        perfil: perfilDe(clienteId, tagName, CENARIOS.indexOf(cenario) + 1, cenario.atual),
        carimbo: `fake-carimbo-${cenario.sufixo}`,
        versaoAnterior: cenario.versaoAnterior ? { id: 3, ...cenario.versaoAnterior } : null,
    };

    return { status: 200, data: consulta };
}

function montarSerie(inicio: Date, minutos: number, e: { media: number; desvio: number; zeros: number }) {
    const serie: PontoSeriePerfil[] = [];

    for (let i = 0; i < minutos; i++) {
        const dataHora = new Date(inicio.getTime() + i * 60_000);
        const parado = (i % 100) < e.zeros;
        const ruido = Math.sin(i * 12.9898) * 0.35;
        const valor = parado ? 0 : e.media + e.desvio * (Math.sin(i / 90) * 1.1 + ruido);

        serie.push({ dataHora: textoLocal(dataHora), valor: Number(valor.toFixed(3)) });
    }

    return serie;
}

function calcularAvisos(
    horas: number,
    recebidos: number,
    usados: number,
    candidato: CenarioTag["candidato"],
    atual: Estatisticas | null
) {
    const avisos: AvisoTreinoPerfil[] = [];
    const informacoes: AvisoTreinoPerfil[] = [];

    if (horas < LIMITES.duracaoMinimaHoras) {
        avisos.push({
            codigo: "periodo_curto",
            mensagem:
                `O período tem ${f1(horas)} h, menos que ${LIMITES.duracaoMinimaHoras} h. ` +
                "Só um período de 24 h cobre o dia inteiro, inclusive a noite.",
            valor: horas,
            limite: LIMITES.duracaoMinimaHoras,
        });
    }

    if (candidato.zeros > LIMITES.zerosMaximo) {
        avisos.push({
            codigo: "maioria_zeros",
            mensagem:
                `${f1(candidato.zeros)} % dos pontos recebidos são zero (acima de ${LIMITES.zerosMaximo} %). ` +
                "O perfil pode descrever a tag parada, e não em operação.",
            valor: candidato.zeros,
            limite: LIMITES.zerosMaximo,
        });
    } else if (candidato.zeros >= LIMITES.zerosInformativo) {
        informacoes.push({
            codigo: "tag_com_estados",
            mensagem:
                `${f1(candidato.zeros)} % dos pontos recebidos são zero: a tag parece ter ` +
                "estados (ligada/parada). O perfil global mistura os estados; veja o regime operacional.",
            valor: candidato.zeros,
            limite: LIMITES.zerosInformativo,
        });
    }

    if (candidato.removidosPercentual >= LIMITES.outliersMaximo) {
        avisos.push({
            codigo: "pontos_removidos",
            mensagem:
                `Usou ${usados} de ${recebidos} pontos (${f1(candidato.removidosPercentual)} % removidos ` +
                "pela limpeza IQR); pode estar removendo um estado normal, por exemplo a noite.",
            valor: candidato.removidosPercentual,
            limite: LIMITES.outliersMaximo,
        });
    }

    if (atual && atual.desvio > 0) {
        const delta = Math.abs(candidato.media - atual.media) / atual.desvio;
        const razao = candidato.desvio / atual.desvio;
        const mediaMudou = delta > LIMITES.mudancaMediaDesvios;
        const razaoFora = razao < LIMITES.razaoMinima || razao > LIMITES.razaoMaxima;

        if (mediaMudou || razaoFora) {
            avisos.push({
                codigo: "mudanca_grande",
                mensagem:
                    `Mudança grande em relação ao perfil atual: a média mudou ${f2(delta)} desvio(s) do atual ` +
                    `(avisa acima de ${LIMITES.mudancaMediaDesvios}) e a razão entre o desvio novo e o atual é ` +
                    `${f2(razao)} (avisa fora de [0,5; 2]). É o esperado se o perfil atual estava ruim; confira a prévia.`,
                valor: mediaMudou ? delta : razao,
                limite: mediaMudou
                    ? LIMITES.mudancaMediaDesvios
                    : razao < LIMITES.razaoMinima
                        ? LIMITES.razaoMinima
                        : LIMITES.razaoMaxima,
            });
        }
    }

    return { avisos, informacoes };
}

function simular(corpo: { clienteId: string; tagName: string; inicio: string; fim: string }) {
    const { clienteId, tagName } = corpo;
    const inicio = new Date(corpo.inicio);
    const fim = new Date(corpo.fim);
    const agora = new Date();

    const resultado: SimulacaoPerfil = {
        mensagem: "Simulação: nada foi gravado.",
        gravado: false,
        clienteId,
        tagName,
        inicio: textoLocal(inicio),
        fim: textoLocal(fim),
        pontosRecebidos: null,
        pontosUsados: null,
        pontosRemovidos: null,
        perfilAtual: null,
        candidato: null,
        bloqueios: [],
        avisos: [],
        informacoes: [],
        serie: [],
        detalheBridge: null,
        simulacaoId: null,
        validaAte: null,
        carimboPerfilAtual: null,
    };

    const bloquear = (motivo: string) => {
        resultado.bloqueios.push(motivo);
        return { status: 400, data: resultado };
    };

    if (fim <= inicio) return bloquear("O fim do período deve ser maior que o início.");
    if (fim > agora) return bloquear("O fim do período não pode estar no futuro.");

    const minutos = Math.floor((fim.getTime() - inicio.getTime()) / 60_000);

    if (minutos > LIMITES.duracaoMaximaDias * 24 * 60) {
        return bloquear(`O período não pode passar de ${LIMITES.duracaoMaximaDias} dias.`);
    }

    const cenario = cenarioDe(clienteId, tagName);

    if (!cenario || cenario.bridgeSemPontos) {
        resultado.detalheBridge =
            "Bridge retornou erro ao buscar histórico: nenhum ponto encontrado no período (dados falsos).";
        return bloquear("O Bridge não devolveu leituras válidas da tag no período.");
    }

    resultado.pontosRecebidos = minutos;

    if (minutos < LIMITES.pontosMinimos) {
        return bloquear(`O período tem ${minutos} pontos; o mínimo é ${LIMITES.pontosMinimos}.`);
    }

    const removidos = Math.round((minutos * cenario.candidato.removidosPercentual) / 100);
    const usados = minutos - removidos;
    const indice = CENARIOS.indexOf(cenario) + 1;

    resultado.pontosUsados = usados;
    resultado.pontosRemovidos = removidos;
    resultado.candidato = perfilDe(clienteId, tagName, 0, {
        ...cenario.candidato,
        usados,
        removidos,
        dataTreinamento: textoLocal(agora),
    });
    resultado.perfilAtual = cenario.atual ? perfilDe(clienteId, tagName, indice, cenario.atual) : null;
    resultado.serie = montarSerie(inicio, minutos, cenario.candidato);

    const { avisos, informacoes } = calcularAvisos(
        minutos / 60,
        minutos,
        usados,
        cenario.candidato,
        cenario.atual
    );

    resultado.avisos = avisos;
    resultado.informacoes = informacoes;
    resultado.simulacaoId = crypto.randomUUID();
    resultado.validaAte = textoLocal(new Date(agora.getTime() + 15 * 60_000));
    resultado.carimboPerfilAtual = cenario.atual ? `fake-carimbo-${cenario.sufixo}` : "";

    return { status: 200, data: resultado };
}

// clienteDaTela: GET /api/tags e /api/tags/perfis não recebem o cliente (a API devolve todos);
// o modo falso monta os dados para o cliente da tela (useCliente()).
export async function responderFake(
    metodo: "get" | "post",
    url: string,
    corpo: unknown,
    clienteDaTela: string
): Promise<{ status: number; data: unknown }> {
    await esperar(metodo === "post" ? ATRASO_MS : ATRASO_MS / 3);

    const partes = url.split("/").filter(Boolean).map(decodeURIComponent);

    if (metodo === "get" && url === "/tags") {
        return { status: 200, data: listarConfigs(clienteDaTela) };
    }

    if (metodo === "get" && url === "/tags/perfis") {
        return { status: 200, data: listarPerfis(clienteDaTela) };
    }

    if (metodo === "get" && partes.length === 4 && partes[0] === "tags" && partes[1] === "perfis") {
        return consultar(partes[2], partes[3]);
    }

    if (metodo === "post" && url === "/tags/treinar-perfil") {
        const pedido = corpo as { clienteId: string; tagName: string; inicio?: string; fim?: string };

        if (pedido.inicio && pedido.fim) {
            return simular({ ...pedido, inicio: pedido.inicio, fim: pedido.fim });
        }

        return { status: 400, data: { erro: "Modo falso: nesta etapa só a simulação (com inicio e fim)." } };
    }

    return { status: 404, data: { erro: `Modo falso: rota não simulada (${metodo.toUpperCase()} ${url}).` } };
}
