// Modo de dados falsos das Regras desta tag (VITE_REGRAS_TAGS_FAKE=1).
// Responde no lugar da IAApi, no navegador, com o contrato de GET /api/regras-tags/{clienteId}
// (sempre 200 com a lista; tagNivel só no papel vazao).
// Nenhuma chamada sai daqui. Só é carregado com a variável ligada.
//
// Cenários (nomes montados com o cliente da tela, ex.: PK2.TAG42; mesmos nomes do modo falso
// das Relações entre tags):
//   TAG42  estado da Bomba B-01 (anômalo: Falha), ligada
//   TAG43  estado da Bomba B-02 (anômalos: Falha, Manutenção), cadastrada e desligada
//   TAG30  faixa válida 0 a 100 (no máximo também é falha), ligada
//   TAG31  contador de vida (+60 por minuto, volta a 0 depois de 59 999), cadastrado e desligado
//   TAG40  contador de vida (+15 por minuto), ligado
//   TAG28  balanço de massa: o nível (entra TAG26, sai TAG27), ligado
//   TAG26, TAG27  balanço de massa: vazões do balanço da TAG28 (tagNivel = TAG28)
//   TAG34  só regras: valor congelado (15 min) e faixa válida 0 a 10
//   TAG25  prevista nas 3 relações (a "as duas" inativa); TAG33 e TAG24 são entradas delas
//   TAG22  nenhuma regra (não vem na lista)
//   cliente VAZIO  lista vazia
//
// Lista de Tags (GET /api/tags/visao-cliente), as mesmas tags. Mensagem da IA com regra confirmada
// (BACKLOG 43.G1 da IAApi: "{descrição}: {frase do detector}" + " Ações recomendadas: a; b." quando há),
// uma por regra, com as frases que os detectores montam:
//   TAG42 estado · TAG30 faixa · TAG40 contador · TAG34 congelado (sem ações) · TAG28 balanço ·
//   TAG25 relação. As outras: mensagem normal de hoje. TAG22 sem análise.

import type { Metodo, Resposta } from "./treinoPerfil";
import type { RegrasDaTag, RelacaoDaTag, TagVisaoCliente } from "./regrasTags";

const ATRASO_MS = 500;

const ROTULOS_BOMBA = ["Parada", "Partindo", "Operando", "Parando", "Falha", "Manutenção"].map((rotulo, valor) => ({
    valor,
    rotulo,
}));

function esperar(ms: number) {
    return new Promise((resolve) => setTimeout(resolve, ms));
}

export function regrasDo(clienteId: string): RegrasDaTag[] {
    if (clienteId.toUpperCase() === "VAZIO") return [];

    const t = (sufixo: string) => `${clienteId}.${sufixo}`;
    const base = (sufixo: string): RegrasDaTag => ({ tagName: t(sufixo), somenteRegras: false, relacoes: [] });

    const relacoes = (papel: RelacaoDaTag["papel"]): RelacaoDaTag[] => [
        { id: 1, nome: "TAG25 · só B-01", papel, ativa: true },
        { id: 2, nome: "TAG25 · só B-02", papel, ativa: true },
        { id: 3, nome: "TAG25 · as duas", papel, ativa: false },
    ];
    const fluxos = `${t("TAG26")}=+1;${t("TAG27")}=-1`;

    return [
        {
            ...base("TAG42"),
            estadoEquipamento: {
                equipamento: "Bomba B-01",
                estadosAnomalos: [{ valor: 4, rotulo: "Falha" }],
                rotulos: ROTULOS_BOMBA,
                ligada: true,
            },
        },
        {
            ...base("TAG43"),
            estadoEquipamento: {
                equipamento: "Bomba B-02",
                estadosAnomalos: [
                    { valor: 4, rotulo: "Falha" },
                    { valor: 5, rotulo: null },
                ],
                rotulos: ROTULOS_BOMBA,
                ligada: false,
            },
        },
        {
            ...base("TAG30"),
            faixaValida: { minimo: 0, maximo: 100, minimoIndicaFalha: false, maximoIndicaFalha: true, ligada: true },
        },
        {
            ...base("TAG31"),
            contadorVida: { avancoEsperadoPorMinuto: 60, valorMaximo: 59999, ligada: false },
        },
        {
            ...base("TAG40"),
            contadorVida: { avancoEsperadoPorMinuto: 15, valorMaximo: null, ligada: true },
        },
        { ...base("TAG28"), balancoMassa: { papel: "nivel", fluxos, ligada: true } },
        { ...base("TAG26"), balancoMassa: { papel: "vazao", fluxos, tagNivel: t("TAG28"), ligada: true } },
        { ...base("TAG27"), balancoMassa: { papel: "vazao", fluxos, tagNivel: t("TAG28"), ligada: true } },
        {
            ...base("TAG34"),
            somenteRegras: true,
            valorCongelado: { minimoMinutos: 15, ligada: true },
            faixaValida: { minimo: 0, maximo: 10, minimoIndicaFalha: true, maximoIndicaFalha: true, ligada: true },
        },
        { ...base("TAG25"), relacoes: relacoes("prevista") },
        { ...base("TAG33"), relacoes: relacoes("entrada") },
        { ...base("TAG24"), relacoes: relacoes("entrada") },
    ];
}

// Horário da última análise: hoje, hh:mm local.
function hoje(hora: string): string {
    const [h, m] = hora.split(":").map(Number);
    const data = new Date();
    data.setHours(h, m, 0, 0);
    return data.toISOString();
}

const normal = (descricao: string) =>
    `${descricao} está operando dentro do comportamento esperado. Nenhuma ação imediata é necessária.`;

function tagsDo(clienteId: string): TagVisaoCliente[] {
    if (clienteId.toUpperCase() === "VAZIO") return [];

    const t = (sufixo: string) => `${clienteId}.${sufixo}`;
    let id = 0;
    const linha = (
        sufixo: string,
        descricao: string,
        dados: Partial<TagVisaoCliente> & { mensagemIA: string }
    ): TagVisaoCliente => ({
        id: ++id,
        clienteId,
        tagName: t(sufixo),
        descricao,
        criticidade: "media",
        equipamento: null,
        processo: null,
        status: "normal",
        ultimoValor: null,
        ultimaAnalise: hoje("15:40"),
        perfilTreinado: true,
        monitoramentoIa: true,
        impactos: null,
        acoesRecomendadas: null,
        ...dados,
    });

    const acoesBomba = ["Verificar o painel da bomba B-01", "Conferir a proteção térmica do motor", "Avisar a manutenção"];
    const acoesPressao = ["Conferir o transmissor e o cabo do sinal", "Comparar com o manômetro local"];
    const acoesContador = ["Conferir a comunicação com o CLP", "Ver se o equipamento está energizado"];
    const acoesNivel = [
        "Procurar vazamento na linha de saída do reservatório",
        "Conferir os medidores de vazão TAG26 e TAG27",
        "Comparar o nível com a régua local",
    ];
    const acoesVazao = ["Conferir o medidor de vazão de saída", "Ver se as bombas B-01 e B-02 estão no estado esperado"];
    const juntar = (acoes: string[]) => ` Ações recomendadas: ${acoes.join("; ")}.`;

    return [
        linha("TAG42", "Estado da bomba B-01", {
            equipamento: "Bomba B-01",
            criticidade: "alto",
            status: "anomala",
            ultimoValor: 4,
            ultimaAnalise: hoje("15:24"),
            acoesRecomendadas: acoesBomba,
            mensagemIA: `Estado da bomba B-01: Bomba B-01 em Falha (estado 4).${juntar(acoesBomba)}`,
        }),
        linha("TAG43", "Estado da bomba B-02", {
            equipamento: "Bomba B-02",
            ultimoValor: 2,
            mensagemIA: normal("Estado da bomba B-02"),
        }),
        linha("TAG30", "Pressão de descarga", {
            status: "anomala",
            ultimoValor: 100,
            ultimaAnalise: hoje("15:31"),
            acoesRecomendadas: acoesPressao,
            mensagemIA:
                "Pressão de descarga: Leitura 100 no máximo da escala cadastrada (0 a 100): indica falha do " +
                `instrumento ou do sinal.${juntar(acoesPressao)}`,
        }),
        linha("TAG31", "Contador de vida do CLP 1", { ultimoValor: 31820, mensagemIA: normal("Contador de vida do CLP 1") }),
        linha("TAG40", "Contador de vida do CLP 2", {
            criticidade: "alto",
            status: "anomala",
            ultimoValor: 48210,
            ultimaAnalise: hoje("15:36"),
            acoesRecomendadas: acoesContador,
            mensagemIA:
                "Contador de vida do CLP 2: Contador parado em 48210 nos últimos 10 min; o cadastro espera 15 por " +
                "minuto (mínimo 7.5, tolerância 50 %): indica falha de comunicação ou do equipamento." +
                juntar(acoesContador),
        }),
        linha("TAG34", "Temperatura do mancal", {
            status: "anomala",
            ultimoValor: 7.3,
            ultimaAnalise: hoje("15:38"),
            mensagemIA:
                "Temperatura do mancal: Valor parado em 7.3 há 16 min (16 leituras iguais), e a tag variava antes " +
                "(passos iguais: 4%).",
        }),
        linha("TAG28", "Nível do reservatório", {
            criticidade: "critico",
            status: "anomala",
            ultimoValor: 61.4,
            ultimaAnalise: hoje("15:42"),
            acoesRecomendadas: acoesNivel,
            mensagemIA:
                `Nível do reservatório: Balanço de massa do nível ${t("TAG28")} não fecha: o nível caiu 0.42 unidades ` +
                "por minuto além do que as vazões explicam nos últimos 10 min, em 3 avaliação(ões) seguida(s) " +
                "(≈ 12.6 unidades de vazão; tolerância 0.15 por minuto, janela de 10 min, 3 avaliação(ões) " +
                "seguida(s)). Possível vazamento ou erro de medição de nível ou vazão." +
                juntar(acoesNivel),
        }),
        linha("TAG26", "Vazão de entrada do reservatório", { ultimoValor: 38.2, mensagemIA: normal("Vazão de entrada do reservatório") }),
        linha("TAG27", "Vazão de saída do reservatório", { ultimoValor: 37.9, mensagemIA: normal("Vazão de saída do reservatório") }),
        linha("TAG25", "Vazão de recalque", {
            status: "anomala",
            ultimoValor: 21.7,
            ultimaAnalise: hoje("15:45"),
            acoesRecomendadas: acoesVazao,
            mensagemIA:
                `Vazão de recalque: Relação "TAG25 · só B-01" (Bomba B-01) fora do normal: ${t("TAG25")} ficou em ` +
                `média 3.8 abaixo do previsto por ${t("TAG33")}, ${t("TAG24")} nos últimos 15 min, em 5 avaliação(ões) ` +
                "seguida(s) (tolerância ±2.5, janela de 15 min, 5 avaliação(ões) seguida(s)). Possível erro de " +
                `medição de uma das tags ou mudança no processo.${juntar(acoesVazao)}`,
        }),
        linha("TAG33", "Pressão de sucção", { ultimoValor: 2.1, mensagemIA: normal("Pressão de sucção") }),
        linha("TAG24", "Rotação da bomba B-01", { ultimoValor: 1745, mensagemIA: normal("Rotação da bomba B-01") }),
        linha("TAG22", "Temperatura ambiente", {
            status: "sem_analise",
            ultimaAnalise: null,
            mensagemIA: "Tag treinada, mas ainda sem análise recente.",
        }),
    ];
}

export async function responderFake(
    metodo: Metodo,
    url: string,
    _corpo: unknown,
    clienteDaTela: string
): Promise<Resposta<unknown>> {
    await esperar(ATRASO_MS);

    const partes = url.split("/").filter(Boolean).map(decodeURIComponent);

    if (metodo === "get" && partes.length === 2 && partes[0] === "regras-tags") {
        return { status: 200, data: regrasDo(partes[1] || clienteDaTela) };
    }

    if (metodo === "get" && partes.join("/") === "tags/visao-cliente") {
        return { status: 200, data: tagsDo(clienteDaTela) };
    }

    // Tags cadastradas: a memória comum da Configuração (a tag cadastrada nesta aba aparece na lista).
    if (metodo === "get" && partes.join("/") === "tags") {
        const { responderFake: responderTreino } = await import("./treinoPerfil.fake");
        return responderTreino("get", url, undefined, clienteDaTela);
    }

    return { status: 404, data: { erro: `Modo falso: rota não simulada (${metodo.toUpperCase()} ${url}).` } };
}
