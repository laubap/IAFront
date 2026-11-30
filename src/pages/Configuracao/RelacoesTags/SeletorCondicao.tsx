import { useEffect, useState } from "react";
import {
    Alert,
    Box,
    Button,
    Checkbox,
    CircularProgress,
    FormControlLabel,
    MenuItem,
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableRow,
    TextField,
    Tooltip,
    Typography,
} from "@mui/material";

import type { EstadosObservados, RotuloEstado, TagEstadoCadastrada } from "../../../services/relacoesTags";
import { consultarEstados } from "../../../services/relacoesTags";
import { mensagemDeErro } from "../../../services/treinoPerfil";
import Ajuda from "../TreinoPerfil/Ajuda";
import { formatarDataHora, formatarPercentual } from "../TreinoPerfil/formatar";
import type { Periodo } from "../TreinoPerfil/formatar";
import { AJUDA } from "./textosAjuda";
import type { ItemCondicao } from "./validarRelacao";
import { valorEstadoEmTexto } from "../../../utils/rotulosEstado";
import { lerValor, rotuloTagEstado } from "./validarRelacao";

// A rota de estados aceita poucas tags por vez (bloqueio tags_demais na API).
const TAGS_NA_TABELA = 4;

interface SeletorCondicaoProps {
    clienteId: string;
    // null = ainda lendo; [] = o cliente não tem tags de estado cadastradas.
    tagsEstado: TagEstadoCadastrada[] | null;
    erroTagsEstado: string | null;
    condicao: ItemCondicao[];
    // Período usado só para mostrar as combinações (a calibração usa o do passo ③).
    periodoSugerido: Periodo;
    origemPeriodo: string;
    desabilitado: boolean;
    aoMudar: (condicao: ItemCondicao[]) => void;
}

interface ResultadoEstados {
    chave: string;
    estados: EstadosObservados | null;
    erro: string | null;
}

const igual = (a: string, b: string) => a.trim().toUpperCase() === b.trim().toUpperCase();

// Valor da condição: lista com os rótulos quando a tag tem (ex.: "Operando (2)"); senão, o número.
function CampoValor({
    tag,
    valor,
    rotulos,
    invalido,
    desabilitado,
    aoMudar,
}: {
    tag: string;
    valor: string;
    rotulos: RotuloEstado[];
    invalido: boolean;
    desabilitado: boolean;
    aoMudar: (valor: string) => void;
}) {
    if (rotulos.length === 0) {
        return (
            <TextField
                size="small"
                label="Valor"
                value={valor}
                disabled={desabilitado}
                error={invalido}
                onChange={(evento) => aoMudar(evento.target.value)}
                sx={{ width: 120 }}
                slotProps={{ htmlInput: { inputMode: "decimal", "aria-label": `Valor de ${tag}` } }}
            />
        );
    }

    // Valor que não está entre os rótulos (ex.: gravado antes do cadastro): continua na lista, como número.
    const numero = lerValor(valor);
    const casado = rotulos.find((r) => numero !== null && Math.abs(r.valor - numero) <= 0.001);
    const atual = casado ? String(casado.valor) : valor;
    const foraDaLista = valor.trim() !== "" && !casado;

    return (
        <TextField
            select
            size="small"
            label="Valor"
            value={atual}
            disabled={desabilitado}
            error={invalido}
            onChange={(evento) => aoMudar(evento.target.value)}
            sx={{ minWidth: 180 }}
            slotProps={{ htmlInput: { "aria-label": `Valor de ${tag}` } }}
        >
            {foraDaLista && <MenuItem value={valor}>{valor} (sem rótulo)</MenuItem>}
            {rotulos.map((r) => (
                <MenuItem key={r.valor} value={String(r.valor)}>
                    {r.rotulo} ({r.valor.toLocaleString("pt-BR")})
                </MenuItem>
            ))}
        </TextField>
    );
}

// Condição de estado opcional: tags vindas de tags-estado (com o equipamento), o valor de cada
// uma e a tabela das combinações observadas no período sugerido. Clicar numa combinação
// preenche a condição.
function SeletorCondicao({
    clienteId,
    tagsEstado,
    erroTagsEstado,
    condicao,
    periodoSugerido,
    origemPeriodo,
    desabilitado,
    aoMudar,
}: SeletorCondicaoProps) {
    // Tabela: as tags da condição; sem condição, as tags de estado do cliente (até 4).
    const tagsTabela = (
        condicao.length ? condicao.map((item) => item.tag) : (tagsEstado ?? []).map((item) => item.tag)
    ).slice(0, TAGS_NA_TABELA);
    const inicio = `${periodoSugerido.inicio}:00`;
    const fim = `${periodoSugerido.fim}:00`;
    const tagsChave = tagsTabela.join(",");
    const chave = [clienteId, inicio, fim, tagsChave].join("|");

    const [resultado, setResultado] = useState<ResultadoEstados | null>(null);

    useEffect(() => {
        if (!tagsChave) return;
        let ativo = true;

        consultarEstados(clienteId, tagsChave.split(","), inicio, fim)
            .then((estados) => {
                if (ativo) setResultado({ chave, estados, erro: null });
            })
            .catch((error) => {
                console.error("Erro ao consultar os estados:", error);
                if (ativo) setResultado({ chave, estados: null, erro: mensagemDeErro(error) });
            });

        return () => {
            ativo = false;
        };
    }, [clienteId, inicio, fim, tagsChave, chave]);

    const atual = resultado?.chave === chave ? resultado : null;
    const estados = atual?.estados ?? null;
    const lendo = tagsTabela.length > 0 && atual === null;

    function alternar(tag: string, marcada: boolean) {
        aoMudar(marcada ? [...condicao, { tag, valor: "" }] : condicao.filter((item) => !igual(item.tag, tag)));
    }

    function mudarValor(tag: string, valor: string) {
        aoMudar(condicao.map((item) => (igual(item.tag, tag) ? { ...item, valor } : item)));
    }

    const combinacaoEscolhida = (valores: { tag: string; valor: number }[]) =>
        condicao.length === valores.length &&
        valores.every((v) => condicao.some((item) => igual(item.tag, v.tag) && lerValor(item.valor) === v.valor));

    return (
        <Box>
            {erroTagsEstado && (
                <Alert variant="outlined" severity="error" sx={{ color: "text.primary", mb: 1.5 }}>
                    Não foi possível ler as tags de estado: {erroTagsEstado}
                </Alert>
            )}

            {tagsEstado === null && !erroTagsEstado && (
                <Box sx={{ display: "flex", alignItems: "center", gap: 1, color: "text.secondary" }}>
                    <CircularProgress size={16} color="inherit" /> Lendo as tags de estado…
                </Box>
            )}

            {tagsEstado !== null && tagsEstado.length === 0 && (
                <Typography variant="body2" sx={{ color: "text.secondary" }}>
                    Este cliente não tem tags de estado cadastradas: a relação vale em qualquer estado.
                </Typography>
            )}

            {tagsEstado !== null && tagsEstado.length > 0 && (
                <>
                    <Box sx={{ display: "flex", flexDirection: "column", gap: 0.5, mb: 1.5 }}>
                        {tagsEstado.map((item) => {
                            const escolhido = condicao.find((c) => igual(c.tag, item.tag));
                            const valorInvalido = escolhido !== undefined && lerValor(escolhido.valor) === null;

                            return (
                                <Box
                                    key={item.tag}
                                    sx={{ display: "flex", alignItems: "center", gap: 1.5, flexWrap: "wrap" }}
                                >
                                    <FormControlLabel
                                        sx={{ minWidth: 260, mr: 0 }}
                                        control={
                                            <Checkbox
                                                size="small"
                                                checked={Boolean(escolhido)}
                                                disabled={desabilitado}
                                                onChange={(evento) => alternar(item.tag, evento.target.checked)}
                                            />
                                        }
                                        label={
                                            <span>
                                                <Tooltip title={item.tag}>
                                                    <span>{rotuloTagEstado(item.tag, tagsEstado)}</span>
                                                </Tooltip>
                                                {item.equipamentoIaId === null && item.regime && (
                                                    <Typography
                                                        component="span"
                                                        variant="body2"
                                                        sx={{ color: "text.secondary" }}
                                                    >
                                                        {" "}
                                                        · estado de regime
                                                    </Typography>
                                                )}
                                            </span>
                                        }
                                    />

                                    {escolhido && (
                                        <CampoValor
                                            tag={item.tag}
                                            valor={escolhido.valor}
                                            rotulos={item.rotulosEstados ?? []}
                                            invalido={valorInvalido}
                                            desabilitado={desabilitado}
                                            aoMudar={(valor) => mudarValor(item.tag, valor)}
                                        />
                                    )}
                                </Box>
                            );
                        })}
                    </Box>

                    <Box sx={{ display: "flex", alignItems: "center", gap: 1, flexWrap: "wrap", mb: 1 }}>
                        <Typography variant="body2" sx={{ color: condicao.length ? "text.primary" : "text.secondary" }}>
                            {condicao.length
                                ? "A relação vale só nesta combinação de estados."
                                : "Sem condição: a relação vale em qualquer estado."}
                        </Typography>
                        {condicao.length > 0 && (
                            <Button size="small" color="inherit" disabled={desabilitado} onClick={() => aoMudar([])}>
                                Qualquer estado
                            </Button>
                        )}
                    </Box>

                    <Box sx={{ display: "flex", alignItems: "center", gap: 0.5, mt: 2 }}>
                        <Typography sx={{ fontWeight: 600 }}>Combinações observadas</Typography>
                        <Ajuda texto={AJUDA.combinacoes} />
                    </Box>
                    <Typography variant="body2" sx={{ color: "text.secondary", mb: 1 }}>
                        No período sugerido ({origemPeriodo}): de {formatarDataHora(inicio)} até{" "}
                        {formatarDataHora(fim)}. Clique numa linha para usá-la como condição.
                    </Typography>

                    {lendo && (
                        <Box sx={{ display: "flex", alignItems: "center", gap: 1, color: "text.secondary" }}>
                            <CircularProgress size={16} color="inherit" /> Lendo as combinações…
                        </Box>
                    )}

                    {atual?.erro && (
                        <Alert variant="outlined" severity="error" sx={{ color: "text.primary" }}>
                            Não foi possível ler as combinações: {atual.erro}
                        </Alert>
                    )}

                    {estados && estados.bloqueios.length > 0 && (
                        <Alert variant="outlined" severity="warning" sx={{ color: "text.primary" }}>
                            {estados.bloqueios.map((b) => b.mensagem).join(" ")}
                        </Alert>
                    )}

                    {estados && estados.bloqueios.length === 0 && (
                        <Box sx={{ overflowX: "auto" }}>
                            <Table size="small">
                                <TableHead>
                                    <TableRow>
                                        {estados.tags.map((tag) => (
                                            <TableCell key={tag} sx={{ color: "text.secondary" }}>
                                                <Tooltip title={tag}>
                                                    <span>{rotuloTagEstado(tag, tagsEstado)}</span>
                                                </Tooltip>
                                            </TableCell>
                                        ))}
                                        <TableCell align="right" sx={{ color: "text.secondary" }}>
                                            Minutos
                                        </TableCell>
                                        <TableCell align="right" sx={{ color: "text.secondary" }}>
                                            Do período
                                        </TableCell>
                                    </TableRow>
                                </TableHead>
                                <TableBody>
                                    {estados.combinacoes.map((combinacao, indice) => (
                                        <TableRow
                                            key={indice}
                                            hover={!desabilitado}
                                            selected={combinacaoEscolhida(combinacao.valores)}
                                            sx={{ cursor: desabilitado ? "default" : "pointer" }}
                                            onClick={() =>
                                                !desabilitado &&
                                                aoMudar(
                                                    combinacao.valores.map((v) => ({
                                                        tag: v.tag,
                                                        valor: String(v.valor),
                                                    }))
                                                )
                                            }
                                        >
                                            {estados.tags.map((tag) => {
                                                const valor = combinacao.valores.find((v) => igual(v.tag, tag));
                                                return (
                                                    <TableCell key={tag}>
                                                        {valor
                                                            ? valorEstadoEmTexto(
                                                                  tag,
                                                                  valor.valor,
                                                                  tagsEstado,
                                                                  valor.rotulo
                                                              )
                                                            : "—"}
                                                    </TableCell>
                                                );
                                            })}
                                            <TableCell align="right">
                                                {combinacao.minutos.toLocaleString("pt-BR")}
                                            </TableCell>
                                            <TableCell align="right">
                                                {formatarPercentual(combinacao.percentual)}
                                            </TableCell>
                                        </TableRow>
                                    ))}
                                </TableBody>
                            </Table>
                        </Box>
                    )}
                </>
            )}
        </Box>
    );
}

export default SeletorCondicao;
