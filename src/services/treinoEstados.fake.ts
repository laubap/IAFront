// Modo de dados falsos dos estados do regime na prévia do treino (VITE_TREINO_ESTADOS_FAKE=1).
// CONTRATO_TELAS_DEMO §E: a IAApi separa o período pelos estados do regime da tag. A branch principal ainda não
// tem o campo; este módulo monta um exemplo do PK2 em cima da simulação que veio (da API ou do modo falso):
//   componentes  TAG42 (B-01) e TAG43 (B-02), mapa 2→2; *→0; TAG46 (set-point, bar × 100), mapa 380→380; *→450
//   estados      só B-01 a 4,5 bar · só B-02 a 4,5 bar · as duas a 4,5 bar · só B-01 a 3,8 bar ·
//                só B-02 a 3,8 bar (18 pontos: estado_poucas_amostras, mínimo 30)
//   ausente      as duas bombas a 3,8 bar (estado_ausente)
// Os minutos acompanham o tamanho do período; a faixa de cada estado sai da média e do desvio do candidato,
// para ficar na escala da tag. Prévia bloqueada ou sem candidato: null (como na API).

import type { AvisoEstadoRegime, EstadoRegimeTreino, EstadosRegime, SimulacaoPerfil } from "./treinoPerfil";

const MINIMO = 30;
const SEM_ESTADO = 8;
const PONTOS_POUCOS = 18;

interface EstadoFake {
    b01: number;
    b02: number;
    setPoint: number;
    // Parte do período (os grandes) ou pontos fixos (o de poucas amostras).
    parte?: number;
    pontos?: number;
    // Centro da faixa, em desvios do candidato.
    deslocamento: number;
    iqr: number;
}

const ESTADOS: EstadoFake[] = [
    { b01: 2, b02: 0, setPoint: 450, parte: 0.46, deslocamento: -0.3, iqr: 2 },
    { b01: 0, b02: 2, setPoint: 450, parte: 0.27, deslocamento: 0.4, iqr: 1 },
    { b01: 2, b02: 2, setPoint: 450, parte: 0.15, deslocamento: 1.2, iqr: 0 },
    { b01: 2, b02: 0, setPoint: 380, parte: 0.12, deslocamento: -1.1, iqr: 3 },
    { b01: 0, b02: 2, setPoint: 380, pontos: PONTOS_POUCOS, deslocamento: -0.8, iqr: 0 },
];

const AUSENTE = { b01: 2, b02: 2, setPoint: 380 };

function chave(e: { b01: number; b02: number; setPoint: number }): string {
    return `TAG42=${e.b01}|TAG43=${e.b02}|TAG46=${e.setPoint}`;
}

function minutosDoPeriodo(simulacao: SimulacaoPerfil): number {
    const minutos = (new Date(simulacao.fim).getTime() - new Date(simulacao.inicio).getTime()) / 60_000;
    return Number.isFinite(minutos) && minutos > 0 ? Math.round(minutos) : 24 * 60;
}

const arredondar = (valor: number) => Math.round(valor * 1000) / 1000;

export function estadosRegimeFake(simulacao: SimulacaoPerfil): EstadosRegime | null {
    const candidato = simulacao.candidato;
    if (simulacao.bloqueios.length > 0 || !candidato) return null;

    const media = candidato.media;
    const desvio = candidato.desvioPadrao > 0 ? candidato.desvioPadrao : Math.max(Math.abs(media) * 0.02, 0.1);
    const repartir = Math.max(minutosDoPeriodo(simulacao) - SEM_ESTADO - PONTOS_POUCOS, 0);

    const estados: EstadoRegimeTreino[] = ESTADOS.map((e) => {
        const pontos = e.pontos ?? Math.round(repartir * (e.parte ?? 0));
        const centro = media + e.deslocamento * desvio;
        const meia = 0.9 * desvio;
        const avisos: AvisoEstadoRegime[] =
            pontos < MINIMO
                ? [
                      {
                          codigo: "estado_poucas_amostras",
                          chave: chave(e),
                          mensagem:
                              `O estado ${chave(e)} tem ${pontos} pontos no período; a detecção exige ${MINIMO} ` +
                              "nas últimas 24 h para usar o regime.",
                          valor: pontos,
                          limite: MINIMO,
                      },
                  ]
                : [];

        return {
            chave: chave(e),
            pontos,
            minutos: pontos,
            p5: arredondar(centro - meia),
            mediana: arredondar(centro + 0.05 * desvio),
            p95: arredondar(centro + meia),
            pontosRemovidosIqr: pontos < 10 ? null : e.iqr,
            avisos,
        };
    }).sort((a, b) => b.pontos - a.pontos);

    return {
        componentes: ["TAG42", "TAG43", "TAG46"],
        minimoAmostrasPorRegime: MINIMO,
        pontosSemEstado: SEM_ESTADO,
        estados,
        avisos: [
            {
                codigo: "estado_ausente",
                chave: chave(AUSENTE),
                mensagem:
                    `O estado ${chave(AUSENTE)} não aparece no período. Se ele acontecer na operação, este treino ` +
                    "não tem referência para ele.",
                valor: 0,
                limite: MINIMO,
            },
        ],
        erro: null,
    };
}
