import { Alert, Autocomplete, Box, Button, TextField, Typography } from "@mui/material";

import NomeTag from "../../../components/NomeTag/NomeTag";
import { useCliente } from "../../../contexts/ClienteContext";
import { criarFiltroTags } from "../../../utils/buscaTag";
import { descricaoComUnidade } from "../../../utils/nomeTag";

interface PassoTagPrevistaProps {
    prevista: string;
    // Ao recalibrar, a tag prevista não muda (a API bloqueia relacao_de_outra_tag).
    fixa: boolean;
    opcoes: string[];
    nome: string;
    nomeSugerido: string;
    nomeEditado: boolean;
    problemas: string[];
    aoMudarPrevista: (tag: string) => void;
    aoMudarNome: (nome: string) => void;
    aoUsarSugerido: () => void;
    aoContinuar: () => void;
}

// ① Tag prevista e nome. O nome segue a sugestão (tags e condição) até ser editado.
function PassoTagPrevista({
    prevista,
    fixa,
    opcoes,
    nome,
    nomeSugerido,
    nomeEditado,
    problemas,
    aoMudarPrevista,
    aoMudarNome,
    aoUsarSugerido,
    aoContinuar,
}: PassoTagPrevistaProps) {
    const { dadosDaTag } = useCliente();
    const podeUsarSugerido = nomeEditado && nomeSugerido !== "" && nomeSugerido !== nome;

    return (
        <Box sx={{ display: "flex", flexDirection: "column", gap: 2 }}>
            {fixa ? (
                <Box>
                    <Typography variant="body2" sx={{ color: "text.secondary" }}>
                        Tag prevista
                    </Typography>
                    <Typography sx={{ fontWeight: 600 }}>
                        <NomeTag tag={prevista} />
                    </Typography>
                    <Typography variant="caption" sx={{ color: "text.secondary" }}>
                        Fixa ao recalibrar. Para outra tag, crie uma relação nova.
                    </Typography>
                </Box>
            ) : (
                <Autocomplete
                    freeSolo
                    options={opcoes}
                    filterOptions={criarFiltroTags<string>((tag) => `${tag} ${descricaoComUnidade(dadosDaTag(tag))}`)}
                    renderOption={({ key, ...props }, tag) => (
                        <li key={key} {...props}>
                            <NomeTag tag={tag} />
                        </li>
                    )}
                    value={prevista}
                    onChange={(_evento, valor) => aoMudarPrevista((valor ?? "").trim())}
                    onInputChange={(_evento, valor, motivo) => {
                        if (motivo === "input" || motivo === "clear") aoMudarPrevista(valor.trim());
                    }}
                    renderInput={(params) => (
                        <TextField
                            {...params}
                            label="Tag prevista"
                            placeholder="Escolha ou digite a tag"
                            helperText={descricaoComUnidade(dadosDaTag(prevista)) || undefined}
                            slotProps={{
                                ...params.slotProps,
                                htmlInput: { ...params.slotProps.htmlInput, "aria-label": "Tag prevista" },
                            }}
                        />
                    )}
                    sx={{ maxWidth: 420 }}
                />
            )}

            <Box>
                <TextField
                    label="Nome da relação"
                    value={nome}
                    onChange={(evento) => aoMudarNome(evento.target.value)}
                    fullWidth
                    helperText={
                        nomeEditado
                            ? "Nome escolhido por você."
                            : "Sugerido a partir das tags; acompanha as entradas e a condição até você editar."
                    }
                    slotProps={{ htmlInput: { maxLength: 100, "aria-label": "Nome da relação" } }}
                />
                {podeUsarSugerido && (
                    <Button size="small" color="inherit" sx={{ mt: 0.5 }} onClick={aoUsarSugerido}>
                        Usar o sugerido: {nomeSugerido}
                    </Button>
                )}
            </Box>

            {problemas.length > 0 && prevista.trim() !== "" && (
                <Alert variant="outlined" severity="warning" sx={{ color: "text.primary" }}>
                    {problemas.join(" ")}
                </Alert>
            )}

            <Box>
                <Button variant="contained" disabled={problemas.length > 0} onClick={aoContinuar}>
                    Continuar
                </Button>
            </Box>
        </Box>
    );
}

export default PassoTagPrevista;
