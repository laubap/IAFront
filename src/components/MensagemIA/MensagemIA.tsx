import { Box, Typography } from "@mui/material";
import BuildIcon from "@mui/icons-material/Build";

import { separarMensagem } from "../../utils/mensagemIA";
import { textoComTagsCurtas } from "../../utils/nomeTag";

// Mensagem da IA (campo Mensagem da IAApi), inteira e com quebra de linha.
// Quando uma regra confirma (BACKLOG 43.G1 da IAApi), a mensagem é
// "{descrição da tag}: {frase da regra} Ações recomendadas: a; b." — as ações vão num bloco
// separado, uma por linha. Sem "Ações recomendadas:", mostra o texto como veio.
// Nomes de tag do cliente aparecem curtos ("PK2.TAG25" → "TAG25"), como no resto da tela.

// Texto longo (nomes de tag, números) quebra em qualquer ponto em vez de sair da caixa.
const quebrar = { whiteSpace: "pre-line", overflowWrap: "anywhere" } as const;

interface MensagemIAProps {
    mensagem: string | null | undefined;
    clienteId: string;
    // Só a caixa "Ações recomendadas" (nada, se a mensagem não traz ações). Para o diagnóstico com o Detalhe
    // técnico, cuja mensagem própria não leva as ações (contrato: "sem ações recomendadas").
    somenteAcoes?: boolean;
}

function MensagemIA({ mensagem, clienteId, somenteAcoes = false }: MensagemIAProps) {
    const { texto: textoCompleto, acoes } = separarMensagem(textoComTagsCurtas(mensagem ?? "", clienteId));
    const texto = somenteAcoes ? "" : textoCompleto;

    if (somenteAcoes && acoes.length === 0) return null;

    if (!texto && acoes.length === 0) {
        return <Typography color="text.secondary">Sem mensagem da IA.</Typography>;
    }

    return (
        <Box>
            {texto && (
                <Typography color="text.secondary" sx={quebrar}>
                    {texto}
                </Typography>
            )}

            {acoes.length > 0 && (
                <Box
                    sx={{
                        mt: texto ? 1.5 : 0,
                        p: 1.5,
                        borderLeft: "3px solid",
                        borderColor: "warning.main",
                        backgroundColor: "rgba(245, 158, 11, 0.08)",
                        borderRadius: 1,
                    }}
                >
                    <Typography
                        sx={{ display: "flex", alignItems: "center", gap: 0.75, fontWeight: 600, color: "text.primary", mb: 0.5 }}
                    >
                        <BuildIcon sx={{ fontSize: 16, color: "warning.main" }} />
                        Ações recomendadas
                    </Typography>
                    <Box component="ul" sx={{ m: 0, pl: 2.5 }}>
                        {acoes.map((acao, indice) => (
                            <Typography key={indice} component="li" variant="body2" color="text.secondary" sx={quebrar}>
                                {acao}
                            </Typography>
                        ))}
                    </Box>
                </Box>
            )}
        </Box>
    );
}

export default MensagemIA;
