import { corSerie, raio, severidade, superficie, texto } from "../../../theme/theme";

// Cores da tela Treino do perfil (tema escuro do app). Cor só com significado:
// verde = ok, amarelo = atenção, vermelho = erro; índigo = passo atual e ação principal.
export const COR = {
    fundoBloco: superficie.card,
    fundoBlocoAtual: superficie.elevada,
    borda: superficie.borda,
    bordaAtual: "rgba(139, 144, 240, 0.55)",
    textoApagado: texto.apagado,
    linhaSerie: corSerie.medido,
    faixaHoje: texto.secundario,
    faixaNova: severidade.baixa.cor,
};

export const RAIO = `${raio.card}px`;
