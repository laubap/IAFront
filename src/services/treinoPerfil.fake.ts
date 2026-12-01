// Modo de dados falsos da tela Treino do perfil (VITE_TREINO_PERFIL_FAKE=1).
// Responde no lugar da IAApi, no navegador, com o mesmo status e corpo do contrato
// (PerfilTagController). Nenhuma chamada sai daqui. Só é carregado com a variável ligada.
//
// O estado (perfil atual, versões e prévias) fica na memória da aba: gravar troca o perfil
// atual pelo candidato e guarda o anterior; voltar desfaz. Recarregar a página zera tudo.
//
// Cenários por tag (nomes montados com o cliente da tela):
//   TAG22  perfil e candidato parecidos: nenhum aviso
//   TAG24  muitos outliers (21 %) e mudança grande (razão dos desvios 0,08)
//   TAG25  na 1ª gravação, a prévia "se perde" (como num reinício da API): 409 simulação vencida
//   TAG26  na 1ª prévia, "outra pessoa" muda o perfil logo depois: 409 perfil mudou
//   TAG27  mudança grande e tag com estados; tem versão anterior guardada
//   TAG28  perfil atual colapsado em zero (77 %); candidato normal
//   TAG30  configurada e sem perfil (GET 404 sem_perfil_atual); gravar cria o 1º, sem versão
//   TAG31  com perfil, sem configuração em GET /api/tags
//   TAG33  o Bridge não devolve pontos (bloqueio com detalheBridge)
// Demais tags do catálogo falso do Bridge (tagsBridge.fake.ts): sem perfil; a prévia usa a média e o
// desvio típicos do catálogo.
//
// Também responde pelo cadastro de tag (VITE_CADASTRO_TAG_FAKE=1, services/cadastroTag.ts):
// GET /api/tags/bridge/{clienteId} devolve o catálogo falso e POST /api/tags/configurar põe a tag em
// GET /api/tags, na memória desta aba. Assim a tag recém-cadastrada aparece no treino. iaAtiva false desativa, e
// DELETE /api/tags/{cliente}/{tag} apaga a tag sem perfil e sem regra; senão 409 tag_em_uso com o que ela tem.
// Regras de período iguais às da API: fim > início, fim não futuro, até 7 dias, 720 pontos
// (1 ponto por minuto); período < 24 h dá o aviso de período curto. Prévia vale 15 min.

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
import { CATALOGO_BRIDGE, listarTagsBridgeFake, tagBridgeFake } from "./tagsBridge.fake";
import type { TagBridgeFake } from "./tagsBridge.fake";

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

interface VersaoInicial {
    estatisticas: Estatisticas;
    origem: string;
    dataVersao: string;
    periodoInicio: string | null;
    periodoFim: string | null;
    simulacaoId: string | null;
}

interface CenarioTag {
    sufixo: string;
    configurada: boolean;
    atual: Estatisticas | null;
    candidato: Omit<Estatisticas, "usados" | "removidos" | "dataTreinamento"> & {
        removidosPercentual: number;
    };
    versaoAnterior?: VersaoInicial;
    bridgeSemPontos?: boolean;
    esquecePrimeiraPrevia?: boolean;
    mudaDepoisDaPrimeiraPrevia?: boolean;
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
        sufixo: "TAG25",
        configurada: true,
        atual: { media: 31.5, desvio: 1.1, zeros: 0, deadband: 0.1, confianca: 80, usados: 190, removidos: 2, dataTreinamento: "2026-10-30T14:12:55" },
        candidato: { media: 31.9, desvio: 0.9, zeros: 0, deadband: 0.08, confianca: 90, removidosPercentual: 0.1 },
        esquecePrimeiraPrevia: true,
    },
    {
        sufixo: "TAG26",
        configurada: true,
        atual: { media: 12.4, desvio: 3.3, zeros: 20, deadband: 0.3, confianca: 75, usados: 200, removidos: 5, dataTreinamento: "2026-10-30T14:13:10" },
        candidato: { media: 12.1, desvio: 3.0, zeros: 22, deadband: 0.3, confianca: 90, removidosPercentual: 0.1 },
        mudaDepoisDaPrimeiraPrevia: true,
    },
    {
        sufixo: "TAG27",
        configurada: true,
        atual: { media: 18.42, desvio: 2.1, zeros: 22, deadband: 0.4, confianca: 74, usados: 190, removidos: 12, dataTreinamento: "2026-11-18T10:05:12" },
        candidato: { media: 14.91, desvio: 4.45, zeros: 31, deadband: 0.5, confianca: 90, removidosPercentual: 0.1 },
        versaoAnterior: {
            estatisticas: { media: 17.9, desvio: 2.3, zeros: 20, deadband: 0.45, confianca: 72, usados: 205, removidos: 9, dataTreinamento: "2026-10-30T14:13:02" },
            origem: "gravacao",
            dataVersao: "2026-11-18T10:05:12",
            periodoInicio: "2026-11-12T15:00:00",
            periodoFim: "2026-11-13T15:00:00",
            simulacaoId: "00000000-0000-0000-0000-000000000027",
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
    validadeMinutos: 15,
};

const ATRASO_MS = 900;

// ---------- estado em memória (o "banco" do modo falso) ----------

interface VersaoFake {
    id: number;
    origem: string;
    dataVersao: string;
    periodoInicio: string | null;
    periodoFim: string | null;
    simulacaoId: string | null;
    perfil: PerfilTag;
}

interface EstadoTag {
    cenario: CenarioTag;
    tagName: string;
    atual: PerfilTag | null;
    versoes: VersaoFake[];
    primeiraPreviaFeita: boolean;
}

interface PreviaGuardada {
    clienteId: string;
    tagName: string;
    inicio: string;
    fim: string;
    carimbo: string;
    candidato: PerfilTag;
    validaAteMs: number;
}

const estados = new Map<string, EstadoTag>();
const previas = new Map<string, PreviaGuardada>();
let ultimoIdVersao = 100;

// Tags cadastradas nesta aba (POST /api/tags/configurar), por "CLIENTE|TAG" em maiúsculas.
const configuradasNaAba = new Map<string, string>();
// Apagadas e desativadas nesta aba, pela mesma chave.
const apagadasNaAba = new Set<string>();
const inativasNaAba = new Set<string>();

function chaveTag(clienteId: string, tagName: string) {
    return `${clienteId}|${tagName.toUpperCase()}`;
}

// Tag do catálogo do Bridge sem cenário próprio: sem perfil, prévia com a média e o desvio típicos.
function cenarioDoCatalogo(tag: TagBridgeFake): CenarioTag {
    return {
        sufixo: tag.sufixo,
        configurada: false,
        atual: null,
        candidato: {
            media: tag.media,
            desvio: tag.desvio,
            zeros: 0,
            deadband: Number((tag.desvio / 10).toPrecision(2)),
            confianca: 88,
            removidosPercentual: 0.5,
        },
    };
}

// Cenário da tag e um número fixo para o id do perfil; null = tag desconhecida.
function cenarioDe(clienteId: string, tagName: string): { cenario: CenarioTag; numero: number } | null {
    const indice = CENARIOS.findIndex(
        (c) => `${clienteId}.${c.sufixo}`.toUpperCase() === tagName.toUpperCase()
    );
    if (indice >= 0) return { cenario: CENARIOS[indice], numero: indice + 1 };

    const doCatalogo = tagBridgeFake(clienteId, tagName);
    if (!doCatalogo) return null;

    return {
        cenario: cenarioDoCatalogo(doCatalogo),
        numero: CENARIOS.length + CATALOGO_BRIDGE.indexOf(doCatalogo) + 1,
    };
}

function esperar(ms: number) {
    return new Promise((resolve) => setTimeout(resolve, ms));
}

function f1(valor: number) {
    return valor.toLocaleString("pt-BR", { maximumFractionDigits: 1 });
}

function f2(valor: number) {
    return valor.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function perfilDe(clienteId: string, tagName: string, id: number, e: Estatisticas): PerfilTag {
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

function estadoDe(clienteId: string, tagName: string): EstadoTag | null {
    const encontrado = cenarioDe(clienteId, tagName);
    if (!encontrado) return null;

    const chave = chaveTag(clienteId, tagName);
    const existente = estados.get(chave);
    if (existente) return existente;

    const { cenario, numero } = encontrado;
    const nome = `${clienteId}.${cenario.sufixo}`;
    const inicial = cenario.versaoAnterior;

    const estado: EstadoTag = {
        cenario,
        tagName: nome,
        atual: cenario.atual ? perfilDe(clienteId, nome, numero, cenario.atual) : null,
        versoes: inicial
            ? [
                  {
                      id: 3,
                      origem: inicial.origem,
                      dataVersao: inicial.dataVersao,
                      periodoInicio: inicial.periodoInicio,
                      periodoFim: inicial.periodoFim,
                      simulacaoId: inicial.simulacaoId,
                      perfil: perfilDe(clienteId, nome, numero, inicial.estatisticas),
                  },
              ]
            : [],
        primeiraPreviaFeita: false,
    };

    estados.set(chave, estado);
    return estado;
}

// Como o carimbo da API: muda quando qualquer coluna do perfil muda.
function carimbo(perfil: PerfilTag | null): string {
    if (!perfil) return "";

    const texto = JSON.stringify(perfil);
    let hash = 5381;
    for (let i = 0; i < texto.length; i++) hash = ((hash * 33) ^ texto.charCodeAt(i)) >>> 0;

    return `fake-${hash.toString(16)}`;
}

function resumoDe(versao: VersaoFake): VersaoPerfilResumo {
    return {
        id: versao.id,
        origem: versao.origem,
        dataVersao: versao.dataVersao,
        periodoInicio: versao.periodoInicio,
        periodoFim: versao.periodoFim,
        simulacaoId: versao.simulacaoId,
        dataTreinamento: versao.perfil.dataTreinamento,
        totalRegistrosUsados: versao.perfil.totalRegistrosUsados,
        media: versao.perfil.media,
        desvioPadrao: versao.perfil.desvioPadrao,
        variacaoMinimaRelevante: versao.perfil.variacaoMinimaRelevante,
        confiancaDeadband: versao.perfil.confiancaDeadband,
    };
}

// "Versão anterior" = maior Id da (cliente, tag), como na API.
function versaoAnteriorDe(estado: EstadoTag): VersaoFake | null {
    return estado.versoes.length > 0 ? estado.versoes[estado.versoes.length - 1] : null;
}

function consultaDe(clienteId: string, estado: EstadoTag & { atual: PerfilTag }): PerfilTagConsulta {
    const anterior = versaoAnteriorDe(estado);

    return {
        clienteId,
        tagName: estado.tagName,
        perfil: estado.atual,
        carimbo: carimbo(estado.atual),
        versaoAnterior: anterior ? resumoDe(anterior) : null,
    };
}

function guardarVersao(estado: EstadoTag, perfil: PerfilTag, origem: string, previa?: PreviaGuardada, id?: string) {
    ultimoIdVersao += 1;

    estado.versoes.push({
        id: ultimoIdVersao,
        origem,
        dataVersao: textoLocal(new Date()),
        periodoInicio: previa?.inicio ?? null,
        periodoFim: previa?.fim ?? null,
        simulacaoId: id ?? null,
        perfil,
    });
}

// ---------- rotas ----------

// Tags cadastradas nesta aba, deste cliente (nomes como foram cadastrados).
function cadastradasNaAba(clienteId: string): string[] {
    const prefixo = `${clienteId}|`;
    return [...configuradasNaAba].filter(([chave]) => chave.startsWith(prefixo)).map(([, nome]) => nome);
}

function listarConfigs(clienteId: string): TagIaConfig[] {
    const iniciais = CENARIOS.filter((c) => c.configurada).map((c) => ({
        tagName: `${clienteId}.${c.sufixo}`,
        dataConfiguracao: "2026-10-30T14:00:00",
    }));
    const jaListadas = new Set(iniciais.map((c) => c.tagName.toUpperCase()));
    const daAba = cadastradasNaAba(clienteId)
        .filter((nome) => !jaListadas.has(nome.toUpperCase()))
        .map((nome) => ({ tagName: nome, dataConfiguracao: textoLocal(new Date()) }));

    return [...iniciais, ...daAba]
        .map((c, indice) => ({
            id: indice + 1,
            clienteId,
            tagName: c.tagName,
            iaAtiva: !inativasNaAba.has(chaveTag(clienteId, c.tagName)),
            dataConfiguracao: c.dataConfiguracao,
        }))
        .filter((c) => !apagadasNaAba.has(chaveTag(clienteId, c.tagName)));
}

// POST /api/tags/configurar: cria ou atualiza (como TagConfigController), só na memória da aba.
function configurar(corpo: { clienteId?: string; tagName?: string; iaAtiva?: boolean } | undefined) {
    const clienteId = corpo?.clienteId?.trim();
    const tagName = corpo?.tagName?.trim();
    if (!clienteId || !tagName) {
        return { status: 400, data: { erro: "Informe o cliente e a tag." } };
    }

    const jaConfigurada = listarConfigs(clienteId).some((c) => c.tagName.toUpperCase() === tagName.toUpperCase());
    const chave = chaveTag(clienteId, tagName);
    configuradasNaAba.set(chave, tagName);
    apagadasNaAba.delete(chave);
    if (corpo?.iaAtiva === false) inativasNaAba.add(chave);
    else inativasNaAba.delete(chave);

    return {
        status: 200,
        data: { mensagem: jaConfigurada ? "Configuração atualizada com sucesso." : "Configuração criada com sucesso." },
    };
}

// O que a tag tem, com as frases da IAApi (UsoDaTag): perfil e versões do treino falso, regras do falso das regras.
async function usoDaTag(clienteId: string, tagName: string) {
    const itens: { tipo: string; quantidade: number; frase: string }[] = [];
    const incluir = (tipo: string, quantidade: number, frase: string) => {
        if (quantidade > 0) itens.push({ tipo, quantidade, frase });
    };

    const estado = estadoDe(clienteId, tagName);
    const versoes = estado?.versoes.length ?? 0;
    incluir("perfil", estado?.atual ? 1 : 0, "Perfil treinado");
    incluir(
        "perfilVersao",
        versoes,
        versoes === 1 ? "1 versão anterior do perfil" : `${versoes} versões anteriores do perfil`
    );

    const { regrasDo } = await import("./regrasTags.fake");
    const regras = regrasDo(clienteId).find((item) => item.tagName.toUpperCase() === tagName.toUpperCase());
    if (!regras) return itens;

    incluir("contadorVida", regras.contadorVida ? 1 : 0, "Regra de contador de vida");
    incluir("estadoEquipamento", regras.estadoEquipamento ? 1 : 0, "Regra de estado do equipamento");
    incluir("faixaValida", regras.faixaValida ? 1 : 0, "Regra de faixa válida");
    incluir("valorCongelado", regras.valorCongelado ? 1 : 0, "Regra de valor congelado");
    incluir("somenteEvidenciaIndependente", regras.somenteRegras ? 1 : 0, "Avaliada só pelas regras");
    incluir(
        "balancoMassa",
        regras.balancoMassa ? 1 : 0,
        regras.balancoMassa?.papel === "vazao"
            ? `Usada no balanço de massa de ${regras.balancoMassa.tagNivel}`
            : "Regra de balanço de massa"
    );
    const previstas = regras.relacoes.filter((relacao) => relacao.papel === "prevista").length;
    incluir("relacao", previstas, previstas === 1 ? "1 relação entre tags" : `${previstas} relações entre tags`);
    const entradas = regras.relacoes.length - previstas;
    incluir("relacao", entradas > 0 ? 1 : 0, `Usada na relação de ${clienteId}.TAG25`);
    return itens;
}

// DELETE /api/tags/{clienteId}/{tagName} (TagConfigController): só apaga a tag sem nada ligado a ela.
async function apagar(clienteId: string, tagName: string) {
    if (!listarConfigs(clienteId).some((c) => c.tagName === tagName)) {
        return { status: 404, data: { erro: "Esta tag não está cadastrada.", motivo: "tag_nao_cadastrada" } };
    }

    const itens = await usoDaTag(clienteId, tagName);
    if (itens.length > 0) {
        return {
            status: 409,
            data: {
                erro: "A tag não pode ser apagada: já tem configuração ou histórico. Para tirá-la da IA, desative.",
                motivo: "tag_em_uso",
                itens,
            },
        };
    }

    const chave = chaveTag(clienteId, tagName);
    apagadasNaAba.add(chave);
    configuradasNaAba.delete(chave);
    inativasNaAba.delete(chave);
    return { status: 200, data: { mensagem: "Configuração removida." } };
}

function listarPerfis(clienteId: string): PerfilListado[] {
    const nomes = [
        ...CENARIOS.map((c) => `${clienteId}.${c.sufixo}`),
        ...cadastradasNaAba(clienteId).filter((nome) => !CENARIOS.some((c) => `${clienteId}.${c.sufixo}`.toUpperCase() === nome.toUpperCase())),
    ];

    return nomes.flatMap((nome) => {
        const p = estadoDe(clienteId, nome)?.atual;
        if (!p) return [];

        // Como na API: a lista não traz os campos de deadband.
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
    const estado = estadoDe(clienteId, tagName);

    if (!estado?.atual) {
        return {
            status: 404,
            data: { erro: "Perfil da tag não encontrado. Treine a tag primeiro.", motivo: "sem_perfil_atual" },
        };
    }

    return { status: 200, data: consultaDe(clienteId, { ...estado, atual: estado.atual }) };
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
    atual: PerfilTag | null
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

    if (atual && atual.desvioPadrao > 0) {
        const delta = Math.abs(candidato.media - atual.media) / atual.desvioPadrao;
        const razao = candidato.desvio / atual.desvioPadrao;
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

    const estado = estadoDe(clienteId, tagName);

    if (!estado || estado.cenario.bridgeSemPontos) {
        resultado.detalheBridge =
            "Bridge retornou erro ao buscar histórico: nenhum ponto encontrado no período (dados falsos).";
        return bloquear("O Bridge não devolveu leituras válidas da tag no período.");
    }

    resultado.pontosRecebidos = minutos;

    if (minutos < LIMITES.pontosMinimos) {
        return bloquear(`O período tem ${minutos} pontos; o mínimo é ${LIMITES.pontosMinimos}.`);
    }

    const { cenario } = estado;
    const removidos = Math.round((minutos * cenario.candidato.removidosPercentual) / 100);
    const usados = minutos - removidos;
    const candidato = perfilDe(clienteId, estado.tagName, 0, {
        ...cenario.candidato,
        usados,
        removidos,
        dataTreinamento: textoLocal(agora),
    });

    resultado.pontosUsados = usados;
    resultado.pontosRemovidos = removidos;
    resultado.candidato = candidato;
    resultado.perfilAtual = estado.atual;
    resultado.serie = montarSerie(inicio, minutos, cenario.candidato);

    const { avisos, informacoes } = calcularAvisos(minutos / 60, minutos, usados, cenario.candidato, estado.atual);
    resultado.avisos = avisos;
    resultado.informacoes = informacoes;

    const id = crypto.randomUUID();
    const validaAteMs = agora.getTime() + LIMITES.validadeMinutos * 60_000;

    resultado.simulacaoId = id;
    resultado.validaAte = textoLocal(new Date(validaAteMs));
    resultado.carimboPerfilAtual = carimbo(estado.atual);

    const primeira = !estado.primeiraPreviaFeita;
    estado.primeiraPreviaFeita = true;

    // TAG25: a 1ª prévia não fica guardada (como se a API tivesse reiniciado).
    if (!(cenario.esquecePrimeiraPrevia && primeira)) {
        previas.set(id, {
            clienteId,
            tagName: estado.tagName,
            inicio: resultado.inicio,
            fim: resultado.fim,
            carimbo: resultado.carimboPerfilAtual,
            candidato,
            validaAteMs,
        });
    }

    // TAG26: logo depois da 1ª prévia, "outra pessoa" muda o perfil atual.
    if (cenario.mudaDepoisDaPrimeiraPrevia && primeira && estado.atual) {
        guardarVersao(estado, estado.atual, "gravacao");
        estado.atual = {
            ...estado.atual,
            media: estado.atual.media + 0.6,
            dataTreinamento: textoLocal(new Date()),
        };
    }

    return { status: 200, data: resultado };
}

function gravar(corpo: { clienteId: string; tagName: string; simulacaoId?: string; gravar?: boolean }) {
    if (corpo.gravar !== true) {
        return { status: 400, data: { erro: "Para gravar a simulação, envie gravar: true." } };
    }

    const id = corpo.simulacaoId ?? "";
    const previa = previas.get(id);

    if (!previa || Date.now() > previa.validaAteMs) {
        previas.delete(id);
        return {
            status: 409,
            data: {
                erro: "Simulação desconhecida, vencida ou já usada. Simule de novo antes de gravar.",
                motivo: "simulacao_desconhecida_ou_vencida",
            },
        };
    }

    if (previa.clienteId !== corpo.clienteId || previa.tagName.toUpperCase() !== corpo.tagName.toUpperCase()) {
        return { status: 400, data: { erro: "O simulacaoId é de outra tag ou de outro cliente." } };
    }

    // Uso único: daqui em diante, qualquer recusa exige nova prévia.
    previas.delete(id);

    const estado = estadoDe(corpo.clienteId, corpo.tagName);
    if (!estado) return { status: 500, data: { erro: "Modo falso: tag desconhecida." } };

    if (carimbo(estado.atual) !== previa.carimbo) {
        return {
            status: 409,
            data: {
                erro: "O perfil atual da tag mudou desde a simulação. Simule de novo para ver a prévia atualizada.",
                motivo: "perfil_atual_mudou",
            },
        };
    }

    // Primeiro perfil da tag: não há versão para guardar (como na API).
    if (estado.atual) guardarVersao(estado, estado.atual, "gravacao", previa, id);

    estado.atual = {
        ...previa.candidato,
        id: estado.atual?.id ?? cenarioDe(corpo.clienteId, estado.tagName)?.numero ?? 0,
        dataTreinamento: textoLocal(new Date()),
    };

    return {
        status: 200,
        data: {
            mensagem: "Perfil gravado a partir da simulação.",
            gravado: true,
            simulacaoId: id,
            clienteId: corpo.clienteId,
            tagName: estado.tagName,
            inicio: previa.inicio,
            fim: previa.fim,
            perfil: estado.atual,
            carimboPerfilAtual: carimbo(estado.atual),
        },
    };
}

function restaurar(clienteId: string, tagName: string, corpo: { carimboAtual?: string } | undefined) {
    if (!corpo?.carimboAtual) {
        return { status: 400, data: { erro: "carimboAtual é obrigatório." } };
    }

    const estado = estadoDe(clienteId, tagName);

    if (!estado?.atual) {
        return {
            status: 404,
            data: { erro: "A tag não tem perfil gravado; não há o que voltar.", motivo: "sem_perfil_atual" },
        };
    }

    if (carimbo(estado.atual) !== corpo.carimboAtual) {
        return {
            status: 409,
            data: {
                erro: "O perfil atual da tag mudou desde a última leitura. Atualize a tela antes de voltar.",
                motivo: "perfil_atual_mudou",
            },
        };
    }

    const anterior = versaoAnteriorDe(estado);

    if (!anterior) {
        return {
            status: 404,
            data: { erro: "A tag não tem versão anterior guardada.", motivo: "sem_versao_anterior" },
        };
    }

    // Guarda a que estava em uso: voltar de novo desfaz este voltar.
    guardarVersao(estado, estado.atual, "restauracao");
    estado.atual = { ...anterior.perfil, id: estado.atual.id };

    return {
        status: 200,
        data: {
            mensagem: "Perfil voltou à versão anterior.",
            restaurado: true,
            ...consultaDe(clienteId, { ...estado, atual: estado.atual }),
        },
    };
}

// clienteDaTela: GET /api/tags e /api/tags/perfis não recebem o cliente (a API devolve todos);
// o modo falso monta os dados para o cliente da tela (useCliente()).
export async function responderFake(
    metodo: "get" | "post" | "delete",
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

    if (metodo === "get" && partes.length === 3 && partes[0] === "tags" && partes[1] === "bridge") {
        return { status: 200, data: listarTagsBridgeFake(partes[2]) };
    }

    if (metodo === "post" && url === "/tags/configurar") {
        return configurar(corpo as { clienteId?: string; tagName?: string; iaAtiva?: boolean } | undefined);
    }

    if (metodo === "delete" && partes.length === 3 && partes[0] === "tags") {
        return apagar(partes[1], partes[2]);
    }

    if (metodo === "get" && partes.length === 4 && partes[0] === "tags" && partes[1] === "perfis") {
        return consultar(partes[2], partes[3]);
    }

    if (
        metodo === "post" &&
        partes.length === 5 &&
        partes[0] === "tags" &&
        partes[1] === "perfis" &&
        partes[4] === "restaurar-anterior"
    ) {
        return restaurar(partes[2], partes[3], corpo as { carimboAtual?: string } | undefined);
    }

    if (metodo === "post" && url === "/tags/treinar-perfil") {
        const pedido = corpo as {
            clienteId: string;
            tagName: string;
            inicio?: string;
            fim?: string;
            simulacaoId?: string;
            gravar?: boolean;
        };

        if (pedido.simulacaoId !== undefined) return gravar(pedido);

        if (pedido.inicio && pedido.fim) {
            return simular({ ...pedido, inicio: pedido.inicio, fim: pedido.fim });
        }

        return { status: 400, data: { erro: "Modo falso: o treino de 24 h sem período não é simulado." } };
    }

    return { status: 404, data: { erro: `Modo falso: rota não simulada (${metodo.toUpperCase()} ${url}).` } };
}
