import type { CandidatoRelacao, RelacaoTagResumo, SimulacaoRelacao } from "../../../services/relacoesTags";

// O que a coluna guiada está fazendo. Recalibrar mantém a tag; duplicar cria outra relação.
export type Modo =
    | { tipo: "nova" }
    | { tipo: "recalibrar"; relacao: RelacaoTagResumo }
    | { tipo: "duplicar"; relacao: RelacaoTagResumo };

// Passo atual: 0 = tag prevista e nome, 1 = entradas e condição, 2 = período, 3 = prévia,
// 4 = aplicar, 5 = tudo feito (aplicada).
export type Etapa = 0 | 1 | 2 | 3 | 4 | 5;

// Prévia sem bloqueios (candidato preenchido).
export type PreviaPronta = SimulacaoRelacao & { candidato: CandidatoRelacao };
