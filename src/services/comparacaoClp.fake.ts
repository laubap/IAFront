// Modo de dados falsos da tela IA × Alarmes do CLP (VITE_COMPARACAO_CLP_FAKE=1).
// Responde no lugar da IAApi, no navegador, com o corpo do contrato proposto. Nenhuma chamada sai daqui.
//
// Cenário: o teste de 02/12/2026, conferido (tags com o nome completo, montado com o cliente da tela: PK2.TAG23):
//   16:39  CLP código 18 "Falha de sensor (fora de faixa)" na TAG23 e IA na TAG23 (2500 mbar, sem limite do
//          CLP): par, no mesmo minuto (0);
//   17:11  IA na TAG23 (1253 mbar; o CLP alarma abaixo de 450);
//   17:35  CLP código 02 "Falha Bomba B-02" (TAG23, TAG28) e código 01 "Falha Bomba B-01" (TAG23, TAG27): os
//          dois são par da IA das 17:11, com a IA 24 min antes.
// pares em todos os eventos (a IA das 17:11 tem os dois alarmes). diferencaMin da IA: em relação ao primeiro
// alarme do CLP dos pares (o mais cedo); do CLP: a daquele par. O resumo conta cada anomalia uma vez só.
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
        id: "clp-18-1639",
        origem: "CLP",
        inicio: "2026-12-02T16:39:00",
        fim: null,
        codigo: 18,
        descricao: "Falha de sensor (fora de faixa)",
        tags: ["{cliente}.TAG23"],
        pares: ["ia-1639"],
        diferencaMin: 0,
    },
    {
        id: "ia-1639",
        origem: "IA",
        inicio: "2026-12-02T16:39:00",
        fim: null,
        anomaliaId: 127,
        tag: "{cliente}.TAG23",
        valor: 2500,
        unidade: "mbar",
        limiteClp: null,
        descricao: "Anomalia na TAG23 (teste de 02/12, 16:39).",
        pares: ["clp-18-1639"],
        diferencaMin: 0,
    },
    {
        id: "ia-1711",
        origem: "IA",
        inicio: "2026-12-02T17:11:00",
        fim: null,
        anomaliaId: 103,
        tag: "{cliente}.TAG23",
        valor: 1253,
        unidade: "mbar",
        limiteClp: { valor: 450, sentido: "abaixo" },
        descricao: "Anomalia na TAG23 (teste de 02/12, 17:11).",
        pares: ["clp-02-1735", "clp-01-1735"],
        diferencaMin: 24,
    },
    {
        id: "clp-02-1735",
        origem: "CLP",
        inicio: "2026-12-02T17:35:00",
        fim: null,
        codigo: 2,
        descricao: "Falha Bomba B-02",
        tags: ["{cliente}.TAG23", "{cliente}.TAG28"],
        pares: ["ia-1711"],
        diferencaMin: 24,
    },
    {
        id: "clp-01-1735",
        origem: "CLP",
        inicio: "2026-12-02T17:35:00",
        fim: null,
        codigo: 1,
        descricao: "Falha Bomba B-01",
        tags: ["{cliente}.TAG23", "{cliente}.TAG27"],
        pares: ["ia-1711"],
        diferencaMin: 24,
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

// Pares contados pela anomalia da IA, uma vez cada (mesmo sendo par de vários alarmes do CLP).
function resumoDe(eventos: EventoComparacao[]): ResumoComparacaoClp {
    const ia = eventos.filter((evento) => evento.origem === "IA");
    const clp = eventos.filter((evento) => evento.origem === "CLP");
    const diferencas = ia.flatMap((evento) => (evento.pares.length > 0 ? [evento.diferencaMin ?? 0] : []));

    return {
        ...VAZIO,
        alarmesClp: clp.length,
        anomaliasIa: ia.length,
        iaAntes: diferencas.filter((minutos) => minutos > 0).length,
        juntos: diferencas.filter((minutos) => minutos === 0).length,
        clpAntes: diferencas.filter((minutos) => minutos < 0).length,
        soIa: ia.filter((evento) => evento.pares.length === 0).length,
        soClp: clp.filter((evento) => evento.pares.length === 0).length,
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
    // Par fora do período sai dos pares; a diferença é refeita com os que ficaram (na IA, o alarme mais cedo).
    const porId = new Map(dentro.map((evento) => [evento.id, evento]));
    const minutos = (texto: string) => new Date(texto).getTime() / 60_000;
    const eventos = dentro.map((evento): EventoComparacao => {
        const pares = evento.pares.filter((id) => porId.has(id));
        const inicios = pares.map((id) => minutos(porId.get(id)!.inicio));
        const outro = evento.origem === "IA" ? Math.min(...inicios) : inicios[0];
        const diferencaMin =
            pares.length === 0
                ? null
                : evento.origem === "IA"
                  ? outro - minutos(evento.inicio)
                  : minutos(evento.inicio) - outro;
        return { ...evento, pares, diferencaMin: diferencaMin === 0 ? 0 : diferencaMin };
    });

    const corpo: ComparacaoClp = { resumo: resumoDe(eventos), eventos };
    return { status: 200, data: corpo };
}
