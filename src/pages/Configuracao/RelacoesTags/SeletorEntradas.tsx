import { Autocomplete, TextField } from "@mui/material";

import NomeTag, { ChipNomeTag } from "../../../components/NomeTag/NomeTag";
import { useCliente } from "../../../contexts/ClienteContext";
import { criarFiltroTags } from "../../../utils/buscaTag";
import { descricaoComUnidade } from "../../../utils/nomeTag";

import { ENTRADAS_MAXIMAS } from "./validarRelacao";

interface SeletorEntradasProps {
    entradas: string[];
    // Tags conhecidas do cliente; dá para digitar outra (Enter adiciona).
    opcoes: string[];
    prevista: string;
    desabilitado: boolean;
    aoMudar: (entradas: string[]) => void;
}

// Tags de entrada da relação (os coeficientes saem da calibração). A tela não impede escolher
// mais de 4 nem a prevista: mostra o problema e trava o "Continuar" (ver validarRelacao).
function SeletorEntradas({ entradas, opcoes, prevista, desabilitado, aoMudar }: SeletorEntradasProps) {
    const { dadosDaTag } = useCliente();
    const demais = entradas.length > ENTRADAS_MAXIMAS;

    return (
        <Autocomplete
            multiple
            freeSolo
            options={opcoes}
            filterOptions={criarFiltroTags<string>((tag) => `${tag} ${descricaoComUnidade(dadosDaTag(tag))}`)}
            renderOption={({ key, ...props }, tag) => (
                <li key={key} {...props}>
                    <NomeTag tag={tag} />
                </li>
            )}
            value={entradas}
            disabled={desabilitado}
            filterSelectedOptions
            onChange={(_evento, valor) => aoMudar(valor.map((tag) => tag.trim()).filter(Boolean))}
            renderValue={(valor, getItemProps) =>
                valor.map((tag, indice) => {
                    const { key, ...props } = getItemProps({ index: indice });
                    const problema = tag.trim().toUpperCase() === prevista.trim().toUpperCase();
                    return (
                        <ChipNomeTag
                            key={key}
                            {...props}
                            tag={tag}
                            size="small"
                            variant="outlined"
                            color={problema ? "error" : "default"}
                        />
                    );
                })
            }
            renderInput={(params) => (
                <TextField
                    {...params}
                    label="Entradas"
                    placeholder={entradas.length ? "" : "Escolha ou digite uma tag e tecle Enter"}
                    error={demais}
                    helperText={`Até ${ENTRADAS_MAXIMAS} tags (escolhidas: ${entradas.length}).`}
                />
            )}
        />
    );
}

export default SeletorEntradas;
