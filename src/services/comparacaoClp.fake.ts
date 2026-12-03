// Modo de dados falsos da tela IA × Alarmes do CLP (VITE_COMPARACAO_CLP_FAKE=1).
// Responde no lugar da IAApi, no navegador, com o corpo do contrato proposto. Nenhuma chamada sai daqui.
//
// Cenário: o teste de 02/12/2026 (tags com o nome completo, montado com o cliente da tela: PK2.TAG23):
//   falha 27  IA na TAG23 às 16:39 e o CLP com o código 18 às 16:39: par, ao mesmo tempo (0 min);
//   falha 03  IA na TAG23 às 17:11 e o CLP não alarmou: só a IA viu.
// Valor na anomalia: 2500 mbar na 27 (sem limite do CLP) e 1253 mbar na 03 (o CLP alarma abaixo de 450).
// A tag e a descrição do alarme da falha 27 seguem o exemplo do contrato (código 18, "Falha de sensor", TAG23).
// Os ids das anomalias são de exemplo; o fim dos eventos não é conhecido (null; a tela não o mostra).
//   cliente VAZIO  configurado: false (sem tags de alarme do CLP no arquivo técnico), sem eventos.
// Só entram os eventos que começam dentro de [início, fim); o resumo é contado a partir deles.
// Período inválido (fim <= início, fim no futuro, mais de 7 dias): 400 { erro }, como a API.

import type { ComparacaoClp, EventoComparacao, ResumoComparacaoClp } from "./comparacaoClp";
import type { Metodo, Resposta } from "./treinoPerfil";

const ATRASO_MS = 300;
const DIAS_MAXIMOS = 7;

function esperar(ms: number) {
    return new Promise((resolve) => setTimeout(resolve, ms));
}

// Tags com "{cliente}." no lugar do prefixo.
const EVENTOS: EventoComparacao[] = [
    {
        id: "clp-27",
        origem: "CLP",
        inicio: "2026-12-02T16:39:00",
        fim: null,
        codigo: 18,
        descricao: "Falha de sensor",
        tags: ["{cliente}.TAG23"],
        parId: "ia-27",
        diferencaMin: 0,
    },
    {
        id: "ia-27",
        origem: "IA",
        inicio: "2026-12-02T16:39:00",
        fim: null,
        anomaliaId: 127,
        tag: "{cliente}.TAG23",
        valor: 2500,
        unidade: "mbar",
        limiteClp: null,
        descricao: "Anomalia na TAG23 (falha 27 do teste de 02/12).",
        parId: "clp-27",
        diferencaMin: 0,
    },
    {
        id: "ia-03",
        origem: "IA",
        inicio: "2026-12-02T17:11:00",
        fim: null,
        anomaliaId: 103,
        tag: "{cliente}.TAG23",
        valor: 1253,
        unidade: "mbar",
        limiteClp: { valor: 450, sentido: "abaixo" },
        descricao: "Anomalia na TAG23 (falha 03 do teste de 02/12).",
        parId: null,
        diferencaMin: null,
    },
];

const VAZIO: ResumoComparacaoClp = {
    alarmesClp: 0,
    anomaliasIa: 0,
    iaAntes: 0,
    juntos: 0,
    clpAntes: 0,
    soIa: 0,
    soClp: 0,
    configurado: true,
};

function resumoDe(eventos: EventoComparacao[]): ResumoComparacaoClp {
    const ia = eventos.filter((evento) => evento.origem === "IA");
    const clp = eventos.filter((evento) => evento.origem === "CLP");
    // Cada par uma vez (pelo lado do CLP); o número é o mesmo nas duas linhas.
    const diferencas = clp.flatMap((evento) => (evento.parId ? [evento.diferencaMin ?? 0] : []));

    return {
        ...VAZIO,
        alarmesClp: clp.length,
        anomaliasIa: ia.length,
        iaAntes: diferencas.filter((minutos) => minutos > 0).length,
        juntos: diferencas.filter((minutos) => minutos === 0).length,
        clpAntes: diferencas.filter((minutos) => minutos < 0).length,
        soIa: ia.filter((evento) => !evento.parId).length,
        soClp: clp.filter((evento) => !evento.parId).length,
    };
}

export async function responderFake(
    metodo: Metodo,
    url: string,
    _corpo: unknown,
    clienteDaTela: string
): Promise<Resposta<unknown>> {
    await esperar(ATRASO_MS);

    const endereco = new URL(url, "http://fake");
    const [raiz, clienteId = clienteDaTela] = endereco.pathname.split("/").filter(Boolean).map(decodeURIComponent);
    if (metodo !== "get" || raiz !== "comparacao-clp") {
        return { status: 404, data: { erro: "Rota não existe no modo de dados falsos." } };
    }

    if (clienteId.toUpperCase() === "VAZIO") {
        const corpo: ComparacaoClp = { resumo: { ...VAZIO, configurado: false }, eventos: [] };
        return { status: 200, data: corpo };
    }

    const inicio = new Date(endereco.searchParams.get("inicio") ?? "").getTime();
    const fim = new Date(endereco.searchParams.get("fim") ?? "").getTime();
    if (Number.isNaN(inicio) || Number.isNaN(fim)) {
        return { status: 400, data: { erro: "Informe o início e o fim do período." } };
    }
    if (fim <= inicio) return { status: 400, data: { erro: "O fim do período deve ser depois do início." } };
    if (fim > Date.now()) return { status: 400, data: { erro: "O fim do período não pode estar no futuro." } };
    if (fim - inicio > DIAS_MAXIMOS * 24 * 3_600_000) {
        return { status: 400, data: { erro: `O período pode ter no máximo ${DIAS_MAXIMOS} dias.` } };
    }

    const doCliente = (tag: string) => tag.replace("{cliente}", clienteId);
    const comNomes = EVENTOS.map((evento) =>
        evento.origem === "IA"
            ? { ...evento, tag: doCliente(evento.tag) }
            : { ...evento, tags: evento.tags.map(doCliente) }
    );
    const dentro = comNomes.filter((evento) => {
        const instante = new Date(evento.inicio).getTime();
        return inicio <= instante && instante < fim;
    });
    const ids = new Set(dentro.map((evento) => evento.id));
    // Par fora do período: o evento fica sem par.
    const eventos = dentro.map((evento) =>
        evento.parId && !ids.has(evento.parId) ? { ...evento, parId: null, diferencaMin: null } : evento
    );

    const corpo: ComparacaoClp = { resumo: resumoDe(eventos), eventos };
    return { status: 200, data: corpo };
}
