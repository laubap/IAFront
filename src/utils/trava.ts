// Trava de gravação: ações que gravam ficam desabilitadas sem a variável de liberação (VITE_PERMITIR_GRAVAR_...).
// Na tela, só a frase simples; o motivo e o nome da variável ficam na dica do mouse.

export interface Trava {
    // "Cadastro desativado neste computador"
    texto: string;
    dica: string;
}

// oQue: "Cadastro"; motivo: por que é travado ("Cadastrar coloca a tag em monitoramento.").
export function criarTrava(oQue: string, motivo: string, variavel: string): Trava {
    return {
        texto: `${oQue} desativado neste computador`,
        dica: `${motivo} Para liberar, ligue ${variavel}=1 no .env.local e reinicie o IAFront.`,
    };
}
