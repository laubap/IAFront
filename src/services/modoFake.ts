import { anomaliasModoFake } from "./anomalias";
import { cadastroTagModoFake } from "./cadastroTag";
import { comparacaoClpModoFake } from "./comparacaoClp";
import { detalheTecnicoModoFake } from "./detalheTecnico";
import { painelIaModoFake } from "./painelIa";
import { importacaoTecnicaModoFake } from "./importacaoTecnica";
import { regrasTagsModoFake } from "./regrasTags";
import {
    apagarRelacaoModoFake,
    relacoesTagsModoFake,
    statusRelacoesModoFake,
    sugerirTauModoFake,
} from "./relacoesTags";
import { treinoEstadosModoFake, treinoPerfilModoFake } from "./treinoPerfil";

// Algum modo de dados falsos ligado (VITE_TREINO_PERFIL_FAKE, VITE_RELACOES_TAGS_FAKE, VITE_REGRAS_TAGS_FAKE,
// VITE_ANOMALIAS_FAKE, VITE_CADASTRO_TAG_FAKE, VITE_IMPORTACAO_TECNICA_FAKE,
// VITE_PAINEL_IA_FAKE, VITE_DETALHE_TECNICO_FAKE, VITE_COMPARACAO_CLP_FAKE, VITE_SUGERIR_TAU_FAKE,
// VITE_STATUS_RELACOES_FAKE, VITE_TREINO_ESTADOS_FAKE,
// VITE_APAGAR_RELACAO_FAKE): a faixa "Dados de exemplo" fica fixa no topo de todas as telas (Header).
export const algumModoFake =
    treinoPerfilModoFake ||
    relacoesTagsModoFake ||
    regrasTagsModoFake ||
    anomaliasModoFake ||
    cadastroTagModoFake ||
    importacaoTecnicaModoFake ||
    painelIaModoFake ||
    detalheTecnicoModoFake ||
    comparacaoClpModoFake ||
    sugerirTauModoFake ||
    statusRelacoesModoFake ||
    treinoEstadosModoFake ||
    apagarRelacaoModoFake;

// Altura da barra fixa do topo (Header): a barra de 72 px, mais a faixa quando aparece. O layout e quem rola
// até um elemento descontam essa altura.
export const ALTURA_FAIXA_EXEMPLO_PX = 32;
export const ALTURA_TOPO_PX = 72 + (algumModoFake ? ALTURA_FAIXA_EXEMPLO_PX : 0);
