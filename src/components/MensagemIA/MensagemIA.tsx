import { Box, Typography } from "@mui/material";
import BuildIcon from "@mui/icons-material/Build";

import { textoComTagsCurtas } from "../../utils/nomeTag";

// Mensagem da IA (campo Mensagem da IAApi), inteira e com quebra de linha.
// Quando uma regra confirma (BACKLOG 43.G1 da IAApi), a mensagem é
// "{descrição da tag}: {frase da regra} Ações recomendadas: a; b." — as ações vão num bloco
// separado, uma por linha. Sem "Ações recomendadas:", mostra o texto como veio.
// Nomes de tag do cliente aparecem curtos ("PK2.TAG25" → "TAG25"), como no resto da tela.

const MARCA = "Ações recomendadas:";

function separarMensagem(mensagem: string): { texto: string; acoes: string[] } {
    const posicao = mensagem.lastIndexOf(MARCA);
    if (posicao < 0) return { texto: mensagem.trim(), acoes: [] };

    const acoes = mensagem
        .slice(posicao + MARCA.length)
        .trim()
        .replace(/\.$/, "")
        .split(";")
        .map((acao) => acao.trim())
        .filter(Boolean);

    if (acoes.length === 0) return { texto: mensagem.trim(), acoes: [] };
    return { texto: mensagem.slice(0, posicao).trim(), acoes };
}

// Texto longo (nomes de tag, números) quebra em qualquer ponto em vez de sair da caixa.
const quebrar = { whiteSpace: "pre-line", overflowWrap: "anywhere" } as const;

function MensagemIA({ mensagem, clienteId }: { mensagem: string | null | undefined; clienteId: string }) {
    const { texto, acoes } = separarMensagem(textoComTagsCurtas(mensagem ?? "", clienteId));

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
