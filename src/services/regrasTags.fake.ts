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
//   TAG28  balanço de massa: o nível (entra TAG26, sai TAG27), ligado
//   TAG26, TAG27  balanço de massa: vazões do balanço da TAG28 (tagNivel = TAG28)
//   TAG34  só regras: valor congelado (15 min) e faixa válida 0 a 10
//   TAG25  prevista nas 3 relações (a "as duas" inativa); TAG33 e TAG24 são entradas delas
//   TAG22  nenhuma regra (não vem na lista)
//   cliente VAZIO  lista vazia

import type { Metodo, Resposta } from "./treinoPerfil";
import type { RegrasDaTag, RelacaoDaTag } from "./regrasTags";

const ATRASO_MS = 500;

const ROTULOS_BOMBA = ["Parada", "Partindo", "Operando", "Parando", "Falha", "Manutenção"].map((rotulo, valor) => ({
    valor,
    rotulo,
}));

function esperar(ms: number) {
    return new Promise((resolve) => setTimeout(resolve, ms));
}

function regrasDo(clienteId: string): RegrasDaTag[] {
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

    return { status: 404, data: { erro: `Modo falso: rota não simulada (${metodo.toUpperCase()} ${url}).` } };
}
