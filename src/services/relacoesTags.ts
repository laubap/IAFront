import type { AvisoTreinoPerfil, CarregarFake, Resposta } from "./treinoPerfil";
import { requisitar } from "./treinoPerfil";

// Relações entre tags (BACKLOG 45 da IAApi, api/relacoes-tags). Tipos espelham os DTOs:
// RelacaoTagResumo, RelacaoTagConsulta/VersaoRelacaoResumo, SimulacaoRelacaoResultado,
// EstadosObservadosResultado, TagsEstadoResultado e AvisoRelacaoTags.
// Datas da API vêm em horário local do PC, sem fuso ("2026-11-12T15:00:00").

// Sentido da descontinuidade (SentidoDescontinuidadeRelacao da IAApi).
export type SentidoDescontinuidade = "queda" | "subida" | "ambos";

// Linha de TagsRelacoesIa (todas as colunas, sem a navegação do equipamento).
export interface RelacaoTag {
    id: number;
    clienteId: string;
    // Tag prevista.
    tagName: string;
    nome: string;
    ativo: boolean;
    // "tag=coeficiente;..."
    entradas: string;
    intercepto: number;
    sigma1Minuto: number;
    toleranciaDesvio: number;
    multiplicador: number;
    // "tag=valor;..."; null = qualquer estado.
    condicaoEstado: string | null;
    janelaMinutos: number | null;
    persistenciaMinutos: number | null;
    periodoInicio: string | null;
    periodoFim: string | null;
    pontos: number | null;
    r2: number | null;
    simulacaoId: string | null;
    // BACKLOG 46: tempo de resposta em minutos (null = responde na hora) e descontinuidade (só com ele).
    tauMinutos?: number | null;
    sentidoDescontinuidade?: SentidoDescontinuidade | null;
    // null = padrão da IAApi.
    multiplicadorDescontinuidade?: number | null;
    equipamentoIaId: number | null;
    observacao: string | null;
    dataCriacao: string;
    dataAtualizacao: string | null;
}

// Linha da lista GET relacoes-tags/{clienteId}.
export interface RelacaoTagResumo {
    id: number;
    nome: string;
    tagPrevista: string;
    ativo: boolean;
    entradas: string;
    condicaoEstado: string | null;
    toleranciaDesvio: number;
    r2: number | null;
    periodoInicio: string | null;
    periodoFim: string | null;
    dataCalibracao: string;
}

export interface VersaoRelacaoResumo {
    id: number;
    // calibracao | restauracao | ativacao | desativacao
    origem: string;
    dataVersao: string;
    nome: string;
    ativo: boolean;
    entradas: string;
    intercepto: number;
    toleranciaDesvio: number;
    condicaoEstado: string | null;
    janelaMinutos: number | null;
    persistenciaMinutos: number | null;
    periodoInicio: string | null;
    periodoFim: string | null;
    pontos: number | null;
    r2: number | null;
    simulacaoId: string | null;
}

// GET relacoes-tags/{clienteId}/{id} e corpo de toda gravação.
export interface RelacaoTagConsulta {
    clienteId: string;
    relacao: RelacaoTag;
    carimbo: string;
    versaoAnterior: VersaoRelacaoResumo | null;
}

export interface ValorEstado {
    tag: string;
    valor: number;
}

export interface EstadoObservado {
    valores: ValorEstado[];
    minutos: number;
    // Percentual dos minutos do período.
    percentual: number;
}

// Aviso da prévia: mais o campo tag (buraco, valor_congelado); null nos que não são de uma tag.
export interface AvisoRelacao extends AvisoTreinoPerfil {
    tag: string | null;
}

export interface CoeficienteRelacao {
    tag: string;
    coeficiente: number;
}

export interface CandidatoRelacao {
    tagPrevista: string;
    nome: string;
    intercepto: number;
    coeficientes: CoeficienteRelacao[];
    entradas: string;
    condicaoEstado: string | null;
    sigma1Minuto: number;
    sigmaJanela: number;
    toleranciaDesvio: number;
    multiplicador: number;
    janelaMinutos: number;
    persistenciaMinutos: number;
    r2: number | null;
    pontos: number;
    janelasAvaliaveis: number;
    periodoInicio: string;
    periodoFim: string;
    // BACKLOG 46: a API omite estes campos quando não são usados.
    tauMinutos?: number | null;
    sentidoDescontinuidade?: SentidoDescontinuidade | null;
    multiplicadorDescontinuidade?: number | null;
    // Multiplicador × σ de 1 minuto (só informação).
    limiteDescontinuidade?: number | null;
}

// Uma descontinuidade no período da prévia (só com τ).
export interface DescontinuidadeRelacao {
    dataHora: string;
    // A variação de 1 minuto que passou do limite.
    passo: number;
}

export interface PontoSerieRelacao {
    dataHora: string;
    real: number | null;
    previsto: number | null;
    residuo: number | null;
    // Média dos resíduos da janela que termina no minuto; null se a janela não é avaliável.
    desvio: number | null;
    naCondicao: boolean;
}

export interface SimularRelacaoPedido {
    clienteId: string;
    // Relação existente a recalibrar; null numa relação nova.
    relacaoId: number | null;
    nome: string;
    tagPrevista: string;
    entradas: string[];
    condicao: ValorEstado[];
    // null = não usar. O aplicar não os recebe: grava os da prévia (simulacaoId).
    tauMinutos: number | null;
    sentidoDescontinuidade: SentidoDescontinuidade | null;
    multiplicadorDescontinuidade: number | null;
    inicio: string;
    fim: string;
}

// Resposta da prévia (200) e, com bloqueios, do 400 (só os bloqueios preenchidos).
export interface SimulacaoRelacao {
    mensagem: string;
    gravado: boolean;
    clienteId: string;
    relacaoId: number | null;
    nome: string;
    tagPrevista: string;
    inicio: string;
    fim: string;
    bloqueios: AvisoTreinoPerfil[];
    detalheBridge: string | null;
    simulacaoId: string | null;
    validaAte: string | null;
    // "sem-relacao" numa relação nova.
    carimboAtual: string | null;
    candidato: CandidatoRelacao | null;
    atual: RelacaoTag | null;
    minutosPeriodo: number | null;
    aplicabilidade: number | null;
    folgaPeriodo: number | null;
    serie: PontoSerieRelacao[];
    // Omitido sem τ.
    descontinuidades?: DescontinuidadeRelacao[];
    estadosObservados: EstadoObservado[];
    avisos: AvisoRelacao[];
    informacoes: AvisoTreinoPerfil[];
}

// Rota estados: cada valor vem com o rótulo do cadastro (RotulosEstados); null sem rótulo.
export interface ValorEstadoRotulado extends ValorEstado {
    rotulo: string | null;
}

export interface EstadoObservadoRotulado {
    valores: ValorEstadoRotulado[];
    minutos: number;
    percentual: number;
}

export interface EstadosObservados {
    clienteId: string;
    tags: string[];
    inicio: string;
    fim: string;
    minutosPeriodo: number | null;
    minutosSemLeitura: number | null;
    combinacoes: EstadoObservadoRotulado[];
    bloqueios: AvisoTreinoPerfil[];
    detalheBridge: string | null;
}

// Um valor do estado e o seu rótulo no cadastro (ex.: 2 = "Operando").
export interface RotuloEstado {
    valor: number;
    rotulo: string;
}

// GET relacoes-tags/{clienteId}/tags-estado (só o banco; o Bridge não é chamado).
export interface TagEstadoCadastrada {
    tag: string;
    estadoEquipamento: boolean;
    estadoEquipamentoAtivo: boolean | null;
    equipamentoIaId: number | null;
    equipamento: string | null;
    // Rótulos de todos os valores, na ordem cadastrada; null sem rótulos (ou tag só de regime).
    rotulosEstados: RotuloEstado[] | null;
    // Usada como tag de estado em algum regime operacional.
    regime: boolean;
    tagsDosRegimes: string[];
}

// VITE_RELACOES_TAGS_FAKE=1: respostas montadas no navegador, sem nenhuma chamada à API.
// O módulo falso só é carregado (e só entra no build) com a variável ligada.
export const relacoesTagsModoFake = import.meta.env.VITE_RELACOES_TAGS_FAKE === "1";

const fakeRelacoes: CarregarFake = relacoesTagsModoFake
    ? async () => (await import("./relacoesTags.fake")).responderFake
    : null;

// Sugerir τ (contrato PROPOSTO; a IAApi ainda não tem a rota): POST relacoes-tags/{clienteId}/sugerir-tau.
// Só calcula: nada é gravado. Corpo com os campos da prévia. Pedido inválido: 400 { erro }.
export interface SugerirTauPedido {
    tagPrevista: string;
    entradas: string[];
    condicao: ValorEstado[];
    inicio: string;
    fim: string;
}

export interface PontoCurvaTau {
    tauMin: number;
    erro: number;
}

export interface SugestaoTau {
    // null quando confiavel = false.
    tauSugeridoMin: number | null;
    // false: curva sem mínimo claro; a tela mostra o motivo e não oferece "Usar este τ".
    confiavel: boolean;
    motivo: string;
    // erro = erro médio da previsão, na unidade da tag prevista (ex.: "°C").
    unidade: string;
    curva: PontoCurvaTau[];
}

export type ResultadoSugestaoTau =
    | { tipo: "lida"; sugestao: SugestaoTau }
    // 400: a API recusou o pedido; erro é o texto dela.
    | { tipo: "recusada"; erro: string };

// VITE_SUGERIR_TAU_FAKE=1: a sugestão de τ é montada no navegador (sugerirTau.fake.ts), sem chamar a API.
export const sugerirTauModoFake = import.meta.env.VITE_SUGERIR_TAU_FAKE === "1";

const fakeSugerirTau: CarregarFake = sugerirTauModoFake
    ? async () => (await import("./sugerirTau.fake")).responderFake
    : null;

// Situação ao vivo (contrato PROPOSTO; a IAApi ainda não tem a rota): GET relacoes-tags/{clienteId}/status.
// Contadores em memória na IAApi, desde que ela ligou (zeram ao reiniciar). Datas em horário local, sem fuso.
// A IAApi conta por tag prevista (não por relação): todas as relações da tag mostram o mesmo selo.
export interface ItemStatusRelacao {
    tipo: "relacao" | "balanco";
    tagPrevista: string;
    avaliadas: number;
    naoAvaliaveis: number;
    ultimaAvaliacao: string | null;
    ultimoResultado: "avaliada" | "nao_avaliavel" | null;
    // Só quando não avaliável: código e texto pronto para mostrar.
    ultimoMotivo: string | null;
    ultimoDetalhe: string | null;
    // Quantas relações desta tag valiam (condição de estado atendida) na última avaliação, de quantas existem.
    relacoesAplicaveis: number;
    relacoesTotal: number;
}

export interface StatusRelacoes {
    // Quando a IAApi ligou.
    desde: string;
    itens: ItemStatusRelacao[];
}

// VITE_STATUS_RELACOES_FAKE=1: o status é montado no navegador (statusRelacoes.fake.ts), sem chamar a API.
export const statusRelacoesModoFake = import.meta.env.VITE_STATUS_RELACOES_FAKE === "1";

const fakeStatusRelacoes: CarregarFake = statusRelacoesModoFake
    ? async () => (await import("./statusRelacoes.fake")).responderFake
    : null;

// Apagar relação (CONTRATO_TELAS_DEMO §F, branch feat/apagar-relacao da IAApi, sem merge):
// DELETE relacoes-tags/{clienteId}/{id}?carimboAtual=... Só relação inativa. A relação sai da lista, o nome fica
// livre e a linha vai para o histórico de versões (origem "apagada"); a detecção não muda.
// VITE_APAGAR_RELACAO_FAKE=1: o DELETE é respondido no navegador (apagarRelacao.fake.ts), sem chamar a API, e as
// relações apagadas somem da lista nesta aba. Não depende da trava (não grava nada).
// VITE_APAGAR_RELACAO_DISPONIVEL=1: a IAApi tem a rota (ligar depois do merge). Aí o botão aparece e, como as
// outras ações que gravam, só fica habilitado com VITE_PERMITIR_GRAVAR_RELACAO=1.
// Sem nenhuma das duas, o botão fica escondido.
export const apagarRelacaoModoFake = import.meta.env.VITE_APAGAR_RELACAO_FAKE === "1";
export const apagarRelacaoDisponivel =
    apagarRelacaoModoFake || import.meta.env.VITE_APAGAR_RELACAO_DISPONIVEL === "1";

// Com a variável desligada, o import some do build.
const carregarApagarFake = apagarRelacaoModoFake ? () => import("./apagarRelacao.fake") : null;

// VITE_PERMITIR_GRAVAR_RELACAO=1: libera aplicar, voltar, ativar e desativar, que mudam a detecção.
export const gravarRelacaoPermitido = import.meta.env.VITE_PERMITIR_GRAVAR_RELACAO === "1";

const BASE = "/relacoes-tags";

function chamar<T>(clienteId: string, metodo: "get" | "post" | "patch", url: string, corpo?: unknown) {
    return requisitar<T>(clienteId, metodo, url, corpo, fakeRelacoes);
}

function caminho(clienteId: string, ...partes: (string | number)[]): string {
    return [BASE, ...[clienteId, ...partes].map((p) => encodeURIComponent(String(p)))].join("/");
}

function motivoDe(resposta: Resposta<unknown>): string | undefined {
    return (resposta.data as { motivo?: string } | null)?.motivo;
}

function mensagemDe(resposta: Resposta<unknown>): string {
    return (resposta.data as { erro?: string; mensagem?: string } | null)?.erro ?? "";
}

function erroDaResposta(resposta: Resposta<unknown>): Error {
    const corpo = resposta.data as { erro?: string } | null;
    return new Error(corpo?.erro || `A API respondeu ${resposta.status}.`);
}

// GET relacoes-tags/{clienteId}/status. Só leitura.
export async function lerStatusRelacoes(clienteId: string): Promise<StatusRelacoes> {
    const resposta = await requisitar<StatusRelacoes>(
        clienteId,
        "get",
        caminho(clienteId, "status"),
        undefined,
        fakeStatusRelacoes
    );
    if (resposta.status === 200 && Array.isArray(resposta.data?.itens)) return resposta.data;
    throw erroDaResposta(resposta);
}

// POST relacoes-tags/{clienteId}/sugerir-tau. inicio e fim em horário local, sem fuso.
export async function sugerirTau(clienteId: string, pedido: SugerirTauPedido): Promise<ResultadoSugestaoTau> {
    const resposta = await requisitar<SugestaoTau>(
        clienteId,
        "post",
        caminho(clienteId, "sugerir-tau"),
        pedido,
        fakeSugerirTau
    );
    if (resposta.status === 200 && Array.isArray(resposta.data?.curva)) {
        return { tipo: "lida", sugestao: resposta.data };
    }
    const erro = (resposta.data as { erro?: string } | null)?.erro;
    if (resposta.status === 400 && erro) return { tipo: "recusada", erro };
    throw erroDaResposta(resposta);
}

// GET relacoes-tags/{clienteId}.
export async function listarRelacoes(clienteId: string): Promise<RelacaoTagResumo[]> {
    const resposta = await chamar<RelacaoTagResumo[]>(clienteId, "get", caminho(clienteId));
    if (resposta.status !== 200) throw erroDaResposta(resposta);
    // Modo falso do apagar: as relações apagadas nesta aba saem da lista.
    if (carregarApagarFake) return (await carregarApagarFake()).semApagadas(clienteId, resposta.data);
    return resposta.data;
}

// GET relacoes-tags/{clienteId}/{id}. null = 404 relacao_inexistente.
export async function consultarRelacao(clienteId: string, id: number): Promise<RelacaoTagConsulta | null> {
    if (carregarApagarFake && (await carregarApagarFake()).foiApagada(clienteId, id)) return null;
    const resposta = await chamar<RelacaoTagConsulta>(clienteId, "get", caminho(clienteId, id));
    if (resposta.status === 200) return resposta.data;
    if (resposta.status === 404 && motivoDe(resposta) === "relacao_inexistente") return null;
    throw erroDaResposta(resposta);
}

// GET relacoes-tags/{clienteId}/tags-estado.
export async function listarTagsEstado(clienteId: string): Promise<TagEstadoCadastrada[]> {
    const resposta = await chamar<{ clienteId: string; tags: TagEstadoCadastrada[] }>(
        clienteId,
        "get",
        caminho(clienteId, "tags-estado")
    );
    if (resposta.status === 200) return resposta.data.tags;
    throw erroDaResposta(resposta);
}

// GET relacoes-tags/{clienteId}/estados?tags=a,b&inicio&fim. 400 com bloqueios volta como
// resposta (bloqueios preenchidos); 400 sem bloqueios (pedido mal formado) vira erro.
export async function consultarEstados(
    clienteId: string,
    tags: string[],
    inicio: string,
    fim: string
): Promise<EstadosObservados> {
    const consulta = new URLSearchParams({ tags: tags.join(","), inicio, fim });
    const resposta = await chamar<EstadosObservados>(
        clienteId,
        "get",
        `${caminho(clienteId, "estados")}?${consulta.toString()}`
    );
    if (resposta.status === 200) return resposta.data;
    if (resposta.status === 400 && resposta.data?.bloqueios?.length) return resposta.data;
    throw erroDaResposta(resposta);
}

// POST relacoes-tags/simular. Prévia sem gravar; 400 com bloqueios volta como resposta.
export async function simularRelacao(pedido: SimularRelacaoPedido): Promise<SimulacaoRelacao> {
    const resposta = await chamar<SimulacaoRelacao>(pedido.clienteId, "post", `${BASE}/simular`, pedido);
    if (resposta.status === 200) return resposta.data;
    if (resposta.status === 400 && resposta.data?.bloqueios?.length) return resposta.data;
    throw erroDaResposta(resposta);
}

// Resposta de toda gravação (200): a relação como no GET, mais o que foi feito.
interface RespostaGravacao extends RelacaoTagConsulta {
    mensagem: string;
    acao: "aplicado" | "restaurado" | "ativado" | "desativado";
    // false: ativar/desativar encontrou a relação já no estado pedido (nada gravado).
    alterado: boolean;
    simulacaoId: string | null;
}

export type ResultadoGravacaoRelacao =
    | { tipo: "gravado"; mensagem: string; alterado: boolean; consulta: RelacaoTagConsulta }
    // 409 simulacao_desconhecida_ou_vencida: id vencido, já usado ou perdido num reinício da API.
    | { tipo: "previa_vencida"; mensagem: string }
    // 409 relacao_mudou: a relação mudou desde a prévia ou desde que a tela a leu.
    | { tipo: "relacao_mudou"; mensagem: string }
    // 404 relacao_inexistente / sem_versao_anterior.
    | { tipo: "relacao_inexistente"; mensagem: string }
    | { tipo: "sem_versao_anterior"; mensagem: string };

function resultadoGravacao(resposta: Resposta<RespostaGravacao>): ResultadoGravacaoRelacao {
    if (resposta.status === 200) {
        const { clienteId, relacao, carimbo, versaoAnterior } = resposta.data;
        return {
            tipo: "gravado",
            mensagem: resposta.data.mensagem,
            alterado: resposta.data.alterado,
            consulta: { clienteId, relacao, carimbo, versaoAnterior },
        };
    }

    const motivo = motivoDe(resposta);
    if (resposta.status === 409) {
        return motivo === "relacao_mudou"
            ? { tipo: "relacao_mudou", mensagem: mensagemDe(resposta) }
            : { tipo: "previa_vencida", mensagem: mensagemDe(resposta) };
    }
    if (resposta.status === 404 && motivo === "sem_versao_anterior") {
        return { tipo: "sem_versao_anterior", mensagem: mensagemDe(resposta) };
    }
    if (resposta.status === 404 && motivo === "relacao_inexistente") {
        return { tipo: "relacao_inexistente", mensagem: mensagemDe(resposta) };
    }

    // 400 (pedido mal formado ou prévia de outro cliente).
    throw erroDaResposta(resposta);
}

// POST relacoes-tags/aplicar { clienteId, simulacaoId }.
// MUDA A DETECÇÃO: grava exatamente o candidato da prévia e deixa a relação ativa.
export async function aplicarRelacao(clienteId: string, simulacaoId: string): Promise<ResultadoGravacaoRelacao> {
    const resposta = await chamar<RespostaGravacao>(clienteId, "post", `${BASE}/aplicar`, { clienteId, simulacaoId });
    return resultadoGravacao(resposta);
}

// POST relacoes-tags/{clienteId}/{id}/restaurar-anterior { carimboAtual }.
// MUDA A DETECÇÃO: alterna entre os dois últimos estados (voltar de novo desfaz).
export async function restaurarRelacaoAnterior(
    clienteId: string,
    id: number,
    carimboAtual: string
): Promise<ResultadoGravacaoRelacao> {
    const resposta = await chamar<RespostaGravacao>(clienteId, "post", caminho(clienteId, id, "restaurar-anterior"), {
        carimboAtual,
    });
    return resultadoGravacao(resposta);
}

// PATCH relacoes-tags/{clienteId}/{id}/ativar | desativar { carimboAtual }.
// MUDA A DETECÇÃO: desativar é o rollback de uma relação nova.
export async function mudarAtivacaoRelacao(
    clienteId: string,
    id: number,
    ativar: boolean,
    carimboAtual: string
): Promise<ResultadoGravacaoRelacao> {
    const resposta = await chamar<RespostaGravacao>(
        clienteId,
        "patch",
        caminho(clienteId, id, ativar ? "ativar" : "desativar"),
        { carimboAtual }
    );
    return resultadoGravacao(resposta);
}

export type ResultadoApagarRelacao =
    | { tipo: "apagada"; mensagem: string }
    // 409 relacao_ativa: desativar antes.
    | { tipo: "ativa"; mensagem: string }
    // 409 relacao_mudou: o carimbo não é o atual (a relação mudou desde a leitura).
    | { tipo: "mudou"; mensagem: string }
    // 404 relacao_inexistente: de outro cliente, inexistente ou já apagada.
    | { tipo: "inexistente"; mensagem: string }
    // 400: sem carimboAtual.
    | { tipo: "invalido"; mensagem: string };

// DELETE relacoes-tags/{clienteId}/{id}?carimboAtual=... (§F). Só relação inativa: a detecção já não a usa.
// carimboAtual = o carimbo da consulta que a tela mostrou. 5xx e rede lançam erro.
export async function apagarRelacao(
    clienteId: string,
    id: number,
    carimboAtual: string
): Promise<ResultadoApagarRelacao> {
    const fake: CarregarFake = carregarApagarFake
        ? async () => (await carregarApagarFake()).responderFake
        : null;
    const resposta = await requisitar<{ mensagem?: string; erro?: string; motivo?: string } | null>(
        clienteId,
        "delete",
        `${caminho(clienteId, id)}?carimboAtual=${encodeURIComponent(carimboAtual)}`,
        undefined,
        fake
    );
    const mensagem = resposta.data?.mensagem ?? resposta.data?.erro ?? "";
    const motivo = motivoDe(resposta);

    if (resposta.status === 200 || resposta.status === 204) return { tipo: "apagada", mensagem };
    if (resposta.status === 409) return { tipo: motivo === "relacao_mudou" ? "mudou" : "ativa", mensagem };
    if (resposta.status === 404) return { tipo: "inexistente", mensagem };
    if (resposta.status === 400) return { tipo: "invalido", mensagem };
    throw erroDaResposta(resposta);
}
