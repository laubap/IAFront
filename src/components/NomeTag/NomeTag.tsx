import { Box, Chip, Tooltip, Typography } from "@mui/material";
import type { ChipProps } from "@mui/material";

import { useCliente } from "../../contexts/ClienteContext";
import { descricaoComUnidade, descricaoParaMostrar, tagCurta } from "../../utils/nomeTag";

// Nome de tag na tela: curto, com a descrição e a unidade do catálogo quando existirem
// ("TAG32 · Pressão de recalque (bar)"); sem elas, só o código. A dica do mouse traz o nome completo
// ("PK2.TAG32") e a descrição inteira. Padrão do IAFront (ver utils/nomeTag). Só mostra; não muda o que
// vai para a API.

interface NomeTagProps {
    tag: string;
    // Só o código (a descrição já está ao lado).
    semDescricao?: boolean;
    // Nome completo em vez do curto (telas com tags de vários clientes).
    completo?: boolean;
    // Código em negrito numa linha e a descrição embaixo (tabelas). Mesmo texto, só empilhado.
    duasLinhas?: boolean;
}

function NomeTag({ tag, semDescricao = false, completo = false, duasLinhas = false }: NomeTagProps) {
    const { dadosDaTag } = useCliente();
    const nome = tag.trim();
    const codigo = completo ? nome : tagCurta(nome);
    const dados = dadosDaTag(nome);
    const descricao = semDescricao ? "" : descricaoParaMostrar(dados);
    const dica = [nome, descricaoComUnidade(dados)].filter(Boolean).join(" · ");
    if (dica === codigo) return <>{codigo}</>;

    if (duasLinhas) {
        return (
            <Tooltip title={dica}>
                <Box component="span" sx={{ display: "block" }}>
                    <Box component="span" sx={{ display: "block", fontWeight: 700 }}>
                        {codigo}
                    </Box>
                    {descricao && (
                        <Box
                            component="span"
                            sx={{ display: "block", fontWeight: 400, fontSize: 12, color: "text.secondary" }}
                        >
                            {descricao}
                        </Box>
                    )}
                </Box>
            </Tooltip>
        );
    }

    return (
        <Tooltip title={dica}>
            <Box component="span">
                {codigo}
                {descricao && (
                    <Box component="span" sx={{ fontWeight: 400, opacity: 0.85 }}>
                        {" "}
                        · {descricao}
                    </Box>
                )}
            </Box>
        </Tooltip>
    );
}

// O mesmo, como Chip (entradas das relações). Texto longo quebra em vez de ser cortado. Os demais props
// vão para o Chip.
export function ChipNomeTag({ tag, ...props }: { tag: string } & Omit<ChipProps, "label" | "sx">) {
    const { dadosDaTag } = useCliente();
    const nome = tag.trim();
    const dados = dadosDaTag(nome);
    const rotulo = [tagCurta(nome), descricaoParaMostrar(dados)].filter(Boolean).join(" · ");

    return (
        <Tooltip title={[nome, descricaoComUnidade(dados)].filter(Boolean).join(" · ")}>
            <Chip
                {...props}
                label={rotulo}
                sx={{
                    height: "auto",
                    maxWidth: "100%",
                    "& .MuiChip-label": { whiteSpace: "normal", py: 0.25, overflowWrap: "anywhere" },
                }}
            />
        </Tooltip>
    );
}

// Legenda de uma conta escrita só com os códigos: uma linha por tag, só as que têm descrição ou unidade.
export function LegendaTags({ tags }: { tags: string[] }) {
    const { dadosDaTag } = useCliente();
    const unicas = [...new Set(tags.map((tag) => tag.trim()))].filter((tag) => descricaoParaMostrar(dadosDaTag(tag)));
    if (unicas.length === 0) return null;

    return (
        <Box>
            {unicas.map((tag) => (
                <Typography key={tag} variant="body2" sx={{ color: "text.secondary" }}>
                    <NomeTag tag={tag} />
                </Typography>
            ))}
        </Box>
    );
}

export default NomeTag;
