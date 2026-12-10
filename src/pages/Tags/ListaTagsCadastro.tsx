import { memo, useMemo, useState } from "react";
import type { ReactNode } from "react";
import { Box, Button, Checkbox, Chip, TextField, Typography } from "@mui/material";

import PontoPilula from "../../components/PontoPilula/PontoPilula";
import type { BridgeTag } from "../../contexts/ClienteContext";
import { superficie } from "../../theme/theme";
import { criarBuscaTags, LIMITE_TAGS } from "../../utils/buscaTag";
import { descricaoComUnidade, tagCurta } from "../../utils/nomeTag";

// A busca olha o código, a descrição, a unidade e o apelido.
const buscarTags = criarBuscaTags<BridgeTag>((tag) => [tag.fullName, tag.descricao, tag.unidade, tag.apelido].join(" "));

// Código numa linha e "descrição · unidade" embaixo; sem a unidade quando a descrição já termina com ela.
function partesDaTag(tag: BridgeTag): string[] {
    const descricao = tag.descricao?.trim() ?? "";
    const unidade = tag.unidade?.trim() ?? "";
    return [descricao, descricaoComUnidade(tag) === descricao ? "" : unidade].filter(Boolean);
}

// nova: não está no cadastro; desativada: está, com o iaAtiva desligado (cadastrar de novo a reativa).
export type SituacaoCadastro = "nova" | "cadastrada" | "desativada";

interface LinhaTagProps {
    tag: BridgeTag;
    situacao: SituacaoCadastro;
    marcada: boolean;
    desabilitada: boolean;
    aoAlternar: (fullName: string) => void;
    selos?: ReactNode;
}

const LinhaTag = memo(function LinhaTag({ tag, situacao, marcada, desabilitada, aoAlternar, selos }: LinhaTagProps) {
    const cadastrada = situacao === "cadastrada";
    const clicavel = !cadastrada && !desabilitada;

    return (
        <Box
            component={cadastrada ? "div" : "label"}
            data-tag={tag.fullName}
            sx={{
                display: "flex",
                alignItems: "center",
                gap: 1,
                minHeight: 48,
                px: 1,
                py: 0.5,
                borderBottom: "1px solid",
                borderColor: "divider",
                cursor: clicavel ? "pointer" : "default",
                "&:hover": clicavel ? { backgroundColor: superficie.hover } : undefined,
            }}
        >
            <Box sx={{ width: 34, flexShrink: 0 }}>
                {!cadastrada && (
                    <Checkbox
                        size="small"
                        checked={marcada}
                        disabled={desabilitada}
                        onChange={() => aoAlternar(tag.fullName)}
                    />
                )}
            </Box>

            <Box sx={{ flexGrow: 1, minWidth: 0, overflowWrap: "anywhere" }}>
                <Box
                    component="span"
                    sx={{ display: "block", fontWeight: 700, color: cadastrada ? "text.secondary" : "text.primary" }}
                >
                    {tagCurta(tag.fullName)}
                </Box>
                {partesDaTag(tag).length > 0 && (
                    <Box component="span" sx={{ display: "block", fontSize: 12, color: "text.secondary" }}>
                        {partesDaTag(tag).join(" · ")}
                    </Box>
                )}
            </Box>

            {selos}
            {cadastrada && <Chip size="small" icon={<PontoPilula />} label="já cadastrada" sx={{ flexShrink: 0 }} />}
            {situacao === "desativada" && (
                <Chip
                    size="small"
                    color="warning"
                    icon={<PontoPilula />}
                    label="desativada: cadastrar reativa"
                    sx={{ flexShrink: 0 }}
                />
            )}
        </Box>
    );
});

interface ListaTagsCadastroProps {
    tags: BridgeTag[];
    situacaoDe: (tag: BridgeTag) => SituacaoCadastro;
    selecionadas: ReadonlySet<string>;
    desabilitada: boolean;
    aoAlternar: (fullName: string) => void;
    aoSelecionar: (fullNames: string[]) => void;
    aoLimpar: () => void;
    // Opcional (treino em lote): selos no fim da linha (ex.: "sem perfil").
    selosDe?: (tag: BridgeTag) => ReactNode;
}

// Catálogo do cliente com caixinhas. Mostra 100 por vez (o catálogo tem milhares); "visíveis" são as que estão na
// lista naquele momento, com a busca e o "Mostrar mais".
function ListaTagsCadastro({
    tags,
    situacaoDe,
    selecionadas,
    desabilitada,
    aoAlternar,
    aoSelecionar,
    aoLimpar,
    selosDe,
}: ListaTagsCadastroProps) {
    const [busca, setBusca] = useState("");
    const [limite, setLimite] = useState(LIMITE_TAGS);

    // Sem descrição nem unidade vão para o fim (a ordem do catálogo fica dentro de cada grupo).
    const ordenadas = useMemo(
        () => [...tags].sort((a, b) => Number(partesDaTag(a).length === 0) - Number(partesDaTag(b).length === 0)),
        [tags]
    );
    const achadas = useMemo(() => buscarTags(ordenadas, busca), [ordenadas, busca]);

    const visiveis = achadas.slice(0, limite);
    // "Selecionar todas as visíveis" pega só as novas: a desativada (alguém tirou da IA) é marcada uma a uma.
    const selecionaveis = visiveis.filter((tag) => situacaoDe(tag) === "nova").map((tag) => tag.fullName);
    const marcadasVisiveis = selecionaveis.filter((nome) => selecionadas.has(nome)).length;
    const foraDaLista = selecionadas.size - marcadasVisiveis;

    return (
        <Box>
            <TextField
                fullWidth
                size="small"
                label="Buscar"
                placeholder="Código, descrição ou unidade"
                value={busca}
                onChange={(evento) => {
                    setBusca(evento.target.value);
                    setLimite(LIMITE_TAGS);
                }}
                sx={{ mb: 1.5 }}
            />

            <Box sx={{ display: "flex", alignItems: "center", gap: 1, flexWrap: "wrap", mb: 1 }}>
                <Button
                    size="small"
                    variant="outlined"
                    disabled={desabilitada || marcadasVisiveis === selecionaveis.length}
                    onClick={() => aoSelecionar(selecionaveis)}
                >
                    Selecionar todas as visíveis
                </Button>
                <Button size="small" color="inherit" disabled={desabilitada || selecionadas.size === 0} onClick={aoLimpar}>
                    Limpar
                </Button>

                <Typography variant="body2" sx={{ color: "text.secondary", ml: "auto" }}>
                    {visiveis.length.toLocaleString("pt-BR")} de {achadas.length.toLocaleString("pt-BR")} na lista ·{" "}
                    {selecionadas.size.toLocaleString("pt-BR")} {selecionadas.size === 1 ? "selecionada" : "selecionadas"}
                    {foraDaLista > 0 && ` (${foraDaLista.toLocaleString("pt-BR")} fora da lista)`}
                </Typography>
            </Box>

            <Box
                sx={{
                    maxHeight: 440,
                    overflowY: "auto",
                    colorScheme: "dark",
                    border: "1px solid",
                    borderColor: "divider",
                    borderRadius: "12px",
                }}
            >
                {visiveis.map((tag) => (
                    <LinhaTag
                        key={tag.fullName}
                        tag={tag}
                        situacao={situacaoDe(tag)}
                        marcada={selecionadas.has(tag.fullName)}
                        desabilitada={desabilitada}
                        aoAlternar={aoAlternar}
                        selos={selosDe?.(tag)}
                    />
                ))}

                {achadas.length === 0 && (
                    <Typography sx={{ p: 2, color: "text.secondary" }}>Nenhuma tag encontrada.</Typography>
                )}

                {achadas.length > visiveis.length && (
                    <Button
                        fullWidth
                        size="small"
                        color="inherit"
                        onClick={() => setLimite((atual) => atual + LIMITE_TAGS)}
                        sx={{ py: 1.25 }}
                    >
                        Mostrar mais {Math.min(LIMITE_TAGS, achadas.length - visiveis.length)}
                    </Button>
                )}
            </Box>
        </Box>
    );
}

export default ListaTagsCadastro;
