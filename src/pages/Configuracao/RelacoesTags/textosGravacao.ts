import { criarTrava } from "../../../utils/trava";

// Textos de aplicar, voltar, ativar e desativar na tela Relações entre tags.

// Por que as ações que gravam estão desabilitadas sem VITE_PERMITIR_GRAVAR_RELACAO=1.
export const TRAVA_RELACAO = criarTrava(
    "Ajuste das relações",
    "Muda a detecção de verdade.",
    "VITE_PERMITIR_GRAVAR_RELACAO"
);

// Ajuda (?) dos passos e das ações.
export const AJUDA_GRAVACAO = {
    aplicar:
        "Grava a conta e já liga a relação. Pode ser desfeito com \"Voltar ao anterior\" ou \"Desativar\".",
    voltar: "Volta à versão anterior desta relação. Usar de novo desfaz a volta.",
    ativacao: "Desativada, a relação fica guardada, mas a IA não a usa. Ativar volta a usar.",
};

export const FRASE_APLICAR_LIGA = "Aplicar já liga a relação.";

export const TEXTOS_APLICAR_RELACAO = {
    botao: "Aplicar esta relação",
    tituloConfirmar: "Aplicar a relação?",
    tituloMudou: "A relação mudou. Recarregue e tente de novo.",
    textoMudou:
        "A relação foi alterada depois da prévia (outra aplicação, um \"voltar ao anterior\", ativar ou " +
        "desativar). Nada foi aplicado. Recarregue para ver a relação de hoje e uma prévia nova.",
};

export const TEXTOS_VOLTAR_RELACAO = {
    semAnteriorBotao:
        "Não há versão anterior guardada para esta relação. Para tirá-la de uso, use \"Desativar\".",
    voltou: (hora: string) =>
        `Versão anterior restaurada em ${hora}. A detecção passa a usá-la a partir da próxima avaliação. ` +
        'Para desfazer, use "Voltar ao anterior" de novo.',
    tituloMudou: "A relação mudou. Recarregue e tente de novo.",
    textoMudou: "A relação foi alterada depois que esta tela a leu. Nada foi alterado agora.",
    semAnterior: "Não há versão anterior para voltar nesta relação. Nada foi alterado.",
    tituloDialogo: "Voltar à versão anterior da relação?",
    desfazerDialogo: 'Dá para desfazer: usar "Voltar ao anterior" de novo traz de volta a versão de hoje.',
};

// Origem da versão guardada (TagsRelacoesVersoesIa.Origem) em português simples.
export function origemEmTexto(origem: string): string {
    const textos: Record<string, string> = {
        calibracao: "calibração",
        restauracao: "volta ao anterior",
        ativacao: "ativação",
        desativacao: "desativação",
    };
    return textos[origem] ?? origem;
}
