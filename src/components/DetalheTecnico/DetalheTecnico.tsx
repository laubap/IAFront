import { useEffect, useState } from "react";
import type { ReactNode } from "react";
import { Alert, Box, Chip, CircularProgress, Tooltip, Typography } from "@mui/material";

import TroubleshootIcon from "@mui/icons-material/Troubleshoot";

import MensagemIA from "../MensagemIA/MensagemIA";
import { formatarDataHora } from "../../pages/Configuracao/TreinoPerfil/formatar";
import type { DetalheTecnico as Detalhe, EquipamentoDetalhe, ResultadoDetalhe } from "../../services/detalheTecnico";
import { lerDetalheTecnico, lerEquipamentoDaTag } from "../../services/detalheTecnico";
import { mensagemDeErro } from "../../services/treinoPerfil";
import { tagCurta, textoComTagsCurtas } from "../../utils/nomeTag";
import { formatarValor } from "../../utils/numero";
import GraficoDetalhe from "./GraficoDetalhe";
import type { LinhaViu } from "./linhasDetalhe";
import { duracaoEmTexto, equipamentoDoDetalhe, fraseDaFaixa, linhasDoQueViu, temGraficoNoDetalhe } from "./linhasDetalhe";

import { superficie } from "../../theme/theme";
const BORDA = `1px solid ${superficie.borda}`;
const quebrar = { overflowWrap: "anywhere" } as const;

interface DetalheTecnicoProps {
    // Leitura anômala pedida à API; null = nenhuma leitura deste item foi confirmada como anomalia.
    id: number | null;
    clienteId: string;
    tagName: string;
    escopo: "leitura" | "episodio";
    inicio: string;
    fim: string;
    // Avisa se esta seção tem o gráfico (false: quem chama mostra o outro).
    aoSaberDoGrafico?: (tem: boolean) => void;
}

function Bloco({ titulo, children }: { titulo: string; children: ReactNode }) {
    return (
        <Box sx={{ mt: 3 }}>
            <Typography component="h3" sx={{ fontWeight: 700, mb: 1 }}>
                {titulo}
            </Typography>
            {children}
        </Box>
    );
}

function Dado({ rotulo, valor, dica }: { rotulo: string; valor: string; dica?: string }) {
    return (
        <Box sx={{ minWidth: 0 }}>
            <Typography sx={{ color: "text.secondary", fontSize: 13 }}>{rotulo}</Typography>
            <Tooltip title={dica ?? ""} arrow>
                <Typography sx={{ fontWeight: 700, ...quebrar }}>{valor}</Typography>
            </Tooltip>
        </Box>
    );
}

function Cabecalho({ detalhe, equipamento }: { detalhe: Detalhe; equipamento: string | null }) {
    const { tag, episodio } = detalhe;
    const leitura = detalhe.dataHoraLeitura ?? detalhe.dataDeteccao;
    const inicio = episodio?.inicio ?? leitura;
    const fim = episodio?.fim ?? leitura;

    return (
        <Box sx={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(150px, 1fr))", gap: 2 }}>
            <Dado rotulo="Tag" valor={tagCurta(tag.tagName)} dica={tag.tagName} />
            <Dado rotulo="Descrição" valor={tag.descricao || "não informada"} />
            <Dado
                rotulo="Unidade"
                valor={tag.unidade || "sem unidade"}
                dica={tag.unidadeCatalogo ? `No catálogo: ${tag.unidadeCatalogo}` : undefined}
            />
            <Dado rotulo="Equipamento" valor={equipamento ?? "não informado"} />
            <Dado rotulo="Início" valor={formatarDataHora(inicio)} />
            <Dado rotulo="Fim" valor={episodio?.emAndamento ? "em andamento" : formatarDataHora(fim)} />
            <Dado
                rotulo="Duração"
                valor={duracaoEmTexto(inicio, fim) + (episodio?.emAndamento ? " até agora" : "")}
                dica={episodio ? `${episodio.leituras.toLocaleString("pt-BR")} leituras anômalas` : undefined}
            />
        </Box>
    );
}

// A nota (0 a 100) e as contagens ficam na dica do mouse.
function dicaDaLinha(linha: LinhaViu): string {
    return [
        linha.nota !== null ? `Nota ${linha.nota.toLocaleString("pt-BR", { maximumFractionDigits: 1 })} de 100` : null,
        linha.leiturasQueDisparou ? `apontou em ${linha.leiturasQueDisparou.toLocaleString("pt-BR")} leitura(s)` : null,
        linha.primeiroDisparo ? `desde ${formatarDataHora(linha.primeiroDisparo)}` : null,
    ]
        .filter(Boolean)
        .join(" · ");
}

function LinhaDoQueViu({ linha, clienteId }: { linha: LinhaViu; clienteId: string }) {
    return (
        <Box
            sx={{
                display: "flex",
                gap: 1.5,
                alignItems: "flex-start",
                borderTop: BORDA,
                py: 1,
                opacity: linha.disparou ? 1 : 0.75,
            }}
        >
            <Tooltip title={dicaDaLinha(linha)} arrow>
                <Chip
                    size="small"
                    variant="outlined"
                    color={linha.disparou ? "error" : "default"}
                    label={linha.disparou ? "apontou" : "não apontou"}
                    sx={{ width: 104, flexShrink: 0 }}
                />
            </Tooltip>
            <Box sx={{ minWidth: 0 }}>
                <Typography sx={quebrar}>
                    <b>{linha.nome}</b>{" "}
                    <Box component="span" sx={{ color: "text.secondary" }}>
                        ({linha.tipo.toLowerCase()})
                    </Box>
                    : {textoComTagsCurtas(linha.frase, clienteId)}
                </Typography>
                {linha.detalhes.length > 0 && (
                    <Box sx={{ display: "flex", flexWrap: "wrap", columnGap: 2, mt: 0.25 }}>
                        {linha.detalhes.map((detalhe, indice) => (
                            <Tooltip
                                key={indice}
                                title={
                                    detalhe.leitura === null
                                        ? ""
                                        : `Leitura: ${formatarValor(detalhe.leitura)}`
                                }
                                arrow
                            >
                                <Typography variant="body2" sx={{ color: "text.secondary" }}>
                                    {detalhe.texto}
                                </Typography>
                            </Tooltip>
                        ))}
                    </Box>
                )}
            </Box>
        </Box>
    );
}

function estadoDoEquipamento(equipamento: EquipamentoDetalhe): string {
    if (equipamento.leitura === null) return "sem leitura";
    return equipamento.rotulo ?? `estado ${equipamento.leitura.toLocaleString("pt-BR")}`;
}

function Planta({ detalhe }: { detalhe: Detalhe }) {
    const { equipamentos, outrasTags, clienteId } = detalhe;

    return (
        <>
            <Typography variant="body2" sx={{ color: "text.secondary", mb: 0.75 }}>
                Equipamentos no minuto da leitura
            </Typography>
            {equipamentos.length === 0 ? (
                <Typography variant="body2">Nenhum equipamento com estado cadastrado.</Typography>
            ) : (
                <Box sx={{ display: "flex", gap: 1, flexWrap: "wrap" }}>
                    {equipamentos.map((equipamento) => (
                        <Tooltip
                            key={equipamento.tagName}
                            title={
                                equipamento.dataHora
                                    ? `${tagCurta(equipamento.tagName)} às ${formatarDataHora(equipamento.dataHora)}`
                                    : tagCurta(equipamento.tagName)
                            }
                            arrow
                        >
                            <Chip
                                variant="outlined"
                                color={equipamento.anomalo ? "error" : "default"}
                                label={`${equipamento.equipamento ?? tagCurta(equipamento.tagName)}: ${estadoDoEquipamento(equipamento)}`}
                                sx={{
                                    height: "auto",
                                    "& .MuiChip-label": { whiteSpace: "normal", py: 0.5 },
                                    opacity: equipamento.leitura === null ? 0.65 : 1,
                                }}
                            />
                        </Tooltip>
                    ))}
                </Box>
            )}

            <Typography variant="body2" sx={{ color: "text.secondary", mt: 1.5, mb: 0.5 }}>
                Tags que alarmaram junto
            </Typography>
            {outrasTags.length === 0 ? (
                <Typography variant="body2">Nenhuma outra tag alarmou.</Typography>
            ) : (
                outrasTags.map((outra) => (
                    <Box key={`${outra.tagName}-${outra.idAnomalia}`} sx={{ borderTop: BORDA, py: 0.75 }}>
                        <Typography sx={quebrar}>
                            <b>{tagCurta(outra.tagName)}</b>
                            {outra.descricao && ` · ${outra.descricao}`}
                            <Box component="span" sx={{ color: "text.secondary" }}>
                                {" "}
                                desde {formatarDataHora(outra.inicio)}
                                {outra.mesmoMinuto && ", também no minuto desta leitura"}
                            </Box>
                        </Typography>
                        <Typography variant="body2" sx={{ color: "text.secondary", ...quebrar }}>
                            {textoComTagsCurtas(outra.mensagem, clienteId)}
                        </Typography>
                    </Box>
                ))
            )}
        </>
    );
}

function Conteudo({ detalhe, equipamento }: { detalhe: Detalhe; equipamento: string | null }) {
    const linhas = linhasDoQueViu(detalhe);
    const { serie, faixaNormal, episodio } = detalhe;
    const temGrafico = temGraficoNoDetalhe(detalhe);

    return (
        <>
            {!detalhe.unidadesDisponiveis && (
                <Alert variant="outlined" severity="warning" sx={{ mb: 2, color: "text.primary" }}>
                    As unidades não estão disponíveis agora: os valores estão na escala da leitura.
                </Alert>
            )}

            <Cabecalho detalhe={detalhe} equipamento={equipamento} />

            <Bloco titulo="O que a IA viu">
                {!detalhe.detalheDisponivel ? (
                    <Typography sx={{ color: "text.secondary" }}>
                        Esta anomalia é anterior à gravação do detalhe: não há como saber o que cada detector viu.
                    </Typography>
                ) : linhas.length === 0 ? (
                    <Typography sx={{ color: "text.secondary" }}>Nenhum detector ou regra para mostrar.</Typography>
                ) : (
                    linhas.map((linha) => (
                        <LinhaDoQueViu key={linha.chave} linha={linha} clienteId={detalhe.clienteId} />
                    ))
                )}
            </Bloco>

            <Bloco titulo="Como estava a planta">
                <Planta detalhe={detalhe} />
            </Bloco>

            <Bloco titulo="Gráfico">
                {temGrafico ? (
                    <GraficoDetalhe
                        serie={serie}
                        inicio={episodio?.inicio ?? detalhe.dataHoraLeitura ?? detalhe.dataDeteccao}
                        nome={tagCurta(detalhe.tag.tagName)}
                        degraus={detalhe.tag.tipo === "digital"}
                    />
                ) : (
                    <Typography sx={{ color: "text.secondary" }}>
                        {detalhe.detalheDisponivel
                            ? "Sem histórico desta tag no período (o Bridge não respondeu ou não tem os dados)."
                            : 'Anomalia anterior à gravação do detalhe: veja "Tendência da Tag", logo abaixo.'}
                    </Typography>
                )}
                {faixaNormal ? (
                    <Typography variant="body2" sx={{ color: "text.secondary", mt: 1, ...quebrar }}>
                        {textoComTagsCurtas(fraseDaFaixa(faixaNormal), detalhe.clienteId)}
                    </Typography>
                ) : (
                    detalhe.detalheDisponivel && (
                        <Typography variant="body2" sx={{ color: "text.secondary", mt: 1 }}>
                            Esta tag não tem faixa normal (digital, só com regras ou sem perfil treinado).
                        </Typography>
                    )
                )}
                {temGrafico && serie.faixas.some((faixa) => faixa.origem === "regime") && (
                    <Typography variant="body2" sx={{ color: "text.secondary" }}>
                        A faixa muda com a situação da planta; antes do início, ela é uma aproximação.
                    </Typography>
                )}
            </Bloco>

            <Bloco titulo="Mensagem">
                <MensagemIA mensagem={detalhe.mensagem} clienteId={detalhe.clienteId} />
            </Bloco>
        </>
    );
}

// Diagnóstico da anomalia, seção "Detalhe técnico" (IAApi, contrato das telas da demo, parte C), só leitura.
// Com o episódio em andamento, a leitura pedida muda: o conteúdo anterior fica na tela até o novo chegar.
function DetalheTecnico({ id, clienteId, tagName, escopo, inicio, fim, aoSaberDoGrafico }: DetalheTecnicoProps) {
    const [resultado, setResultado] = useState<ResultadoDetalhe | null>(null);
    const [erro, setErro] = useState<string | null>(null);
    const [equipamentoContexto, setEquipamentoContexto] = useState<string | null>(null);

    useEffect(() => {
        if (id === null) return;
        let ativo = true;

        lerDetalheTecnico({ id, clienteId, escopo, tagName, inicio, fim })
            .then((lido) => {
                if (!ativo) return;
                setResultado(lido);
                setErro(null);
                aoSaberDoGrafico?.(lido.tipo === "lido" && temGraficoNoDetalhe(lido.detalhe));
            })
            .catch((error) => {
                console.error("Erro ao ler o detalhe técnico:", error);
                if (ativo) setErro(mensagemDeErro(error));
            });

        return () => {
            ativo = false;
        };
    }, [id, clienteId, escopo, tagName, inicio, fim, aoSaberDoGrafico]);

    // Erro na 1ª leitura: sem gráfico aqui. Com um detalhe já na tela, o gráfico dele continua.
    const falhouSemDetalhe = erro !== null && resultado === null;
    useEffect(() => {
        if (falhouSemDetalhe) aoSaberDoGrafico?.(false);
    }, [falhouSemDetalhe, aoSaberDoGrafico]);

    const detalhe = resultado?.tipo === "lido" ? resultado.detalhe : null;
    const equipamentoDetalhe = detalhe ? equipamentoDoDetalhe(detalhe) : null;
    const buscarContexto = detalhe !== null && equipamentoDetalhe === null;

    useEffect(() => {
        if (!buscarContexto) return;
        let ativo = true;

        void lerEquipamentoDaTag(clienteId, tagName).then((lido) => {
            if (ativo) setEquipamentoContexto(lido);
        });

        return () => {
            ativo = false;
        };
    }, [buscarContexto, clienteId, tagName]);

    return (
        <Box
            component="section"
            aria-label="Detalhe técnico"
            sx={{ mt: 3, p: 3, borderRadius: 3, backgroundColor: superficie.card, border: BORDA }}
        >
            <Box sx={{ display: "flex", alignItems: "center", gap: 1, mb: 2 }}>
                <TroubleshootIcon color="primary" />
                <Typography variant="h6" sx={{ fontWeight: 800 }}>
                    Detalhe técnico
                </Typography>
            </Box>

            {id === null && (
                <Typography color="text.secondary">
                    Nenhuma leitura deste item foi confirmada como anomalia: não há detalhe técnico.
                </Typography>
            )}

            {id !== null && resultado === null && !erro && (
                <Box sx={{ display: "flex", alignItems: "center", gap: 1, color: "text.secondary" }}>
                    <CircularProgress size={18} color="inherit" /> Lendo o detalhe técnico…
                </Box>
            )}

            {erro && (
                <Alert variant="outlined" severity="error" sx={{ mb: detalhe ? 2 : 0, color: "text.primary" }}>
                    Não foi possível ler o detalhe técnico: {erro}
                </Alert>
            )}

            {resultado?.tipo === "nao_encontrada" && (
                <Typography color="text.secondary">A IAApi não tem o detalhe desta anomalia.</Typography>
            )}
            {resultado?.tipo === "sem_rota" && (
                <Typography color="text.secondary">Esta versão da IAApi ainda não tem o detalhe técnico.</Typography>
            )}

            {detalhe && <Conteudo detalhe={detalhe} equipamento={equipamentoDetalhe ?? equipamentoContexto} />}
        </Box>
    );
}

export default DetalheTecnico;
