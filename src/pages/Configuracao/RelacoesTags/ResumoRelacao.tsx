import { useState } from "react";
import type { ReactNode } from "react";
import { Alert, AlertTitle, Box, Button, Chip, CircularProgress, Tooltip, Typography } from "@mui/material";
import CircleIcon from "@mui/icons-material/Circle";

import type { RelacaoTag, RelacaoTagConsulta, TagEstadoCadastrada } from "../../../services/relacoesTags";
import Ajuda from "../TreinoPerfil/Ajuda";
import ConfirmarAlteracaoDialog from "../TreinoPerfil/ConfirmarAlteracaoDialog";
import { COR, RAIO } from "../TreinoPerfil/estilo";
import { formatarValor } from "../../../utils/numero";
import { formatarDataHora } from "../TreinoPerfil/formatar";
import type { ResultadoVoltar } from "../TreinoPerfil/VoltarAnterior";
import VoltarAnteriorDialog, { AvisoResultadoVoltar, BotaoVoltar } from "../TreinoPerfil/VoltarAnterior";
import { contaEmTexto, lerPares, r2EmTexto, tagsDasEntradas } from "./formatarRelacao";
import { condicaoEmTextoRotulada } from "../../../utils/rotulosEstado";
import AvisoTrava from "../../../components/AvisoTrava/AvisoTrava";
import { LegendaTags } from "../../../components/NomeTag/NomeTag";
import { useCliente } from "../../../contexts/ClienteContext";
import { tagComDescricao } from "../../../utils/nomeTag";
import { dinamicaEmTexto } from "./respostaDinamica";
import { AJUDA_GRAVACAO, origemEmTexto, TEXTOS_VOLTAR_RELACAO, TRAVA_RELACAO } from "./textosGravacao";

export type ResultadoAtivacao =
    | { tipo: "feito"; ativar: boolean; alterado: boolean; hora: string }
    | { tipo: "mudou" | "erro"; mensagem: string };

interface ResumoRelacaoProps {
    // undefined = lendo; null = não encontrada.
    consulta: RelacaoTagConsulta | null | undefined;
    erro: string | null;
    // Para os rótulos dos estados na condição.
    tagsEstado: TagEstadoCadastrada[] | null;
    unidade?: string;
    permitido: boolean;
    // Outra gravação ou prévia em andamento.
    desabilitado: boolean;
    processando: "voltar" | "ativacao" | "apagar" | null;
    resultadoVoltar: ResultadoVoltar | null;
    resultadoAtivacao: ResultadoAtivacao | null;
    aoVoltar: () => Promise<void>;
    aoMudarAtivacao: (ativar: boolean) => Promise<void>;
    // Apagar (só relação inativa). A rota existe (hoje só no modo falso); sem ela, o botão não aparece.
    apagarDisponivel: boolean;
    // Trava do apagar (no modo falso não chama a API: fica liberado).
    permitidoApagar: boolean;
    aoApagar: () => Promise<void>;
    aoRecarregar: () => void;
    aoFechar: () => void;
}

type Dialogo = "voltar" | "ativar" | "desativar" | "apagar" | null;

export const TEXTO_APAGAR_RELACAO =
    "A relação sai da lista e o nome fica livre. O histórico das anomalias antigas é mantido.";

// O que acontece ao confirmar ativar/desativar (ou que nada muda, se já está assim).
function textoDialogoAtivacao(relacao: RelacaoTag, ativar: boolean, nomeDaTag: string): string {
    if (relacao.ativo === ativar) {
        const situacao = relacao.ativo ? "ativa" : "inativa";
        return `A relação ${relacao.nome} já está ${situacao}: confirmar não muda nada.`;
    }
    return ativar
        ? `A IA volta a usar a relação ${relacao.nome} na tag ${nomeDaTag}.`
        : `A relação ${relacao.nome} fica guardada, mas a IA deixa de usá-la. Dá para ativar de novo depois.`;
}

function comUnidade(texto: string, unidade?: string) {
    return unidade ? `${texto} ${unidade}` : texto;
}

function periodoEmTexto(inicio: string | null, fim: string | null): string {
    return inicio && fim ? `${formatarDataHora(inicio)} a ${formatarDataHora(fim)}` : "período não informado";
}

type Descrevivel = Pick<RelacaoTag, "toleranciaDesvio" | "r2" | "ativo" | "periodoInicio" | "periodoFim">;

// O que a detecção usa: tolerância, R² e período (e a situação, quando pedida).
function descricao(r: Descrevivel, u?: string, comSituacao = false) {
    return (
        `tolerância ${comUnidade(`± ${formatarValor(r.toleranciaDesvio)}`, u)}, R² ${r2EmTexto(r.r2)}` +
        (comSituacao ? `, ${r.ativo ? "ativa" : "inativa"}` : "") +
        `, calibrada com ${periodoEmTexto(r.periodoInicio, r.periodoFim)}`
    );
}

// "Rótulo: valor" em uma linha (como no resumo do perfil da tela de treino).
function Linha({ rotulo, children }: { rotulo: string; children: ReactNode }) {
    return (
        <Typography variant="body2" sx={{ color: "text.primary" }}>
            <Box component="span" sx={{ color: "text.secondary" }}>
                {rotulo}:
            </Box>{" "}
            {children}
        </Typography>
    );
}

// Botão que grava; desabilitado, a dica explica o motivo (trava ou outra ação em andamento).
function BotaoGravar({
    texto,
    motivo,
    desabilitado,
    aoClicar,
}: {
    texto: string;
    motivo: string | null;
    desabilitado: boolean;
    aoClicar: () => void;
}) {
    const botao = (
        <Button size="small" color="inherit" disabled={Boolean(motivo) || desabilitado} onClick={aoClicar}>
            {texto}
        </Button>
    );
    return motivo ? (
        <Tooltip title={motivo} arrow>
            <span>{botao}</span>
        </Tooltip>
    ) : (
        botao
    );
}

// Relação escolhida na lista: o que vale hoje, a versão anterior e as ações que gravam
// (voltar ao anterior; ativar ou desativar, num botão só). Toda ação pede confirmação.
// "Nada alterado" (alterado = false) continua tratado: acontece se outra pessoa já mudou a
// relação para o mesmo estado sem mudar o carimbo que esta tela tem.
function ResumoRelacao({
    consulta,
    erro,
    tagsEstado,
    unidade,
    permitido,
    desabilitado,
    processando,
    resultadoVoltar,
    resultadoAtivacao,
    aoVoltar,
    aoMudarAtivacao,
    apagarDisponivel,
    permitidoApagar,
    aoApagar,
    aoRecarregar,
    aoFechar,
}: ResumoRelacaoProps) {
    const { dadosDaTag } = useCliente();
    const [dialogo, setDialogo] = useState<Dialogo>(null);

    const relacao = consulta?.relacao ?? null;
    const anterior = consulta?.versaoAnterior ?? null;
    const ocupado = desabilitado || processando !== null;
    const motivoTrava = permitido ? null : `${TRAVA_RELACAO.texto}. ${TRAVA_RELACAO.dica}`;

    async function confirmarAtivacao(ativar: boolean) {
        await aoMudarAtivacao(ativar);
        setDialogo(null);
    }

    const recarregar = (
        <Button color="inherit" size="small" onClick={aoRecarregar}>
            Recarregar
        </Button>
    );

    return (
        <Box
            component="section"
            aria-label="Relação escolhida"
            sx={{ backgroundColor: COR.fundoBloco, border: `1px solid ${COR.borda}`, borderRadius: RAIO, p: 2, mb: 2 }}
        >
            <Box sx={{ display: "flex", alignItems: "center", gap: 1, flexWrap: "wrap", mb: 1 }}>
                <Typography component="h2" sx={{ fontWeight: 600, fontSize: 17, flexGrow: 1 }}>
                    Relação escolhida{relacao ? `: ${relacao.nome}` : ""}{" "}
                    {relacao && (
                        <Chip
                            size="small"
                            color={relacao.ativo ? "success" : "default"}
                            icon={<CircleIcon sx={{ fontSize: 9, "&&": { color: "inherit" } }} />}
                            label={relacao.ativo ? "ativa" : "inativa"}
                            sx={{ ml: 0.5 }}
                        />
                    )}
                </Typography>
                <Button size="small" color="inherit" disabled={processando !== null} onClick={aoFechar}>
                    Fechar
                </Button>
            </Box>

            {erro && (
                <Alert variant="outlined" severity="error" sx={{ color: "text.primary" }} action={recarregar}>
                    Não foi possível ler a relação: {erro}
                </Alert>
            )}

            {!erro && consulta === undefined && (
                <Box sx={{ display: "flex", alignItems: "center", gap: 1, color: "text.secondary" }}>
                    <CircularProgress size={16} color="inherit" /> Lendo a relação…
                </Box>
            )}

            {!erro && consulta === null && (
                <Alert variant="outlined" severity="warning" sx={{ color: "text.primary" }} action={recarregar}>
                    A relação não foi encontrada (pode ter sido apagada). Recarregue a lista.
                </Alert>
            )}

            {relacao && (
                <Box sx={{ display: "flex", flexDirection: "column", gap: 1.5 }}>
                    <Box sx={{ display: "flex", flexDirection: "column", gap: 0.5 }}>
                        <Linha rotulo="Conta">
                            <Box component="span" sx={{ fontFamily: "monospace" }}>
                                {contaEmTexto(relacao.tagName, relacao.intercepto, lerPares(relacao.entradas))}
                            </Box>
                        </Linha>
                        <LegendaTags tags={[relacao.tagName, ...tagsDasEntradas(relacao.entradas)]} />
                        <Linha rotulo="Condição">
                            {condicaoEmTextoRotulada(relacao.condicaoEstado, tagsEstado)}
                        </Linha>
                        {/* Sem τ (a maioria das relações), a linha não aparece. */}
                        {relacao.tauMinutos != null && (
                            <Linha rotulo="Resposta no tempo">{dinamicaEmTexto(relacao)}</Linha>
                        )}
                        <Linha rotulo="Hoje">{descricao(relacao, unidade)}</Linha>
                        <Linha rotulo="Versão anterior">
                            {anterior
                                ? `guardada em ${formatarDataHora(anterior.dataVersao)} ` +
                                  `(${origemEmTexto(anterior.origem)}): ${descricao(anterior, unidade, true)}`
                                : "nenhuma"}
                        </Linha>
                    </Box>

                    <Box sx={{ display: "flex", alignItems: "center", gap: 1, flexWrap: "wrap" }}>
                        <BotaoVoltar
                            temAnterior={Boolean(anterior)}
                            textoSemAnterior={TEXTOS_VOLTAR_RELACAO.semAnteriorBotao}
                            permitido={permitido}
                            trava={TRAVA_RELACAO}
                            desabilitado={ocupado}
                            aoClicar={() => setDialogo("voltar")}
                        />
                        <Ajuda texto={AJUDA_GRAVACAO.voltar} />

                        <Box sx={{ width: 12 }} />

                        {/* Um botão só, com a ação que muda algo (ativa → Desativar; inativa → Ativar). */}
                        <BotaoGravar
                            texto={relacao.ativo ? "Desativar" : "Ativar"}
                            motivo={motivoTrava}
                            desabilitado={ocupado}
                            aoClicar={() => setDialogo(relacao.ativo ? "desativar" : "ativar")}
                        />
                        <Ajuda texto={AJUDA_GRAVACAO.ativacao} />

                        {/* Apagar: só nas inativas (a API recusa a ativa com 409). */}
                        {apagarDisponivel && !relacao.ativo && (
                            <>
                                <Box sx={{ width: 12 }} />
                                <BotaoGravar
                                    texto="Apagar"
                                    motivo={permitidoApagar ? null : motivoTrava}
                                    desabilitado={ocupado}
                                    aoClicar={() => setDialogo("apagar")}
                                />
                                <Ajuda texto={TEXTO_APAGAR_RELACAO} />
                            </>
                        )}
                    </Box>

                    {!permitido && <AvisoTrava trava={TRAVA_RELACAO} />}

                    {resultadoVoltar && (
                        <AvisoResultadoVoltar
                            resultado={resultadoVoltar}
                            textos={TEXTOS_VOLTAR_RELACAO}
                            aoRecarregar={aoRecarregar}
                        />
                    )}

                    {resultadoAtivacao?.tipo === "feito" &&
                        (resultadoAtivacao.alterado ? (
                            <Alert variant="outlined" severity="success" sx={{ color: "text.primary" }}>
                                Relação {resultadoAtivacao.ativar ? "ativada" : "desativada"} em{" "}
                                {formatarDataHora(resultadoAtivacao.hora)}.{" "}
                                {resultadoAtivacao.ativar
                                    ? "A IA volta a usá-la a partir da próxima avaliação."
                                    : "A IA deixa de usá-la a partir da próxima avaliação; ela continua guardada."}
                            </Alert>
                        ) : (
                            <Alert
                                variant="outlined"
                                severity="info"
                                sx={{ color: "text.primary", borderColor: COR.borda }}
                            >
                                Nada alterado: a relação já estava {resultadoAtivacao.ativar ? "ativa" : "inativa"}.
                            </Alert>
                        ))}

                    {resultadoAtivacao?.tipo === "mudou" && (
                        <Alert variant="outlined" severity="error" sx={{ color: "text.primary" }} action={recarregar}>
                            <AlertTitle sx={{ color: "error.main" }}>{TEXTOS_VOLTAR_RELACAO.tituloMudou}</AlertTitle>
                            {TEXTOS_VOLTAR_RELACAO.textoMudou}
                        </Alert>
                    )}

                    {resultadoAtivacao?.tipo === "erro" && (
                        <Alert variant="outlined" severity="error" sx={{ color: "text.primary" }}>
                            Não foi possível {resultadoAtivacao.mensagem}
                        </Alert>
                    )}
                </Box>
            )}

            {relacao && anterior && (
                <VoltarAnteriorDialog
                    titulo={TEXTOS_VOLTAR_RELACAO.tituloDialogo}
                    resumo={
                        <>
                            Hoje: {descricao(relacao, unidade)}. Voltando, passa a valer a versão guardada em{" "}
                            {formatarDataHora(anterior.dataVersao)} ({origemEmTexto(anterior.origem)}):{" "}
                            <b>{descricao(anterior, unidade)}</b>.
                        </>
                    }
                    textoDesfazer={TEXTOS_VOLTAR_RELACAO.desfazerDialogo}
                    aberto={dialogo === "voltar"}
                    processando={processando === "voltar"}
                    aoConfirmar={() => void aoVoltar().then(() => setDialogo(null))}
                    aoFechar={() => setDialogo(null)}
                />
            )}

            {relacao && dialogo === "apagar" && (
                <ConfirmarAlteracaoDialog
                    aberto
                    titulo="Apagar a relação?"
                    textoConfirmar="Sim, apagar"
                    processando={processando === "apagar"}
                    aviso="Não dá para desfazer: para ter a relação de novo, crie outra."
                    aoConfirmar={() => void aoApagar().then(() => setDialogo(null))}
                    aoCancelar={() => setDialogo(null)}
                >
                    <Typography sx={{ mb: 1 }}>
                        Apagar a relação <b>{relacao.nome}</b> (inativa)?
                    </Typography>
                    <Typography>{TEXTO_APAGAR_RELACAO}</Typography>
                </ConfirmarAlteracaoDialog>
            )}

            {relacao && (dialogo === "ativar" || dialogo === "desativar") && (
                <ConfirmarAlteracaoDialog
                    aberto
                    titulo={dialogo === "ativar" ? "Ativar a relação?" : "Desativar a relação?"}
                    textoConfirmar={dialogo === "ativar" ? "Sim, ativar" : "Sim, desativar"}
                    processando={processando === "ativacao"}
                    aviso={relacao.ativo === (dialogo === "ativar") ? null : undefined}
                    aoConfirmar={() => void confirmarAtivacao(dialogo === "ativar")}
                    aoCancelar={() => setDialogo(null)}
                >
                    <Typography>
                        {textoDialogoAtivacao(
                            relacao,
                            dialogo === "ativar",
                            tagComDescricao(relacao.tagName, dadosDaTag(relacao.tagName))
                        )}
                    </Typography>
                </ConfirmarAlteracaoDialog>
            )}
        </Box>
    );
}

export default ResumoRelacao;
