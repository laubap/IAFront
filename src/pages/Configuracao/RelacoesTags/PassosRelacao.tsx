import { Fragment } from "react";
import { Box, Button, Typography } from "@mui/material";

import type { SimulacaoRelacao, TagEstadoCadastrada } from "../../../services/relacoesTags";
import { formatarValor } from "../../../utils/numero";
import type { Periodo } from "../TreinoPerfil/formatar";
import { formatarDataHora } from "../TreinoPerfil/formatar";
import type { ResultadoAplicar } from "../TreinoPerfil/PassoAplicar";
import type { EstadoPasso } from "../TreinoPerfil/PassoGuiado";
import PassoGuiado from "../TreinoPerfil/PassoGuiado";
import { r2EmTexto } from "./formatarRelacao";
import { condicaoRotulada } from "../../../utils/rotulosEstado";
import PassoAplicarRelacao from "./PassoAplicarRelacao";
import PassoEntradasCondicao from "./PassoEntradasCondicao";
import PassoPeriodoRelacao from "./PassoPeriodoRelacao";
import PassoTagPrevista from "./PassoTagPrevista";
import PreviaRelacao from "./PreviaRelacao";
import type { CamposDinamica, LeituraDinamica } from "./respostaDinamica";
import { dinamicaEmTexto, dinamicaParaApi } from "./respostaDinamica";
import { AJUDA } from "./textosAjuda";
import { AJUDA_GRAVACAO } from "./textosGravacao";
import type { Etapa, Modo, PreviaPronta } from "./tipos";
import type { ItemCondicao } from "./validarRelacao";
import { lerValor } from "./validarRelacao";
import NomeTag from "../../../components/NomeTag/NomeTag";

export interface PassosRelacaoProps {
    clienteId: string;
    modo: Modo;
    etapa: Etapa;
    ocupado: boolean;
    aoIrPara: (etapa: Etapa) => void;
    aoCancelar: () => void;

    // ① Tag prevista e nome
    prevista: string;
    nome: string;
    nomeSugerido: string;
    nomeEditado: boolean;
    opcoesTags: string[];
    problemasPasso1: string[];
    aoMudarPrevista: (tag: string) => void;
    aoMudarNome: (nome: string) => void;
    aoUsarSugerido: () => void;

    // ② Entradas, condição e resposta no tempo
    entradas: string[];
    condicao: ItemCondicao[];
    tagsEstado: TagEstadoCadastrada[] | null;
    erroTagsEstado: string | null;
    periodoEstados: Periodo;
    origemPeriodo: string;
    dinamica: CamposDinamica;
    leituraDinamica: LeituraDinamica;
    problemasPasso2: string[];
    aoMudarEntradas: (entradas: string[]) => void;
    aoMudarCondicao: (condicao: ItemCondicao[]) => void;
    aoMudarDinamica: (campos: CamposDinamica) => void;
    aoLerDinamicaDeNovo: () => void;

    // ③ Período
    periodo: Periodo;
    periodoValidado: Periodo | null;
    simulando: boolean;
    simulacao: SimulacaoRelacao | null;
    erroSimulacao: string | null;
    aoMudarPeriodo: (periodo: Periodo) => void;
    aoGerarPrevia: () => void;

    // ④ Prévia
    previa: PreviaPronta | null;
    unidade?: string;
    restanteMs: number | null;

    // ⑤ Aplicar
    permitido: boolean;
    aplicando: boolean;
    resultadoAplicar: ResultadoAplicar | null;
    aoAplicar: () => Promise<void>;
    aoRecarregarEGerar: () => void;
}

function tituloDe(modo: Modo): string {
    if (modo.tipo === "recalibrar") return `Recalibrar: ${modo.relacao.nome}`;
    if (modo.tipo === "duplicar") return `Duplicar: ${modo.relacao.nome}`;
    return "Nova relação";
}

// Coluna guiada: ① tag prevista e nome → ② entradas e condição → ③ período → ④ prévia → ⑤ aplicar.
// Só o passo atual fica aberto; os feitos viram uma linha de resumo (padrão da tela de treino).
function PassosRelacao(props: PassosRelacaoProps) {
    const { modo, etapa, ocupado, aoIrPara, previa, resultadoAplicar } = props;
    const titulo = tituloDe(modo);

    const estado = (passo: Etapa): EstadoPasso => (passo < etapa ? "feito" : passo === etapa ? "atual" : "futuro");
    const alterar = (passo: Etapa) => (
        <Button size="small" color="inherit" disabled={ocupado} onClick={() => aoIrPara(passo)}>
            Alterar
        </Button>
    );

    const resumoCondicao = props.condicao.length
        ? condicaoRotulada(
              props.condicao.map((item) => ({ tag: item.tag, numero: lerValor(item.valor) ?? Number.NaN })),
              props.tagsEstado
          ).join(" · ")
        : "qualquer estado";

    return (
        <Box component="section" aria-label={titulo}>
            <Box sx={{ display: "flex", alignItems: "center", gap: 1, mb: 1.5, flexWrap: "wrap" }}>
                <Typography component="h2" sx={{ fontWeight: 600, fontSize: 17, flexGrow: 1 }}>
                    {titulo}
                </Typography>
                <Button size="small" color="inherit" disabled={ocupado} onClick={props.aoCancelar}>
                    Cancelar
                </Button>
            </Box>

            {modo.tipo === "duplicar" && (
                <Typography variant="body2" sx={{ color: "text.secondary", mb: 1.5 }}>
                    Tag prevista, entradas, resposta no tempo e período copiados. Escolha a condição da outra
                    situação; a relação original não muda.
                </Typography>
            )}

            <Box sx={{ display: "flex", flexDirection: "column", gap: 1.5 }}>
                <PassoGuiado
                    numero={1}
                    titulo="Tag prevista"
                    ajuda={AJUDA.tagPrevista}
                    estado={estado(0)}
                    resumo={
                        <>
                            <Box component="span" sx={{ color: "text.primary", fontWeight: 600 }}>
                                <NomeTag tag={props.prevista} />
                            </Box>{" "}
                            · nome: {props.nome}
                        </>
                    }
                    acoes={alterar(0)}
                >
                    <PassoTagPrevista
                        prevista={props.prevista}
                        fixa={modo.tipo === "recalibrar"}
                        opcoes={props.opcoesTags}
                        nome={props.nome}
                        nomeSugerido={props.nomeSugerido}
                        nomeEditado={props.nomeEditado}
                        problemas={props.problemasPasso1}
                        aoMudarPrevista={props.aoMudarPrevista}
                        aoMudarNome={props.aoMudarNome}
                        aoUsarSugerido={props.aoUsarSugerido}
                        aoContinuar={() => aoIrPara(1)}
                    />
                </PassoGuiado>

                <PassoGuiado
                    numero={2}
                    titulo="Entradas e condição"
                    ajuda={AJUDA.entradas}
                    estado={estado(1)}
                    resumo={
                        <>
                            entradas:{" "}
                            <Box component="span" sx={{ color: "text.primary" }}>
                                {props.entradas.length === 0
                                    ? "—"
                                    : props.entradas.map((tag, indice) => (
                                          <Fragment key={tag}>
                                              {indice > 0 && ", "}
                                              <NomeTag tag={tag} />
                                          </Fragment>
                                      ))}
                            </Box>{" "}
                            · condição: {resumoCondicao} · {dinamicaEmTexto(dinamicaParaApi(props.dinamica))}
                        </>
                    }
                    acoes={alterar(1)}
                >
                    <PassoEntradasCondicao
                        clienteId={props.clienteId}
                        prevista={props.prevista}
                        entradas={props.entradas}
                        opcoesTags={props.opcoesTags}
                        condicao={props.condicao}
                        tagsEstado={props.tagsEstado}
                        erroTagsEstado={props.erroTagsEstado}
                        periodoEstados={props.periodoEstados}
                        origemPeriodo={props.origemPeriodo}
                        periodo={props.periodo}
                        dinamica={props.dinamica}
                        leituraDinamica={props.leituraDinamica}
                        problemas={props.problemasPasso2}
                        ocupado={ocupado}
                        aoMudarEntradas={props.aoMudarEntradas}
                        aoMudarCondicao={props.aoMudarCondicao}
                        aoMudarDinamica={props.aoMudarDinamica}
                        aoLerDinamicaDeNovo={props.aoLerDinamicaDeNovo}
                        aoContinuar={() => aoIrPara(2)}
                    />
                </PassoGuiado>

                <PassoGuiado
                    numero={3}
                    titulo="Período"
                    ajuda={AJUDA.periodo}
                    estado={estado(2)}
                    resumo={
                        `de ${formatarDataHora(`${props.periodo.inicio}:00`)} ` +
                        `até ${formatarDataHora(`${props.periodo.fim}:00`)}`
                    }
                    acoes={alterar(2)}
                >
                    <PassoPeriodoRelacao
                        periodo={props.periodo}
                        periodoValidado={props.periodoValidado}
                        simulando={props.simulando}
                        simulacao={props.simulacao}
                        erroSimulacao={props.erroSimulacao}
                        temPrevia={previa !== null}
                        aoMudarPeriodo={props.aoMudarPeriodo}
                        aoGerarPrevia={props.aoGerarPrevia}
                        aoVerPrevia={() => aoIrPara(3)}
                    />
                </PassoGuiado>

                <PassoGuiado
                    numero={4}
                    titulo="Prévia"
                    ajuda={AJUDA.previa}
                    estado={estado(3)}
                    resumo={
                        previa &&
                        `tolerância ± ${formatarValor(previa.candidato.toleranciaDesvio)} · ` +
                            `R² ${r2EmTexto(previa.candidato.r2)} · ` +
                            (previa.avisos.length === 0
                                ? "nenhum ponto de atenção"
                                : `${previa.avisos.length} ponto(s) de atenção`)
                    }
                    acoes={
                        etapa < 5 && (
                            <Button size="small" color="inherit" disabled={ocupado} onClick={() => aoIrPara(3)}>
                                Ver de novo
                            </Button>
                        )
                    }
                >
                    {previa && (
                        <PreviaRelacao
                            previa={previa}
                            tagsEstado={props.tagsEstado ?? []}
                            unidade={props.unidade}
                            restanteMs={props.restanteMs}
                            desabilitado={ocupado}
                            aoGerarDeNovo={props.aoGerarPrevia}
                            aoEscolherOutroPeriodo={() => aoIrPara(2)}
                            aoContinuar={() => aoIrPara(4)}
                        />
                    )}
                </PassoGuiado>

                <PassoGuiado
                    numero={5}
                    titulo="Aplicar"
                    ajuda={AJUDA_GRAVACAO.aplicar}
                    estado={estado(4)}
                    resumo={
                        resultadoAplicar?.tipo === "aplicado" && (
                            <>
                                <Box component="span" sx={{ color: "success.main", fontWeight: 600 }}>
                                    Aplicada em {formatarDataHora(resultadoAplicar.hora)}
                                </Box>{" "}
                                · relação ativa
                            </>
                        )
                    }
                >
                    {previa && (
                        <PassoAplicarRelacao
                            previa={previa}
                            nome={props.nome}
                            restanteMs={props.restanteMs}
                            permitido={props.permitido}
                            processando={props.aplicando}
                            resultado={resultadoAplicar}
                            aoAplicar={props.aoAplicar}
                            aoGerarOutra={props.aoGerarPrevia}
                            aoRecarregarEGerar={props.aoRecarregarEGerar}
                        />
                    )}
                </PassoGuiado>
            </Box>
        </Box>
    );
}

export default PassosRelacao;
