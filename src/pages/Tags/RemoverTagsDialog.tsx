import { useState } from "react";
import {
    Alert,
    Box,
    Button,
    Checkbox,
    Dialog,
    DialogActions,
    DialogContent,
    DialogTitle,
    FormControlLabel,
    LinearProgress,
    Typography,
} from "@mui/material";

import NomeTag from "../../components/NomeTag/NomeTag";
import { conferirRemocaoSegura, configurarTag, removerTag } from "../../services/cadastroTag";
import type { ItemUsoTag } from "../../services/cadastroTag";
import { mensagemDeErro } from "../../services/treinoPerfil";
import type { TagIaConfig } from "../../services/treinoPerfil";
import { tagCurta, textoComTagsCurtas } from "../../utils/nomeTag";
import GrupoTags from "./GrupoTags";

interface TagEmUso {
    tag: TagIaConfig;
    itens: ItemUsoTag[];
}

interface ErroTag {
    tagName: string;
    motivo: string;
}

interface Resumo {
    apagadas: string[];
    naoCadastradas: string[];
    desativadas: string[];
    mantidas: string[];
    comErro: ErroTag[];
}

const RESUMO_VAZIO: Resumo = { apagadas: [], naoCadastradas: [], desativadas: [], mantidas: [], comErro: [] };

// confirmar → (apaga uma a uma) → emUso, se alguma respondeu 409 → (desativa as marcadas) → resumo
type Etapa = "confirmar" | "emUso" | "resumo";

interface Progresso {
    verbo: string;
    feitas: number;
    total: number;
    atual: string;
}

function tagsEmTexto(quantidade: number): string {
    return `${quantidade.toLocaleString("pt-BR")} ${quantidade === 1 ? "tag" : "tags"}`;
}

interface RemoverTagsDialogProps {
    tags: TagIaConfig[];
    // mudou: alguma tag foi apagada ou desativada (ou já não existia), e a lista precisa ser lida de novo.
    aoFechar: (mudou: boolean) => void;
}

// Remover tags (só abre com a trava liberada). A IAApi apaga a tag que não tem nada ligado a ela; para as outras
// responde 409 com o que elas têm, e a tela oferece desativar.
function RemoverTagsDialog({ tags, aoFechar }: RemoverTagsDialogProps) {
    const [etapa, setEtapa] = useState<Etapa>("confirmar");
    const [progresso, setProgresso] = useState<Progresso | null>(null);
    const [erro, setErro] = useState<string | null>(null);
    const [resumo, setResumo] = useState<Resumo>(RESUMO_VAZIO);
    const [emUso, setEmUso] = useState<TagEmUso[]>([]);
    const [paraDesativar, setParaDesativar] = useState<ReadonlySet<string>>(new Set());

    const processando = progresso !== null;
    const mudou = resumo.apagadas.length + resumo.naoCadastradas.length + resumo.desativadas.length > 0;

    async function apagar() {
        setErro(null);
        setProgresso({ verbo: "Removendo", feitas: 0, total: tags.length, atual: tags[0].tagName });

        try {
            await conferirRemocaoSegura(tags[0].clienteId);
        } catch (error) {
            console.error("Erro ao conferir a remoção:", error);
            setErro(mensagemDeErro(error));
            setProgresso(null);
            return;
        }

        const parcial: Resumo = { apagadas: [], naoCadastradas: [], desativadas: [], mantidas: [], comErro: [] };
        const usadas: TagEmUso[] = [];

        for (const [indice, tag] of tags.entries()) {
            setProgresso({ verbo: "Removendo", feitas: indice, total: tags.length, atual: tag.tagName });

            try {
                const resultado = await removerTag(tag.clienteId, tag.tagName);
                if (resultado.tipo === "apagada") parcial.apagadas.push(tag.tagName);
                else if (resultado.tipo === "nao_cadastrada") parcial.naoCadastradas.push(tag.tagName);
                else usadas.push({ tag, itens: resultado.itens });
            } catch (error) {
                console.error(`Erro ao remover a tag ${tag.tagName}:`, error);
                parcial.comErro.push({ tagName: tag.tagName, motivo: mensagemDeErro(error) });
            }
        }

        setResumo(parcial);
        setEmUso(usadas);
        setParaDesativar(new Set(usadas.map((item) => item.tag.tagName)));
        setEtapa(usadas.length > 0 ? "emUso" : "resumo");
        setProgresso(null);
    }

    // As não marcadas ficam como estão.
    async function desativar(marcadas: ReadonlySet<string>) {
        const alvo = emUso.filter((item) => marcadas.has(item.tag.tagName)).map((item) => item.tag);
        const parcial: Resumo = {
            ...resumo,
            desativadas: [],
            mantidas: emUso.map((item) => item.tag.tagName).filter((nome) => !marcadas.has(nome)),
            comErro: [...resumo.comErro],
        };

        for (const [indice, tag] of alvo.entries()) {
            setProgresso({ verbo: "Desativando", feitas: indice, total: alvo.length, atual: tag.tagName });

            try {
                await configurarTag(tag.clienteId, tag.tagName, false);
                parcial.desativadas.push(tag.tagName);
            } catch (error) {
                console.error(`Erro ao desativar a tag ${tag.tagName}:`, error);
                parcial.comErro.push({ tagName: tag.tagName, motivo: mensagemDeErro(error) });
            }
        }

        setResumo(parcial);
        setEtapa("resumo");
        setProgresso(null);
    }

    function alternar(tagName: string) {
        setParaDesativar((atual) => {
            const nova = new Set(atual);
            if (!nova.delete(tagName)) nova.add(tagName);
            return nova;
        });
    }

    // Fechar no meio (Esc ou clique fora) só na confirmação e no resumo: na escolha, o que já foi apagado ficaria
    // sem resumo.
    const podeFechar = !processando && etapa !== "emUso";

    return (
        <Dialog open onClose={podeFechar ? () => aoFechar(mudou) : undefined} maxWidth="sm" fullWidth>
            <DialogTitle>
                {etapa === "confirmar" && `Remover ${tagsEmTexto(tags.length)}`}
                {etapa === "emUso" &&
                    (emUso.length === 1
                        ? "1 tag não pode ser apagada"
                        : `${tagsEmTexto(emUso.length)} não podem ser apagadas`)}
                {etapa === "resumo" && "Resumo"}
            </DialogTitle>

            <DialogContent>
                {etapa === "confirmar" && (
                    <>
                        <GrupoTags titulo="Tags" nomes={tags.map((tag) => tag.tagName)} />
                        <Alert severity="warning" sx={{ mt: 2 }}>
                            A tag que não tem nada ligado a ela é <b>apagada do cadastro</b>. A que já tem perfil, regras,
                            relações ou histórico não é apagada: no próximo passo você escolhe se quer desativá-la.
                        </Alert>
                    </>
                )}

                {etapa === "emUso" && (
                    <>
                        <Typography sx={{ color: "text.secondary", mb: 1 }}>
                            {emUso.length === 1 ? "Esta tag já tem" : "Estas tags já têm"} configuração ou histórico.
                            Desativar tira a tag da IA em cerca de 1 minuto e guarda tudo; dá para reativar depois. A tag
                            desativada continua servindo de entrada para as regras de outras tags.
                        </Typography>

                        <Box sx={{ maxHeight: 360, overflowY: "auto", colorScheme: "dark" }}>
                            {emUso.map(({ tag, itens }) => (
                                <Box key={tag.tagName} sx={{ py: 1, borderBottom: "1px solid #374151" }}>
                                    <FormControlLabel
                                        control={
                                            <Checkbox
                                                size="small"
                                                checked={paraDesativar.has(tag.tagName)}
                                                disabled={processando}
                                                onChange={() => alternar(tag.tagName)}
                                            />
                                        }
                                        label={
                                            <Box component="span" sx={{ fontWeight: 600 }}>
                                                <NomeTag tag={tag.tagName} />
                                            </Box>
                                        }
                                    />
                                    <Box component="ul" sx={{ m: 0, pl: 6, color: "text.secondary" }}>
                                        {itens.map((item, indice) => (
                                            <li key={indice}>{textoComTagsCurtas(item.frase, tag.clienteId)}</li>
                                        ))}
                                    </Box>
                                </Box>
                            ))}
                        </Box>
                    </>
                )}

                {etapa === "resumo" && (
                    <>
                        {!mudou && <Typography sx={{ fontWeight: 600 }}>Nada mudou.</Typography>}
                        <GrupoTags titulo="Apagadas" nomes={resumo.apagadas} />
                        <GrupoTags titulo="Desativadas" nomes={resumo.desativadas} />
                        <GrupoTags titulo="Mantidas como estavam" nomes={resumo.mantidas} />
                        <GrupoTags titulo="Já não estavam cadastradas" nomes={resumo.naoCadastradas} />
                        <GrupoTags
                            titulo="Com erro"
                            nomes={resumo.comErro.map((item) => item.tagName)}
                            detalheDe={(indice) => `: ${resumo.comErro[indice].motivo}`}
                        />
                        {resumo.apagadas.length > 0 && (
                            <Typography variant="body2" sx={{ mt: 1.5, color: "text.secondary" }}>
                                As apagadas voltam a ficar disponíveis em Cadastrar tags.
                            </Typography>
                        )}
                        {resumo.desativadas.length > 0 && (
                            <Typography variant="body2" sx={{ mt: 1.5, color: "text.secondary" }}>
                                As desativadas ficam em &quot;Mostrar desativadas&quot;.
                            </Typography>
                        )}
                    </>
                )}

                {progresso && (
                    <Box sx={{ mt: 2 }}>
                        <Typography sx={{ color: "text.secondary", mb: 1 }}>
                            {progresso.verbo} {progresso.feitas + 1} de {progresso.total}: {tagCurta(progresso.atual)}
                        </Typography>
                        <LinearProgress variant="determinate" value={(progresso.feitas / progresso.total) * 100} />
                    </Box>
                )}

                {erro && (
                    <Alert variant="outlined" severity="error" sx={{ mt: 2, color: "text.primary" }}>
                        Nada foi removido: {erro}
                    </Alert>
                )}
            </DialogContent>

            <DialogActions sx={{ px: 3, pb: 2 }}>
                {etapa === "confirmar" && (
                    <>
                        <Button onClick={() => aoFechar(false)} disabled={processando}>
                            Cancelar
                        </Button>
                        <Button variant="contained" color="error" onClick={() => void apagar()} disabled={processando}>
                            Remover {tagsEmTexto(tags.length)}
                        </Button>
                    </>
                )}

                {etapa === "emUso" && (
                    <>
                        <Button onClick={() => void desativar(new Set())} disabled={processando}>
                            Manter como {emUso.length === 1 ? "está" : "estão"}
                        </Button>
                        <Button
                            variant="contained"
                            color="warning"
                            onClick={() => void desativar(paraDesativar)}
                            disabled={processando || paraDesativar.size === 0}
                        >
                            Desativar {tagsEmTexto(paraDesativar.size)}
                        </Button>
                    </>
                )}

                {etapa === "resumo" && (
                    <Button variant="contained" onClick={() => aoFechar(mudou)}>
                        Fechar
                    </Button>
                )}
            </DialogActions>
        </Dialog>
    );
}

export default RemoverTagsDialog;
