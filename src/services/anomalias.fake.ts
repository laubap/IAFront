// Modo de dados falsos das Anomalias (VITE_ANOMALIAS_FAKE=1).
// Responde no lugar da IAApi, no navegador, com o contrato de GET /api/anomalias (todas as leituras
// gravadas, normais inclusive, da mais recente para a mais antiga; ?clienteId= filtra),
// GET /api/anomalias/{id}/feedback e GET /api/tags/historico/{cliente}/{tag}?horas=.
// Nenhuma chamada sai daqui. Só é carregado com a variável ligada.
//
// Horários relativos a "agora" (minuto cheio), para a lista parecer ao vivo. Cenários do cliente da tela
// (ex.: PK2), uma leitura por minuto:
//   TAG42  regra de estado (Bomba B-01 em Falha, mensagem G1 com ações):
//          falha curta há 150–147 min (4 leituras) e falha de 20 min, há 35–15 min (21 leituras);
//          normal no resto da última hora
//   TAG25  relação entre tags fora do normal: há 12–9 min e há 5–3 min (normal entre elas, 3 min), desvio
//          crescendo de 3.1 a 3.8; normal antes e depois (em andamento para o intervalo padrão de 5 min)
//   TAG30  uma leitura anômala do perfil (mensagem antiga, sem ações), há 40 min e outra há 8 h
//          (some em "6 h")
//   TAG42  também uma falha de ontem, há 26 h (5 leituras; só aparece em "7 dias")
// Outros clientes (só aparecem sem ?clienteId=): PK7.TAG7 anômala há 25–10 min; PK29.TAG1 há 8–6 min
// (PK29 começa com "PK2": não pode entrar no PK2).
// Feedback: nenhum registrado. ?desde= (hora local, sem fuso) filtra como a IAApi (>=).
// GET /api/notificacoes (sino): o mesmo contrato da IAApi (todos os clientes, até 10, o mais recente
// primeiro), mas com um aviso por episódio (a leitura mais recente de cada um) em vez das 10 últimas
// leituras, para o sino ter avisos antigos também (TAG30 de 8 h atrás, TAG42 de 26 h atrás).

import type { Metodo, Resposta } from "./treinoPerfil";
import type { AnomaliaRegistrada, NotificacaoAnomalia, PontoHistorico } from "./anomalias";
import { agruparEpisodios } from "../utils/episodiosAnomalia";

const ATRASO_MS = 400;
const MINUTO = 60_000;

function esperar(ms: number) {
    return new Promise((resolve) => setTimeout(resolve, ms));
}

function agoraNoMinuto(): number {
    const agora = new Date();
    agora.setSeconds(0, 0);
    return agora.getTime();
}

// Como a IAApi devolve DataDeteccao: hora local, sem fuso ("2026-11-27T15:24:00").
function dataLocal(instante: number): string {
    const d = new Date(instante);
    const dois = (n: number) => String(n).padStart(2, "0");
    return `${d.getFullYear()}-${dois(d.getMonth() + 1)}-${dois(d.getDate())}T${dois(d.getHours())}:${dois(d.getMinutes())}:00`;
}

const entre = (minutos: number, de: number, ate: number) => minutos <= de && minutos >= ate;

const ACOES_BOMBA = "Verificar o painel da bomba B-01; Conferir a proteção térmica do motor; Avisar a manutenção";
const ACOES_VAZAO = "Conferir o medidor de vazão de saída; Ver se as bombas B-01 e B-02 estão no estado esperado";

const normal = (descricao: string) =>
    `${descricao} está operando dentro do comportamento esperado. Nenhuma ação imediata é necessária.`;

type Leitura = Omit<AnomaliaRegistrada, "id" | "dataDeteccao" | "feedbackSemelhante"> & { minutosAtras: number };

function leituras(clienteDaTela: string): Leitura[] {
    const c = clienteDaTela;
    const lista: Leitura[] = [];
    const base = {
        tipoTag: "perfil-comportamental",
        criticidade: "alto",
        tendenciaRisco: "estável",
    };

    // TAG42: estado da Bomba B-01.
    for (let m = 150; m >= 0; m--) {
        const falha = entre(m, 150, 147) || entre(m, 35, 15);
        if (!falha && m > 60) continue;
        lista.push({
            ...base,
            minutosAtras: m,
            clienteId: c,
            tagName: `${c}.TAG42`,
            valor: falha ? 4 : 2,
            score: falha ? 4.2 : 0.3,
            ehAnomalia: falha,
            mensagem: falha
                ? `Estado da bomba B-01: Bomba B-01 em Falha (estado 4). Ações recomendadas: ${ACOES_BOMBA}.`
                : normal("Estado da bomba B-01"),
            riscoProcesso: falha ? 8.5 : 0.5,
            classificacaoRisco: falha ? "alto" : "baixo",
            tendenciaValor: "estável",
        });
    }

    // TAG25: relação entre tags.
    for (let m = 30; m >= 0; m--) {
        const fora = entre(m, 12, 9) || entre(m, 5, 3);
        const desvio = (3.1 + ((12 - m) * 0.7) / 9).toFixed(1);
        lista.push({
            ...base,
            minutosAtras: m,
            clienteId: c,
            tagName: `${c}.TAG25`,
            valor: fora ? Number((21.9 - (12 - m) * 0.05).toFixed(1)) : 25.4,
            score: fora ? 3.6 : 0.6,
            ehAnomalia: fora,
            mensagem: fora
                ? `Vazão de recalque: Relação "TAG25 · só B-01" (Bomba B-01) fora do normal: ${c}.TAG25 ficou em ` +
                  `média ${desvio} abaixo do previsto por ${c}.TAG33, ${c}.TAG24 nos últimos 15 min, em 5 ` +
                  "avaliação(ões) seguida(s) (tolerância ±2.5, janela de 15 min, 5 avaliação(ões) seguida(s)). " +
                  "Possível erro de medição de uma das tags ou mudança no processo. " +
                  `Ações recomendadas: ${ACOES_VAZAO}.`
                : normal("Vazão de recalque"),
            riscoProcesso: fora ? 6.1 : 0.4,
            classificacaoRisco: fora ? "medio" : "baixo",
            tendenciaValor: fora ? "caindo" : "estável",
        });
    }

    // TAG42: falha de ontem (há 26 h).
    for (let m = 1560; m >= 1556; m--) {
        lista.push({
            ...base,
            minutosAtras: m,
            clienteId: c,
            tagName: `${c}.TAG42`,
            valor: 4,
            score: 4.2,
            ehAnomalia: true,
            mensagem: `Estado da bomba B-01: Bomba B-01 em Falha (estado 4). Ações recomendadas: ${ACOES_BOMBA}.`,
            riscoProcesso: 8.5,
            classificacaoRisco: "alto",
            tendenciaValor: "estável",
        });
    }

    // TAG30: anomalia do perfil (sem regra), mensagem de antes do G1; há 8 h e há 40 min.
    for (const m of [480, 40]) lista.push({
        ...base,
        minutosAtras: m,
        clienteId: c,
        tagName: `${c}.TAG30`,
        valor: 87.2,
        score: 3.4,
        ehAnomalia: true,
        mensagem:
            "Pressão de descarga apresentou comportamento fora do padrão esperado. Risco: Média. " +
            "Recomenda-se verificar a condição operacional da tag.",
        riscoProcesso: 4.2,
        classificacaoRisco: "medio",
        tendenciaValor: "subindo",
    });

    // Outros clientes.
    for (let m = 25; m >= 10; m--) {
        lista.push({
            ...base,
            minutosAtras: m,
            clienteId: "PK7",
            tagName: "PK7.TAG7",
            valor: 131.5,
            score: 4.8,
            ehAnomalia: true,
            mensagem:
                "PK7.TAG7 apresentou comportamento fora do padrão esperado. Risco: Alta. " +
                "Recomenda-se verificar a condição operacional da tag.",
            riscoProcesso: 7.9,
            classificacaoRisco: "alto",
            tendenciaValor: "subindo",
        });
    }
    for (let m = 8; m >= 6; m--) {
        lista.push({
            ...base,
            minutosAtras: m,
            clienteId: "PK29",
            tagName: "PK29.TAG1",
            valor: 0,
            score: 3.9,
            ehAnomalia: true,
            mensagem: "Temperatura do forno: Leitura 0 no mínimo da escala cadastrada (0 a 900): indica falha do instrumento ou do sinal.",
            riscoProcesso: 5,
            classificacaoRisco: "alto",
            tendenciaValor: "caindo",
        });
    }

    return lista;
}

function anomalias(clienteDaTela: string, clienteFiltro: string | null, desde: string | null): AnomaliaRegistrada[] {
    const agora = agoraNoMinuto();

    // Ids na ordem em que a IAApi gravaria (a mais antiga primeiro).
    const todas = leituras(clienteDaTela)
        .sort((a, b) => b.minutosAtras - a.minutosAtras)
        .map(({ minutosAtras, ...leitura }, indice) => ({
            ...leitura,
            id: 9000 + indice,
            dataDeteccao: dataLocal(agora - minutosAtras * MINUTO),
            feedbackSemelhante: null,
        }));

    return todas
        .filter((a) => !clienteFiltro || a.clienteId.toUpperCase() === clienteFiltro.toUpperCase())
        .filter((a) => !desde || new Date(a.dataDeteccao).getTime() >= new Date(desde).getTime())
        .sort((a, b) => b.dataDeteccao.localeCompare(a.dataDeteccao) || b.id - a.id);
}

// Mesmo filtro da IAApi (anomalia ou risco alto/crítico); uma por episódio, até 10.
function notificacoes(clienteDaTela: string): NotificacaoAnomalia[] {
    const avisaveis = anomalias(clienteDaTela, null, null).filter((a) => {
        const risco = a.classificacaoRisco?.toLowerCase();
        return a.ehAnomalia || risco === "alto" || risco === "critico" || risco === "crítico";
    });

    return agruparEpisodios(avisaveis)
        .slice(0, 10)
        .map(({ maisRecente: a }) => ({
            id: a.id,
            titulo: a.ehAnomalia ? "Anomalia detectada" : "Risco elevado",
            mensagem: a.mensagem,
            tagName: a.tagName,
            valor: a.valor,
            score: a.score,
            risco: a.classificacaoRisco,
            data: a.dataDeteccao,
        }));
}

// Um ponto por minuto nas últimas `horas` (no máximo 6), coerente com as leituras acima.
function historico(tagName: string, horas: number): PontoHistorico[] {
    const agora = agoraNoMinuto();
    const sufixo = tagName.split(".").pop()?.toUpperCase();
    const minutos = Math.min(Math.max(horas, 1), 6) * 60;
    const pontos: PontoHistorico[] = [];

    for (let m = minutos; m >= 0; m--) {
        const onda = Math.sin(m / 7) * 0.6 + Math.sin(m / 2.3) * 0.25;
        let valor: number;
        if (sufixo === "TAG42") valor = entre(m, 150, 147) || entre(m, 35, 15) ? 4 : 2;
        else if (sufixo === "TAG25") valor = entre(m, 12, 9) || entre(m, 5, 3) ? 21.9 - (12 - m) * 0.05 + onda * 0.3 : 25.4 + onda;
        else if (sufixo === "TAG30") valor = m === 40 ? 87.2 : 62 + onda * 3;
        else valor = 50 + onda * 4;
        pontos.push({ dataHora: dataLocal(agora - m * MINUTO), valor: Number(valor.toFixed(2)) });
    }

    return pontos;
}

export async function responderFake(
    metodo: Metodo,
    url: string,
    _corpo: unknown,
    clienteDaTela: string
): Promise<Resposta<unknown>> {
    await esperar(ATRASO_MS);

    const endereco = new URL(url, "http://modo-falso");
    const partes = endereco.pathname.split("/").filter(Boolean).map(decodeURIComponent);
    // O cliente dos cenários: o da tela, se veio; senão o do .env (como a lista sem filtro).
    const cliente = clienteDaTela || import.meta.env.VITE_CLIENTE_ID?.trim() || "PK7";

    if (metodo === "get" && partes.length === 1 && partes[0] === "anomalias") {
        const { searchParams } = endereco;
        return { status: 200, data: anomalias(cliente, searchParams.get("clienteId"), searchParams.get("desde")) };
    }

    if (metodo === "get" && partes.length === 1 && partes[0] === "notificacoes") {
        return { status: 200, data: notificacoes(cliente) };
    }

    if (metodo === "get" && partes.length === 3 && partes[0] === "anomalias" && partes[2] === "feedback") {
        return { status: 200, data: [] };
    }

    if (metodo === "get" && partes.length === 4 && partes[0] === "tags" && partes[1] === "historico") {
        const horas = Number(endereco.searchParams.get("horas") ?? 6) || 6;
        return { status: 200, data: { tagName: partes[3], historico: historico(partes[3], horas) } };
    }

    return { status: 404, data: { erro: `Modo falso: rota não simulada (${metodo.toUpperCase()} ${url}).` } };
}
