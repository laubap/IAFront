import { Link as RouterLink } from "react-router-dom";
import {
    Box,
    Button,
    Checkbox,
    Chip,
    CircularProgress,
    Link,
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableRow,
    Tooltip,
    Typography,
} from "@mui/material";

import WarningAmberIcon from "@mui/icons-material/WarningAmber";

import PontoPilula from "../../../components/PontoPilula/PontoPilula";

import type { AvisoTreinoPerfil } from "../../../services/treinoPerfil";
import { tagCurta } from "../../../utils/nomeTag";
import { estadosComPoucasAmostras } from "./estadosRegime";
import { faixaEmEngenharia, faixaNormal } from "./faixaNormal";
import type { LinhaLote } from "./linhaLote";
import { caminhoTreinoComGrafico, podeAplicar, previaVencida } from "./linhaLote";
import { formatarDataHora } from "./formatar";
import type { DescricaoTag } from "./ListaTagsTreino";
import { dicaAviso, textoAviso, tituloAviso } from "./textosAvisos";

function hora(texto: string | null): string {
    if (!texto) return "—";
    const data = new Date(texto);
    return Number.isNaN(data.getTime())
        ? texto
        : data.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
}

// Cor e peso do cabeçalho vêm do tema.
const cabecalho = { whiteSpace: "nowrap" };

interface TabelaPreviasLoteProps {
    linhas: LinhaLote[];
    agora: number;
    desabilitada: boolean;
    descricaoDe: (tagName: string) => DescricaoTag;
    aoAprovar: (tagName: string, aprovada: boolean) => void;
    aoAprovarTodas: (aprovada: boolean) => void;
    aoRefazer: (linha: LinhaLote) => void;
}

function FaixaDaLinha({ linha, unidade }: { linha: LinhaLote; unidade?: string }) {
    const { simulacao, cortarEmZero } = linha;

    if (linha.situacao === "na_fila") return <Typography variant="body2" sx={{ color: "text.secondary" }}>na fila</Typography>;
    if (linha.situacao === "gerando") {
        return (
            <Box sx={{ display: "flex", alignItems: "center", gap: 1, color: "text.secondary" }}>
                <CircularProgress size={14} />
                <Typography variant="body2">gerando a prévia…</Typography>
            </Box>
        );
    }

    return (
        <Box>
            {simulacao?.candidato ? (
                <Typography variant="body2" sx={{ color: "text.primary" }}>
                    normal entre{" "}
                    <b>{faixaEmEngenharia(faixaNormal(simulacao.candidato, cortarEmZero), unidade)}</b>
                </Typography>
            ) : (
                <Typography variant="body2" sx={{ color: "text.secondary" }}>
                    —
                </Typography>
            )}
            {simulacao?.candidato && (
                <Typography variant="caption" sx={{ display: "block", color: "text.secondary" }}>
                    {/* Depois de aplicar, o "hoje" da prévia passa a ser o de antes. */}
                    {linha.situacao === "aplicada" ? "antes" : "hoje"}:{" "}
                    {simulacao.perfilAtual
                        ? `entre ${faixaEmEngenharia(faixaNormal(simulacao.perfilAtual, cortarEmZero), unidade)}`
                        : "sem perfil"}
                </Typography>
            )}
            <Typography variant="caption" sx={{ display: "block", color: "text.secondary" }}>
                {formatarDataHora(linha.inicio)} → {formatarDataHora(linha.fim)}
            </Typography>
        </Box>
    );
}

// Dica do mouse num aviso: a frase simples do que o título quer dizer (se houver) e o texto do aviso.
function DicaAviso({ aviso }: { aviso: AvisoTreinoPerfil }) {
    const dica = dicaAviso(aviso);
    return (
        <>
            {dica && <Box sx={{ fontWeight: 600, mb: 0.5 }}>{dica}</Box>}
            {textoAviso(aviso)}
        </>
    );
}

// Ícone ao lado da tag quando algum estado da planta teve poucos exemplos no período (estadosRegime da prévia).
// Os detalhes ficam no treino da tag ("ver com gráfico"); sem o campo, nada aparece.
function IconeEstadosPoucos({ linha }: { linha: LinhaLote }) {
    if (linha.situacao === "bloqueada") return null;
    const quantos = estadosComPoucasAmostras(linha.simulacao?.estadosRegime).length;
    if (quantos === 0) return null;

    const texto =
        (quantos === 1 ? "Um estado da planta teve" : `${quantos} estados da planta tiveram`) +
        " poucos exemplos neste período: a IA pode estranhar quando a planta funcionar assim. " +
        'Veja os estados em "ver com gráfico".';

    return (
        <Tooltip title={texto} placement="top-start">
            <WarningAmberIcon color="warning" aria-label={texto} sx={{ fontSize: 18, cursor: "help" }} />
        </Tooltip>
    );
}

function AvisosDaLinha({ linha }: { linha: LinhaLote }) {
    const simulacao = linha.simulacao;
    const bloqueios = linha.situacao === "bloqueada" ? simulacao?.bloqueios ?? [] : [];
    const avisos = linha.situacao === "bloqueada" ? [] : simulacao?.avisos ?? [];
    const informacoes = linha.situacao === "bloqueada" ? [] : simulacao?.informacoes ?? [];

    return (
        <Box sx={{ display: "flex", flexDirection: "column", gap: 0.25 }}>
            {bloqueios.map((bloqueio, indice) => (
                <Typography key={`b-${indice}`} variant="body2" sx={{ color: "error.main" }}>
                    {bloqueio}
                </Typography>
            ))}
            {linha.mensagem && (
                <Typography variant="body2" sx={{ color: "error.main" }}>
                    {linha.mensagem}
                </Typography>
            )}
            {avisos.map((aviso, indice) => (
                <Tooltip key={`a-${aviso.codigo}-${indice}`} title={<DicaAviso aviso={aviso} />} placement="top-start">
                    <Typography variant="body2" sx={{ color: "warning.main", cursor: "help", width: "fit-content" }}>
                        {tituloAviso(aviso)}
                    </Typography>
                </Tooltip>
            ))}
            {informacoes.map((informacao, indice) => (
                <Tooltip
                    key={`i-${informacao.codigo}-${indice}`}
                    title={<DicaAviso aviso={informacao} />}
                    placement="top-start"
                >
                    <Typography variant="body2" sx={{ color: "text.secondary", cursor: "help", width: "fit-content" }}>
                        {tituloAviso(informacao)}
                    </Typography>
                </Tooltip>
            ))}
            {simulacao?.candidato &&
                linha.situacao !== "bloqueada" &&
                !linha.mensagem &&
                avisos.length === 0 &&
                informacoes.length === 0 && (
                    <Typography variant="body2" sx={{ color: "text.secondary" }}>
                        nenhum
                    </Typography>
                )}
        </Box>
    );
}

function AprovarDaLinha({
    linha,
    agora,
    desabilitada,
    aoAprovar,
    aoRefazer,
}: {
    linha: LinhaLote;
    agora: number;
    desabilitada: boolean;
    aoAprovar: (tagName: string, aprovada: boolean) => void;
    aoRefazer: (linha: LinhaLote) => void;
}) {
    const botaoRefazer = (
        <Button
            size="small"
            variant="outlined"
            disabled={desabilitada}
            onClick={() => aoRefazer(linha)}
            sx={{ mt: 0.5, whiteSpace: "nowrap" }}
        >
            Refazer a prévia
        </Button>
    );

    switch (linha.situacao) {
        case "na_fila":
        case "gerando":
            return null;
        case "aplicando":
            return <CircularProgress size={18} aria-label="Aplicando" />;
        case "aplicada":
            return <Chip size="small" color="success" icon={<PontoPilula />} label={`aplicada às ${hora(linha.aplicadaEm)}`} />;
        case "bloqueada":
            return (
                <Typography variant="body2" sx={{ color: "text.secondary" }}>
                    sem prévia
                </Typography>
            );
        case "erro":
            return botaoRefazer;
        case "mudou":
            return (
                <Box>
                    <Chip size="small" color="warning" icon={<PontoPilula />} label="o perfil mudou" />
                    <Box>{botaoRefazer}</Box>
                </Box>
            );
    }

    if (previaVencida(linha, agora)) {
        return (
            <Box>
                <Chip size="small" color="warning" icon={<PontoPilula />} label="prévia vencida" />
                <Box>{botaoRefazer}</Box>
            </Box>
        );
    }

    return (
        <Box sx={{ display: "flex", alignItems: "center", gap: 0.5 }}>
            <Checkbox
                size="small"
                checked={linha.aprovada}
                disabled={desabilitada}
                onChange={(evento) => aoAprovar(linha.tagName, evento.target.checked)}
                slotProps={{ input: { "aria-label": `Aprovar ${tagCurta(linha.tagName)}` } }}
                sx={{ p: 0.5 }}
            />
            <Typography variant="caption" sx={{ color: "text.secondary", whiteSpace: "nowrap" }}>
                vale até {hora(linha.simulacao?.validaAte ?? null)}
            </Typography>
        </Box>
    );
}

// Prévias do lote: tag · descrição · faixa nova (escala de engenharia) · avisos e bloqueios · aprovar.
function TabelaPreviasLote({
    linhas,
    agora,
    desabilitada,
    descricaoDe,
    aoAprovar,
    aoAprovarTodas,
    aoRefazer,
}: TabelaPreviasLoteProps) {
    const aplicaveis = linhas.filter((linha) => podeAplicar(linha, agora));
    const aprovadas = aplicaveis.filter((linha) => linha.aprovada).length;

    return (
        <Box sx={{ overflowX: "auto" }}>
            <Table size="small">
                <TableHead>
                    <TableRow>
                        <TableCell sx={cabecalho}>Tag</TableCell>
                        <TableCell sx={cabecalho}>Descrição</TableCell>
                        <TableCell sx={cabecalho}>Com o período (aprox.)</TableCell>
                        <TableCell sx={cabecalho}>Avisos e bloqueios</TableCell>
                        <TableCell sx={cabecalho}>
                            <Box sx={{ display: "flex", alignItems: "center" }}>
                                <Checkbox
                                    size="small"
                                    checked={aplicaveis.length > 0 && aprovadas === aplicaveis.length}
                                    indeterminate={aprovadas > 0 && aprovadas < aplicaveis.length}
                                    disabled={desabilitada || aplicaveis.length === 0}
                                    onChange={(evento) => aoAprovarTodas(evento.target.checked)}
                                    slotProps={{ input: { "aria-label": "Aprovar todas" } }}
                                    sx={{ p: 0.5 }}
                                />
                                Aprovar
                            </Box>
                        </TableCell>
                    </TableRow>
                </TableHead>

                <TableBody>
                    {linhas.map((linha) => {
                        const { descricao, unidade } = descricaoDe(linha.tagName);

                        return (
                            <TableRow key={linha.tagName} hover data-linha={linha.tagName} sx={{ verticalAlign: "top" }}>
                                <TableCell>
                                    <Box sx={{ display: "flex", alignItems: "center", gap: 0.5 }}>
                                        <Typography sx={{ fontWeight: 600, color: "text.primary" }}>
                                            {tagCurta(linha.tagName)}
                                        </Typography>
                                        <IconeEstadosPoucos linha={linha} />
                                    </Box>
                                    <Link
                                        component={RouterLink}
                                        to={caminhoTreinoComGrafico(linha)}
                                        target="_blank"
                                        rel="noopener"
                                        variant="caption"
                                        color="text.secondary"
                                        sx={{ whiteSpace: "nowrap" }}
                                    >
                                        ver com gráfico
                                    </Link>
                                </TableCell>
                                <TableCell sx={{ color: "text.secondary", minWidth: 160 }}>{descricao || "—"}</TableCell>
                                <TableCell sx={{ minWidth: 220 }}>
                                    <FaixaDaLinha linha={linha} unidade={unidade} />
                                </TableCell>
                                <TableCell sx={{ minWidth: 200 }}>
                                    <AvisosDaLinha linha={linha} />
                                </TableCell>
                                <TableCell sx={{ minWidth: 150 }}>
                                    <AprovarDaLinha
                                        linha={linha}
                                        agora={agora}
                                        desabilitada={desabilitada}
                                        aoAprovar={aoAprovar}
                                        aoRefazer={aoRefazer}
                                    />
                                </TableCell>
                            </TableRow>
                        );
                    })}
                </TableBody>
            </Table>
        </Box>
    );
}

export default TabelaPreviasLote;
