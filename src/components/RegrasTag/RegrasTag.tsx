import { Fragment } from "react";
import type { ReactNode } from "react";
import { Box, Chip, Tooltip, Typography } from "@mui/material";

import Ajuda from "../../pages/Configuracao/TreinoPerfil/Ajuda";
import NomeTag from "../NomeTag/NomeTag";
import type { RegrasDaTag } from "../../services/regrasTags";
import type { DadosDescricaoTag } from "../../utils/nomeTag";
import { descricaoSemUnidade } from "../../utils/nomeTag";
import { lerPares } from "../../utils/paresTagNumero";
import { numeroDoEstado, rotuloNaLista } from "../../utils/rotulosEstado";
import { leituraComUnidade, lerUnidade, valorConvertido } from "../../utils/unidade";

// Conteúdo do bloco "Regras desta tag" (lista de Tags), só leitura.
// regras null/undefined = a tag não tem nenhuma regra cadastrada.

const AJUDA = {
    somenteRegras:
        "Os detectores do perfil (média, desvio, picos) não rodam para esta tag. Valem só as regras: " +
        "faixa válida, estado do equipamento, contador de vida e valor congelado.",
    faixaValida:
        "Escala do instrumento. Leitura fora dela quer dizer falha do instrumento ou do sinal, não do processo.",
    estadoEquipamento: "A tag mostra em que estado o equipamento está. Os estados de alerta geram aviso.",
    contadorVida:
        "Número que o equipamento aumenta sem parar, como sinal de vida. Se ele parar de subir, o equipamento " +
        "ou a comunicação parou.",
    valorCongelado: "Valor que não muda por muito tempo pode ser sensor travado ou comunicação parada.",
    balancoMassa:
        "Compara o nível com o que entra e sai. Se o nível cai mais do que as vazões explicam, avisa " +
        "(por exemplo, um vazamento).",
    relacoes:
        "Prevista: a IA estima esta tag a partir de outras e avisa quando o valor medido se afasta do estimado. " +
        "Entrada: esta tag ajuda a estimar outra.",
};

const numero = (valor: number) => valor.toLocaleString("pt-BR", { maximumFractionDigits: 3 });

// "Falha (4)"; sem rótulo, só o número.
function estadoComNumero(valor: number, rotulo: string | null): string {
    return rotulo ? `${rotulo} (${numeroDoEstado(valor)})` : numeroDoEstado(valor);
}

function Situacao({ ligada }: { ligada: boolean }) {
    return ligada ? (
        <Chip size="small" color="success" variant="outlined" label="ligada" />
    ) : (
        <Chip size="small" variant="outlined" label="cadastrada, desligada" />
    );
}

function Item({ titulo, ajuda, situacao, children }: { titulo: string; ajuda: string; situacao?: ReactNode; children: ReactNode }) {
    return (
        <Box>
            <Box sx={{ display: "flex", alignItems: "center", gap: 0.75, flexWrap: "wrap" }}>
                <Typography sx={{ fontWeight: 600, color: "text.primary" }}>{titulo}</Typography>
                <Ajuda texto={ajuda} />
                {situacao}
            </Box>
            <Box sx={{ color: "text.secondary" }}>{children}</Box>
        </Box>
    );
}

interface RegrasTagProps {
    regras: RegrasDaTag | null | undefined;
    carregando: boolean;
    erro: string | null;
    // Unidade da tag (catálogo do Bridge), para a faixa válida. Com escala ("% x10"), a faixa sai convertida.
    unidade?: string;
    // Descrição e unidade de outra tag (balanço de massa).
    dadosDe: (tag: string) => DadosDescricaoTag | undefined;
}

function RegrasTag({ regras, carregando, erro, unidade, dadosDe }: RegrasTagProps) {
    if (carregando) return <Typography color="text.secondary">Lendo as regras…</Typography>;
    if (erro) return <Typography color="text.secondary">Não foi possível ler as regras: {erro}</Typography>;

    const vazia =
        !regras ||
        (!regras.somenteRegras &&
            !regras.faixaValida &&
            !regras.estadoEquipamento &&
            !regras.contadorVida &&
            !regras.valorCongelado &&
            !regras.balancoMassa &&
            regras.relacoes.length === 0);

    if (vazia) return <Typography color="text.secondary">Nenhuma regra cadastrada para esta tag.</Typography>;

    const { faixaValida, estadoEquipamento, contadorVida, valorCongelado, balancoMassa, relacoes } = regras;

    return (
        <Box sx={{ display: "flex", flexDirection: "column", gap: 1.5 }}>
            {regras.somenteRegras && (
                <Item titulo="Só regras" ajuda={AJUDA.somenteRegras}>
                    A IA avalia esta tag só pelas regras abaixo, sem o perfil treinado.
                </Item>
            )}

            {faixaValida && (
                <Item titulo="Faixa válida" ajuda={AJUDA.faixaValida} situacao={<Situacao ligada={faixaValida.ligada} />}>
                    De <FaixaEmTexto minimo={faixaValida.minimo} maximo={faixaValida.maximo} unidade={unidade} />. Fora
                    disso é falha do instrumento.
                    {faixaValida.minimoIndicaFalha && faixaValida.maximoIndicaFalha
                        ? " Valor igual ao mínimo ou ao máximo também indica sensor travado."
                        : faixaValida.maximoIndicaFalha
                          ? " Valor igual ao máximo também indica sensor travado."
                          : faixaValida.minimoIndicaFalha
                            ? " Valor igual ao mínimo também indica sensor travado."
                            : ""}
                </Item>
            )}

            {estadoEquipamento && (
                <Item
                    titulo="Estado do equipamento"
                    ajuda={AJUDA.estadoEquipamento}
                    situacao={<Situacao ligada={estadoEquipamento.ligada} />}
                >
                    <Typography variant="body2">
                        Equipamento: {estadoEquipamento.equipamento ?? "não informado"}.
                    </Typography>
                    <Typography variant="body2">
                        Alerta em:{" "}
                        {estadoEquipamento.estadosAnomalos.length === 0
                            ? "nenhum estado"
                            : estadoEquipamento.estadosAnomalos
                                  .map((estado) =>
                                      estadoComNumero(
                                          estado.valor,
                                          estado.rotulo ?? rotuloNaLista(estadoEquipamento.rotulos, estado.valor)
                                      )
                                  )
                                  .join(" · ")}
                    </Typography>
                    {estadoEquipamento.rotulos.length > 0 && (
                        <Typography variant="body2">
                            Estados: {estadoEquipamento.rotulos.map((r) => estadoComNumero(r.valor, r.rotulo)).join(" · ")}
                        </Typography>
                    )}
                </Item>
            )}

            {contadorVida && (
                <Item titulo="Contador de vida" ajuda={AJUDA.contadorVida} situacao={<Situacao ligada={contadorVida.ligada} />}>
                    Sobe {numero(contadorVida.avancoEsperadoPorMinuto)} por minuto
                    {contadorVida.valorMaximo !== null && contadorVida.valorMaximo !== undefined
                        ? ` e volta a 0 depois de ${numero(contadorVida.valorMaximo)}`
                        : ""}
                    .
                </Item>
            )}

            {valorCongelado && (
                <Item titulo="Valor congelado" ajuda={AJUDA.valorCongelado} situacao={<Situacao ligada={valorCongelado.ligada} />}>
                    Alerta se o valor ficar igual por {numero(valorCongelado.minimoMinutos)} min ou mais.
                </Item>
            )}

            {balancoMassa && (
                <Item titulo="Balanço de massa" ajuda={AJUDA.balancoMassa} situacao={<Situacao ligada={balancoMassa.ligada} />}>
                    <BalancoEmTexto
                        papel={balancoMassa.papel}
                        fluxos={balancoMassa.fluxos}
                        tagNivel={balancoMassa.tagNivel ?? null}
                        dadosDe={dadosDe}
                    />
                </Item>
            )}

            {relacoes.length > 0 && (
                <Item titulo="Relações entre tags" ajuda={AJUDA.relacoes}>
                    {relacoes.map((relacao) => (
                        <Box key={`${relacao.papel}-${relacao.id}`} sx={{ display: "flex", alignItems: "center", gap: 1, mt: 0.5 }}>
                            <Typography variant="body2">
                                {relacao.papel === "prevista" ? "Prevista em" : "Entrada em"} “{relacao.nome}”
                            </Typography>
                            <Chip
                                size="small"
                                variant="outlined"
                                color={relacao.ativa ? "success" : "default"}
                                label={relacao.ativa ? "ativa" : "inativa"}
                            />
                        </Box>
                    ))}
                </Item>
            )}
        </Box>
    );
}

// "0 a 100 %" (unidade "% x10"); a dica do mouse mostra a faixa como vem na leitura. Sem escala, sem dica.
function FaixaEmTexto({ minimo, maximo, unidade }: { minimo: number; maximo: number; unidade?: string }) {
    const { fator } = lerUnidade(unidade);
    const faixa = `${numero(minimo / fator)} a ${valorConvertido(maximo, unidade)}`;
    if (fator === 1) return <>{faixa}</>;

    return (
        <Tooltip title={`Na leitura: ${numero(minimo)} a ${leituraComUnidade(maximo, unidade)}`}>
            <span>{faixa}</span>
        </Tooltip>
    );
}

type DadosDe = RegrasTagProps["dadosDe"];

function BalancoEmTexto({
    papel,
    fluxos,
    tagNivel,
    dadosDe,
}: {
    papel: "nivel" | "vazao";
    fluxos: string;
    tagNivel: string | null;
    dadosDe: DadosDe;
}) {
    const pares = lerPares(fluxos);
    const entram = pares.filter((par) => par.numero > 0).map((par) => par.tag);
    const saem = pares.filter((par) => par.numero < 0).map((par) => par.tag);

    return (
        <>
            <Typography variant="body2">
                {papel === "nivel" ? "Esta tag é o nível do reservatório." : "Esta tag é uma das vazões do balanço."}
            </Typography>
            {papel === "vazao" && tagNivel && (
                <Typography variant="body2">
                    Balanço de nível: <ListaTags tags={[tagNivel]} dadosDe={dadosDe} />
                </Typography>
            )}
            <Typography variant="body2">
                Entra: <ListaTags tags={entram} dadosDe={dadosDe} />
            </Typography>
            <Typography variant="body2">
                Sai: <ListaTags tags={saem} dadosDe={dadosDe} />
            </Typography>
        </>
    );
}

// "Vazão de entrada (TAG26), TAG27": descrição e código, ou só o código sem descrição; vazia: "—".
function ListaTags({ tags, dadosDe }: { tags: string[]; dadosDe: DadosDe }) {
    if (tags.length === 0) return <>—</>;

    return (
        <>
            {tags.map((tag, indice) => {
                const descricao = descricaoSemUnidade(dadosDe(tag));
                return (
                    <Fragment key={tag}>
                        {indice > 0 && ", "}
                        {descricao ? (
                            <>
                                {descricao} (<NomeTag tag={tag} semDescricao />)
                            </>
                        ) : (
                            <NomeTag tag={tag} />
                        )}
                    </Fragment>
                );
            })}
        </>
    );
}

export default RegrasTag;
