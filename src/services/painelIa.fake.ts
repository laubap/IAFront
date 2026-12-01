// Modo de dados falsos do painel Configuração da IA (VITE_PAINEL_IA_FAKE=1).
// Responde no lugar da IAApi, no navegador, com o contrato de Docs/CONTRATO_TELAS_DEMO.md (parte B): os itens do
// exemplo e os detectores que ele não detalha. Números ilustrativos, não são os da IAApi. Nenhuma chamada sai
// daqui. Só é carregado com a variável ligada.
// Cliente VAZIO (VITE_CLIENTE_ID=VAZIO): sem tag cadastrada (contagens em zero).

import type { DetectorIa, PainelIa, ParametroIa } from "./painelIa";
import type { Metodo, Resposta } from "./treinoPerfil";
import { textoLocal } from "./treinoPerfil";

const ATRASO_MS = 500;

function esperar(ms: number) {
    return new Promise((resolve) => setTimeout(resolve, ms));
}

function parametro(
    id: string,
    nome: string,
    tipo: "limite" | "janela" | "chave",
    valor: number | boolean,
    unidade: string,
    descricao: string
): ParametroIa {
    const texto =
        typeof valor === "boolean" ? (valor ? "Sim" : "Não") : `${valor.toLocaleString("pt-BR")} ${unidade}`.trim();
    return { id, nome, tipo, valor, unidade, texto, descricao };
}

function media(id: string, nome: string, percentual: number, descricao: string, parametros: ParametroIa[]): DetectorIa {
    return {
        id,
        nome,
        grupo: "media",
        ligado: true,
        motivoDesligado: null,
        descricao,
        peso: percentual / 100,
        pesoPercentual: percentual,
        tagsComRegra: null,
        parametros,
    };
}

function regra(
    id: string,
    nome: string,
    tagsComRegra: number | null,
    descricao: string,
    parametros: ParametroIa[]
): DetectorIa {
    return {
        id,
        nome,
        grupo: "regra",
        ligado: true,
        motivoDesligado: null,
        descricao,
        peso: null,
        pesoPercentual: null,
        tagsComRegra,
        parametros,
    };
}

function painel(clienteId: string): PainelIa {
    const vazio = clienteId.toUpperCase() === "VAZIO";
    const n = (quantidade: number) => (vazio ? 0 : quantidade);

    const detectores: DetectorIa[] = [
        media("zScore", "Z-Score", 15, "Mede quanto a leitura se afasta da média normal da tag.", [
            parametro("zScoreThreshold", "Limite", "limite", 3, "desvios", "A partir desta distância da média, o detector aponta anomalia."),
        ]),
        media("mad", "MAD", 15, "Como o Z-Score, mas usa a mediana: picos isolados atrapalham menos.", [
            parametro("madThreshold", "Limite", "limite", 3.5, "desvios", "A partir desta distância da mediana, o detector aponta anomalia."),
        ]),
        media("ewma", "EWMA", 10, "Percebe mudanças lentas, dando mais peso às leituras recentes.", [
            parametro("ewmaThreshold", "Limite", "limite", 3, "desvios", "A partir deste afastamento da média recente, o detector aponta anomalia."),
        ]),
        media("rateOfChange", "Taxa de variação", 15, "Percebe quando o sinal muda mais rápido que o normal dele.", [
            parametro("rateThreshold", "Limite", "limite", 4, "desvios", "Variação entre leituras acima deste limite aponta anomalia."),
        ]),
        media("persistence", "Persistência", 10, "Percebe várias leituras seguidas fora do normal.", [
            parametro("persistenceWindow", "Leituras seguidas", "janela", 5, "leituras", "Quantas leituras seguidas fora do normal são precisas."),
        ]),
        media("levelShift", "Mudança de patamar", 10, "Percebe quando o sinal muda de nível e fica no nível novo.", [
            parametro("levelShiftPreviousWindow", "Janela anterior", "janela", 20, "leituras", "Leituras usadas como referência do nível antigo."),
            parametro("levelShiftRecentWindow", "Janela recente", "janela", 10, "leituras", "Leituras usadas para medir o nível novo."),
        ]),
        {
            ...media("isolationForest", "Isolation Forest", 25, "Modelo que aprende o conjunto de leituras normais. Só participa nas tags com modelo treinado.", []),
            ligado: false,
            motivoDesligado: "sem_modelo_treinado",
            tagsComRegra: 0,
        },
        regra("valorCongelado", "Valor congelado", null, "Percebe o valor que para de mudar por tempo demais.", [
            parametro("minimoMinutosPadrao", "Tempo parado", "janela", 10, "min", "Minutos com o mesmo valor para confirmar, se a tag não tiver o seu."),
        ]),
        regra("contadorVida", "Contador de vida", n(1), "Percebe quando o contador do equipamento para de subir ou sobe fora do ritmo.", [
            parametro("toleranciaContador", "Tolerância", "limite", 10, "%", "Quanto o avanço por minuto pode fugir do esperado."),
            parametro("janelaContador", "Janela", "janela", 3, "min", "Minutos usados para medir o avanço."),
        ]),
        regra("estadoEquipamento", "Estado do equipamento", n(3), "Avisa quando o equipamento entra num estado de alerta, como Falha.", []),
        regra("faixaValida", "Faixa válida", n(12), "Avisa quando a leitura sai da escala do instrumento: indica falha do sensor ou do sinal.", []),
        {
            ...regra("balancoMassa", "Balanço de massa", n(1), "Compara o nível do reservatório com o que entra e o que sai.", [
                parametro("janelaBalanco", "Janela", "janela", 10, "min", "Minutos usados para comparar o nível com as vazões."),
            ]),
            ligado: false,
            motivoDesligado: "chave_desligada",
        },
        regra("relacaoTags", "Relação entre tags", n(3), "Calcula o valor esperado da tag a partir de outras e compara com o medido.", [
            parametro("janelaMinutosPadrao", "Janela", "janela", 10, "min", "O desvio é a média destes minutos."),
            parametro("persistenciaMinutosPadrao", "Confirmações", "janela", 3, "avaliações", "Avaliações seguidas fora da tolerância para confirmar."),
        ]),
    ];

    return {
        clienteId,
        geradoEm: textoLocal(new Date()),
        resumo: {
            tagsMonitoradas: n(24),
            tagsComPerfil: n(22),
            tagsComRegime: n(8),
            tagsSomenteRegras: n(4),
            relacoesAtivas: n(3),
            detectoresLigados: detectores.filter((detector) => detector.ligado).length,
            detectoresTotal: detectores.length,
        },
        chaves: [
            {
                id: "historicoCausal",
                nome: "Histórico causal",
                ligada: true,
                descricao: "A IA compara cada leitura só com o que veio antes dela.",
            },
            {
                id: "regimeCombinado",
                nome: "Regime combinado",
                ligada: true,
                descricao:
                    "O normal pode depender de mais de um equipamento ao mesmo tempo (por exemplo, B-01 ligada e B-02 parada).",
            },
        ],
        detectores,
        decisao: [
            {
                ...parametro("ensembleThreshold", "Nota para anomalia", "limite", 60, "de 100", ""),
                descricao:
                    "A média ponderada dos detectores do grupo média precisa chegar a esta nota. Detector que não se " +
                    "aplica à tag sai da conta e o peso dele é redistribuído.",
            },
            {
                ...parametro("regraConfirma", "Regra confirma sozinha", "chave", true, "", ""),
                descricao: "Um detector do grupo regra que confirma já é anomalia, com nota 100, mesmo com a média baixa.",
            },
            parametro("horasHistorico", "Histórico usado", "janela", 24, "h", "Quanto do passado é buscado a cada leitura."),
            parametro("intervaloMonitor", "Intervalo de análise", "janela", 1, "min", "Pausa entre uma rodada de análise e a próxima."),
        ],
    };
}

export async function responderFake(metodo: Metodo, url: string): Promise<Resposta<unknown>> {
    await esperar(ATRASO_MS);

    const partes = new URL(url, "http://modo-falso").pathname.split("/").filter(Boolean).map(decodeURIComponent);
    if (metodo === "get" && partes.length === 3 && partes[0] === "configuracao-ia" && partes[2] === "painel") {
        return { status: 200, data: painel(partes[1]) };
    }
    return { status: 404, data: { erro: `Modo falso: rota não simulada (${metodo.toUpperCase()} ${url}).`, motivo: "fake" } };
}
