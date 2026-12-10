import { useEffect, useMemo, useState } from "react";
import { Link as RouterLink } from "react-router-dom";
import {
    Alert,
    Box,
    Button,
    Card,
    CardContent,
    Chip,
    CircularProgress,
    Link,
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableRow,
    Typography,
} from "@mui/material";

import CompareArrowsIcon from "@mui/icons-material/CompareArrows";
import CircleIcon from "@mui/icons-material/Circle";
import VisibilityIcon from "@mui/icons-material/Visibility";

import NomeTag from "../../components/NomeTag/NomeTag";
import SectionTitle from "../../components/SectionTitle/SectionTitle";
import { useCliente } from "../../contexts/ClienteContext";
import type { ComparacaoClp as Comparacao, EventoComparacao } from "../../services/comparacaoClp";
import { comparacaoClpModoFake, lerComparacaoClp } from "../../services/comparacaoClp";
import { mensagemDeErro } from "../../services/treinoPerfil";
import { enderecoDoAviso } from "../../utils/episodiosAnomalia";
import { formatarValor } from "../../utils/numero";
import type { Periodo } from "../Configuracao/TreinoPerfil/formatar";
import { duracaoEmHoras, formatarDataHora, periodoValidadoConfigurado, ultimas24Horas } from "../Configuracao/TreinoPerfil/formatar";
import SeletorPeriodo from "../Configuracao/TreinoPerfil/SeletorPeriodo";

// Trava do período: até 7 dias, como nas outras telas que leem histórico.
const DIAS_MAXIMOS = 7;

// Só no modo de dados falsos: o caso do teste de 02/12 (comparacaoClp.fake.ts).
const CASO_EXEMPLO: Periodo = { inicio: "2026-12-02T16:00", fim: "2026-12-02T18:00" };

const TEXTO_SO_IA = "Pode ser previsão ou alarme falso; abra o diagnóstico.";

// Cor de cada origem (nomes da paleta do tema): IA em azul, CLP em âmbar.
const COR_ORIGEM = { IA: "info", CLP: "warning" } as const;

interface Resposta {
    pedido: Periodo;
    resultado: Comparacao | null;
    // Texto do 400 (período recusado pela API) ou da falha de leitura.
    erro: string | null;
    periodoRecusado: boolean;
}

// O que impede a consulta; null = pode consultar.
function problemaDoPeriodo(periodo: Periodo): string | null {
    const horas = duracaoEmHoras(periodo);
    if (horas === null) return "Preencha o início e o fim.";
    if (horas <= 0) return "O fim deve ser depois do início.";
    if (horas > DIAS_MAXIMOS * 24) return `O período pode ter no máximo ${DIAS_MAXIMOS} dias.`;
    if (new Date(periodo.fim).getTime() > Date.now() + 60_000) return "O fim não pode estar no futuro.";
    return null;
}

// diferencaMin: positivo = IA antes, negativo = CLP antes, 0 = mesmo minuto. Na IA com vários alarmes, a
// diferença é para o primeiro (o mais cedo).
function textoDiferenca(evento: EventoComparacao): string {
    const minutos = evento.diferencaMin;
    if (evento.pares.length === 0) return evento.origem === "IA" ? "só a IA viu" : "só o CLP viu";
    if (minutos === null) return "—";
    const doPrimeiro = evento.origem === "IA" && evento.pares.length > 1 ? " (1º alarme)" : "";
    if (minutos === 0) return `ao mesmo tempo${doPrimeiro}`;
    const quantos = `${Math.abs(minutos).toLocaleString("pt-BR")} min`;
    return (minutos > 0 ? `IA ${quantos} antes` : `CLP ${quantos} antes`) + doPrimeiro;
}

// "1.253 mbar · CLP alarma abaixo de 450"; sem limite do CLP, só "2.500 mbar". Vazio nas linhas do CLP.
function valorELimite(evento: EventoComparacao): string {
    if (evento.origem !== "IA") return "";
    const partes: string[] = [];
    if (evento.valor !== null && evento.valor !== undefined) {
        partes.push(formatarValor(evento.valor) + (evento.unidade ? ` ${evento.unidade}` : ""));
    }
    if (evento.limiteClp) {
        partes.push(`CLP alarma ${evento.limiteClp.sentido} de ${formatarValor(evento.limiteClp.valor)}`);
    }
    return partes.join(" · ");
}

// Código do alarme como no CLP: 2 dígitos ("02", "18").
function codigoClp(codigo: number): string {
    return String(codigo).padStart(2, "0");
}

function hora(texto: string): string {
    const data = new Date(texto);
    return Number.isNaN(data.getTime())
        ? texto
        : data.toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
}

function Cartao({ titulo, valor, destaque, nota }: { titulo: string; valor: number; destaque?: boolean; nota?: string }) {
    return (
        <Card sx={destaque ? { borderColor: `${COR_ORIGEM.IA}.main` } : undefined}>
            <CardContent>
                <Typography
                    sx={{
                        color: destaque ? `${COR_ORIGEM.IA}.light` : "text.secondary",
                        fontSize: 13,
                        fontWeight: destaque ? 600 : 400,
                    }}
                >
                    {titulo}
                </Typography>
                <Typography
                    sx={{ fontWeight: 700, fontSize: destaque ? 32 : 24, fontVariantNumeric: "tabular-nums", mt: 0.5 }}
                >
                    {valor.toLocaleString("pt-BR")}
                </Typography>
                {nota && (
                    <Typography variant="body2" sx={{ color: "text.secondary", mt: 0.5 }}>
                        {nota}
                    </Typography>
                )}
            </CardContent>
        </Card>
    );
}

function Origem({ origem }: { origem: EventoComparacao["origem"] }) {
    return (
        <Chip
            size="small"
            label={origem}
            color={COR_ORIGEM[origem]}
            icon={<CircleIcon sx={{ fontSize: 9, "&&": { color: "inherit" } }} />}
            sx={{ fontWeight: 700 }}
        />
    );
}

function TagsDoEvento({ evento }: { evento: EventoComparacao }) {
    const tags = evento.origem === "IA" ? [evento.tag] : evento.tags;
    if (tags.length === 0) return <>—</>;
    return (
        <Box sx={{ display: "flex", flexDirection: "column", gap: 0.75 }}>
            {tags.map((tag) => (
                <span key={tag}>
                    <NomeTag tag={tag} duasLinhas />
                </span>
            ))}
        </Box>
    );
}

function descricaoDoEvento(evento: EventoComparacao): string {
    return evento.origem === "CLP" ? `Código ${codigoClp(evento.codigo)} · ${evento.descricao}` : evento.descricao;
}

function textoDoPar(par: EventoComparacao): string {
    return par.origem === "CLP" ? `CLP código ${codigoClp(par.codigo)} · ${hora(par.inicio)}` : `IA · ${hora(par.inicio)}`;
}

// Os eventos dos pares, em ordem de tempo (uma anomalia da IA pode ser par de vários alarmes do CLP).
function paresDo(evento: EventoComparacao, eventos: EventoComparacao[]): EventoComparacao[] {
    return eventos.filter((outro) => evento.pares.includes(outro.id));
}

// Menu IA → IA × Alarmes do CLP. Só leitura: o que a IA viu e o que o CLP alarmou no mesmo período, em pares.
// Contrato proposto (services/comparacaoClp.ts); com VITE_COMPARACAO_CLP_FAKE=1, dados falsos do teste de 02/12.
function ComparacaoClp() {
    const { clienteId } = useCliente();
    const periodoValidado = useMemo(() => periodoValidadoConfigurado(), []);

    // O da tela (campos) e o da consulta pedida; abre já consultando as últimas 24 horas.
    const [periodo, setPeriodo] = useState<Periodo>(() => ultimas24Horas());
    const [pedido, setPedido] = useState<Periodo>(periodo);
    const [resposta, setResposta] = useState<Resposta | null>(null);

    const problema = problemaDoPeriodo(periodo);
    // Vazio e fim antes do início o seletor já mostra; aqui só o resto da trava.
    const horas = duracaoEmHoras(periodo);
    const mostrarProblema = problema !== null && horas !== null && horas > 0;

    useEffect(() => {
        let ativo = true;

        lerComparacaoClp(clienteId, `${pedido.inicio}:00`, `${pedido.fim}:00`)
            .then((lido) => {
                if (!ativo) return;
                setResposta(
                    lido.tipo === "lido"
                        ? { pedido, resultado: lido.comparacao, erro: null, periodoRecusado: false }
                        : { pedido, resultado: null, erro: lido.erro, periodoRecusado: true }
                );
            })
            .catch((error) => {
                console.error("Erro ao ler a comparação com o CLP:", error);
                if (ativo) setResposta({ pedido, resultado: null, erro: mensagemDeErro(error), periodoRecusado: false });
            });

        return () => {
            ativo = false;
        };
    }, [clienteId, pedido]);

    // Enquanto a nova consulta não volta, a anterior continua na tela.
    const carregando = resposta?.pedido !== pedido;
    const resultado = resposta?.resultado ?? null;
    const erro = carregando ? null : (resposta?.erro ?? null);
    const periodoRecusado = resposta?.periodoRecusado ?? false;
    // O período da consulta que está na tela (o dos campos pode já ter mudado).
    const consultado = resposta?.pedido ?? null;

    const eventos = useMemo(
        () =>
            [...(resultado?.eventos ?? [])].sort(
                (a, b) => new Date(a.inicio).getTime() - new Date(b.inicio).getTime() || a.origem.localeCompare(b.origem) ||
                    a.id.localeCompare(b.id)
            ),
        [resultado]
    );
    const resumo = resultado?.resumo;

    return (
        <Box sx={{ color: "text.primary", maxWidth: 1100 }}>
            <SectionTitle
                titulo="IA × Alarmes do CLP"
                subtitulo={`Cliente ${clienteId}. O que a IA viu e o que o CLP alarmou no mesmo período, lado a lado.`}
                icon={<CompareArrowsIcon />}
            />

            {comparacaoClpModoFake && (
                <Alert variant="outlined" severity="warning" sx={{ mb: 2, color: "text.primary" }}>
                    Modo de dados falsos: nada vai para a API. Os eventos são os do teste de 02/12 (use o atalho
                    "Caso de 02/12").
                </Alert>
            )}

            <Box sx={{ mb: 3 }}>
                <SeletorPeriodo
                    periodo={periodo}
                    periodoValidado={periodoValidado}
                    simulando={carregando}
                    aoMudar={setPeriodo}
                    aoSimular={() => setPedido({ ...periodo })}
                    textoBotao="Comparar"
                    textoProcessando="Comparando…"
                    botaoDesabilitado={problema !== null}
                    legenda={null}
                    atalho={comparacaoClpModoFake ? { rotulo: "Caso de 02/12", periodo: CASO_EXEMPLO } : null}
                />
                {mostrarProblema && (
                    <Typography variant="body2" sx={{ color: "error.main", mt: 1 }}>
                        {problema}
                    </Typography>
                )}
            </Box>

            {erro && (
                <Alert variant="outlined" severity="error" sx={{ mb: 2, color: "text.primary" }}>
                    {periodoRecusado ? erro : `Não foi possível ler a comparação: ${erro}`}
                </Alert>
            )}

            {carregando && !resultado && (
                <Box sx={{ display: "flex", alignItems: "center", gap: 1, color: "text.secondary" }}>
                    <CircularProgress size={18} color="inherit" /> Lendo…
                </Box>
            )}

            {resumo && consultado && !resumo.configurado && (
                <Alert variant="outlined" severity="info" sx={{ color: "text.primary" }}>
                    Este cliente ainda não tem as tags de alarme do CLP no arquivo técnico, então não há alarmes para
                    comparar com a IA. Isso se configura na{" "}
                    <Link component={RouterLink} to="/configuracao/configuracao-tecnica">
                        Configuração técnica
                    </Link>
                    .
                </Alert>
            )}

            {resumo && consultado && resumo.configurado && (
                <>
                    <Typography variant="body2" sx={{ color: "text.secondary", mb: 1.5 }}>
                        De {formatarDataHora(consultado.inicio)} até {formatarDataHora(consultado.fim)}:{" "}
                        {resumo.anomaliasIa.toLocaleString("pt-BR")}{" "}
                        {resumo.anomaliasIa === 1 ? "anomalia da IA" : "anomalias da IA"} e{" "}
                        {resumo.alarmesClp.toLocaleString("pt-BR")}{" "}
                        {resumo.alarmesClp === 1 ? "alarme do CLP" : "alarmes do CLP"}.
                    </Typography>

                    <Box
                        sx={{
                            display: "grid",
                            gridTemplateColumns: { xs: "1fr 1fr", md: "repeat(5, 1fr)" },
                            gap: 2,
                            mb: 3,
                        }}
                    >
                        <Cartao titulo="IA antes do CLP" valor={resumo.iaAntes} destaque />
                        <Cartao titulo="Ao mesmo tempo" valor={resumo.juntos} />
                        <Cartao titulo="CLP antes" valor={resumo.clpAntes} />
                        <Cartao titulo="Só a IA viu" valor={resumo.soIa} destaque nota={TEXTO_SO_IA} />
                        <Cartao titulo="Só o CLP viu" valor={resumo.soClp} />
                    </Box>

                    {eventos.length === 0 ? (
                        <Typography color="text.secondary">Nenhuma anomalia nem alarme do CLP no período.</Typography>
                    ) : (
                        <Card>
                            <CardContent sx={{ overflowX: "auto" }}>
                                <Table>
                                    <TableHead>
                                        <TableRow>
                                            {[
                                                "Hora",
                                                "Origem",
                                                "Tag",
                                                "Descrição",
                                                "Valor / limite do CLP",
                                                "Par",
                                                "IA antes do CLP",
                                            ].map((titulo) => (
                                                <TableCell key={titulo}>{titulo}</TableCell>
                                            ))}
                                        </TableRow>
                                    </TableHead>
                                    <TableBody>
                                        {eventos.map((evento) => {
                                            const minutos = evento.pares.length > 0 ? evento.diferencaMin : null;
                                            const soIa = evento.origem === "IA" && evento.pares.length === 0;
                                            const pares = paresDo(evento, eventos);

                                            return (
                                                <TableRow key={evento.id} hover sx={{ verticalAlign: "top" }}>
                                                    <TableCell
                                                        sx={{
                                                            whiteSpace: "nowrap",
                                                            // Barra vertical na cor da origem, como a do risco em Anomalias.
                                                            boxShadow: (theme) =>
                                                                `inset 4px 0 0 ${theme.palette[COR_ORIGEM[evento.origem]].main}`,
                                                        }}
                                                    >
                                                        {hora(evento.inicio)}
                                                    </TableCell>
                                                    <TableCell>
                                                        <Origem origem={evento.origem} />
                                                    </TableCell>
                                                    <TableCell>
                                                        <TagsDoEvento evento={evento} />
                                                    </TableCell>
                                                    <TableCell sx={{ minWidth: 200 }}>
                                                        {descricaoDoEvento(evento)}
                                                        {evento.origem === "IA" && (
                                                            <Button
                                                                component={RouterLink}
                                                                to={enderecoDoAviso(
                                                                    evento.tag,
                                                                    evento.inicio,
                                                                    evento.anomaliaId
                                                                )}
                                                                size="small"
                                                                variant="outlined"
                                                                startIcon={<VisibilityIcon />}
                                                                sx={{ display: "flex", width: "fit-content", mt: 1, whiteSpace: "nowrap" }}
                                                            >
                                                                abrir o diagnóstico
                                                            </Button>
                                                        )}
                                                    </TableCell>
                                                    <TableCell sx={{ minWidth: 160 }}>{valorELimite(evento)}</TableCell>
                                                    <TableCell sx={{ whiteSpace: "nowrap", color: "text.secondary" }}>
                                                        {pares.length === 0
                                                            ? "—"
                                                            : pares.map((par) => <Box key={par.id}>{textoDoPar(par)}</Box>)}
                                                    </TableCell>
                                                    <TableCell sx={{ minWidth: 140 }}>
                                                        <Typography
                                                            variant="body2"
                                                            sx={{
                                                                fontWeight: minutos !== null && minutos > 0 ? 700 : 400,
                                                                color:
                                                                    minutos !== null && minutos > 0
                                                                        ? `${COR_ORIGEM.IA}.light`
                                                                        : "inherit",
                                                            }}
                                                        >
                                                            {textoDiferenca(evento)}
                                                        </Typography>
                                                        {soIa && (
                                                            <Typography variant="caption" sx={{ color: "text.secondary" }}>
                                                                {TEXTO_SO_IA}
                                                            </Typography>
                                                        )}
                                                    </TableCell>
                                                </TableRow>
                                            );
                                        })}
                                    </TableBody>
                                </Table>
                            </CardContent>
                        </Card>
                    )}
                </>
            )}
        </Box>
    );
}

export default ComparacaoClp;
