import { useEffect, useState } from "react";
import type { ReactNode } from "react";
import { Alert, Box, Button, Chip, CircularProgress, Typography } from "@mui/material";

import PsychologyIcon from "@mui/icons-material/Psychology";
import RefreshIcon from "@mui/icons-material/Refresh";

import SectionTitle from "../../../components/SectionTitle/SectionTitle";
import { useCliente } from "../../../contexts/ClienteContext";
import type { DetectorIa, PainelIa, ParametroIa } from "../../../services/painelIa";
import { lerPainelIa, painelIaModoFake } from "../../../services/painelIa";
import { mensagemDeErro } from "../../../services/treinoPerfil";
import { COR, RAIO } from "../TreinoPerfil/estilo";
import { formatarDataHora } from "../TreinoPerfil/formatar";

const LARGURA_COLUNA = 1100;

const MOTIVOS: Record<string, string> = {
    chave_desligada: "chave desligada",
    cliente_fora_da_lista: "não ligado para este cliente",
    sem_modelo_treinado: "sem modelo treinado",
};

const numero = (valor: number) => valor.toLocaleString("pt-BR", { maximumFractionDigits: 1 });

function Secao({ titulo, texto, children }: { titulo: string; texto: string; children: ReactNode }) {
    return (
        <Box
            component="section"
            aria-label={titulo}
            sx={{ border: `1px solid ${COR.borda}`, borderRadius: RAIO, backgroundColor: COR.fundoBloco, p: 2, mb: 2 }}
        >
            <Typography component="h2" sx={{ fontWeight: 600, fontSize: 17 }}>
                {titulo}
            </Typography>
            <Typography variant="body2" sx={{ color: "text.secondary", mb: 1.5 }}>
                {texto}
            </Typography>
            {children}
        </Box>
    );
}

function Grupo({ titulo, texto, children }: { titulo: string; texto?: string; children: ReactNode }) {
    return (
        <Box sx={{ mt: 2, "&:first-of-type": { mt: 0 } }}>
            <Typography component="h3" sx={{ fontWeight: 600, color: "#93C5FD", mb: 0.5 }}>
                {titulo}
            </Typography>
            {texto && (
                <Typography variant="body2" sx={{ color: "text.secondary", mb: 0.5 }}>
                    {texto}
                </Typography>
            )}
            {children}
        </Box>
    );
}

// Uma linha: nome e descrição à esquerda, valor à direita.
function Linha({ nome, descricao, valor }: { nome: ReactNode; descricao: string; valor: ReactNode }) {
    return (
        <Box
            sx={{
                display: "flex",
                alignItems: "flex-start",
                justifyContent: "space-between",
                gap: 2,
                py: 1,
                borderTop: `1px solid ${COR.borda}`,
            }}
        >
            <Box sx={{ minWidth: 0 }}>
                <Typography component="div" sx={{ fontWeight: 600 }}>
                    {nome}
                </Typography>
                <Typography variant="body2" sx={{ color: "text.secondary", overflowWrap: "anywhere" }}>
                    {descricao}
                </Typography>
            </Box>
            <Box sx={{ textAlign: "right", flexShrink: 0, fontWeight: 600 }}>{valor}</Box>
        </Box>
    );
}

function Ligado({ ligado, motivo }: { ligado: boolean; motivo?: string | null }) {
    return ligado ? (
        <Chip size="small" color="success" variant="outlined" label="ligado" />
    ) : (
        <Chip size="small" variant="outlined" label={motivo ? `desligado: ${MOTIVOS[motivo] ?? motivo}` : "desligado"} />
    );
}

// Em quantas tags o detector vale. No Isolation Forest, a contagem é de tags com modelo.
function ondeVale(detector: DetectorIa): string {
    if (detector.tagsComRegra === null) return "todas as tags";
    const tags = `${numero(detector.tagsComRegra)} ${detector.tagsComRegra === 1 ? "tag" : "tags"}`;
    return detector.grupo === "regra" ? `${tags} com a regra` : `${tags} com modelo`;
}

function LinhaDetector({ detector }: { detector: DetectorIa }) {
    return (
        <Linha
            nome={detector.nome}
            descricao={detector.descricao}
            valor={
                <>
                    <Ligado ligado={detector.ligado} motivo={detector.motivoDesligado} />
                    <Typography variant="body2" sx={{ color: "text.secondary", mt: 0.5 }}>
                        {ondeVale(detector)}
                    </Typography>
                </>
            }
        />
    );
}

// Parâmetro com o nome do detector a que pertence (os da decisão não têm).
interface ParametroDaLinha {
    chave: string;
    detector: string | null;
    desligado: boolean;
    parametro: ParametroIa;
}

function LinhaParametro({ detector, desligado, parametro }: ParametroDaLinha) {
    return (
        <Linha
            nome={
                <>
                    {detector ? `${detector}: ${parametro.nome.toLowerCase()}` : parametro.nome}
                    {desligado && <Chip size="small" variant="outlined" label="detector desligado" sx={{ ml: 1 }} />}
                </>
            }
            descricao={parametro.descricao}
            valor={parametro.texto}
        />
    );
}

function parametrosDe(painel: PainelIa, serve: (tipo: string) => boolean): ParametroDaLinha[] {
    const daDecisao = painel.decisao.map((parametro) => ({
        chave: parametro.id,
        detector: null,
        desligado: false,
        parametro,
    }));
    const dosDetectores = painel.detectores.flatMap((detector) =>
        detector.parametros.map((parametro) => ({
            chave: `${detector.id}-${parametro.id}`,
            detector: detector.nome,
            desligado: !detector.ligado,
            parametro,
        }))
    );
    return [...daDecisao, ...dosDetectores].filter((linha) => serve(linha.parametro.tipo));
}

function Numero({ rotulo, valor }: { rotulo: string; valor: string }) {
    return (
        <Box sx={{ border: `1px solid ${COR.borda}`, borderRadius: RAIO, backgroundColor: COR.fundoBloco, px: 1.5, py: 1 }}>
            <Typography variant="body2" sx={{ color: "text.secondary" }}>
                {rotulo}
            </Typography>
            <Typography sx={{ fontWeight: 600, fontSize: 18 }}>{valor}</Typography>
        </Box>
    );
}

function Painel({ painel }: { painel: PainelIa }) {
    const { resumo } = painel;
    const daMedia = painel.detectores.filter((detector) => detector.grupo === "media");
    const deRegra = painel.detectores.filter((detector) => detector.grupo !== "media");
    const comPeso = daMedia.filter((detector) => detector.pesoPercentual !== null);
    // Um tipo que a tela não conhece entra nos limites, para nenhum item sumir.
    const limites = parametrosDe(painel, (tipo) => tipo !== "janela" && tipo !== "chave");
    const janelas = parametrosDe(painel, (tipo) => tipo === "janela");
    const chaves = parametrosDe(painel, (tipo) => tipo === "chave");

    return (
        <>
            <Box
                sx={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(140px, 1fr))", gap: 1.5, mb: 2 }}
            >
                <Numero rotulo="Tags monitoradas" valor={numero(resumo.tagsMonitoradas)} />
                <Numero rotulo="Com perfil treinado" valor={numero(resumo.tagsComPerfil)} />
                <Numero rotulo="Com regime" valor={numero(resumo.tagsComRegime)} />
                <Numero rotulo="Só com regras" valor={numero(resumo.tagsSomenteRegras)} />
                <Numero rotulo="Relações ativas" valor={numero(resumo.relacoesAtivas)} />
                <Numero
                    rotulo="Detectores ligados"
                    valor={`${numero(resumo.detectoresLigados)} de ${numero(resumo.detectoresTotal)}`}
                />
            </Box>

            <Secao titulo="Detectores" texto="O que a IA verifica a cada leitura.">
                <Grupo titulo="Entram na média" texto="Cada um dá uma nota; a média ponderada decide.">
                    {daMedia.map((detector) => (
                        <LinhaDetector key={detector.id} detector={detector} />
                    ))}
                </Grupo>
                <Grupo titulo="Regras" texto="Cada uma confirma sozinha a anomalia.">
                    {deRegra.map((detector) => (
                        <LinhaDetector key={detector.id} detector={detector} />
                    ))}
                </Grupo>
            </Secao>

            <Secao titulo="Pesos e limites" texto="Quanto cada detector conta e a partir de que ponto é anomalia.">
                {comPeso.length > 0 && (
                    <Grupo
                        titulo="Pesos na média"
                        texto="Detector que não se aplica à tag sai da conta, e o peso dele vai para os outros."
                    >
                        {comPeso.map((detector) => (
                            <Linha
                                key={detector.id}
                                nome={
                                    <>
                                        {detector.nome}
                                        {!detector.ligado && (
                                            <Chip size="small" variant="outlined" label="detector desligado" sx={{ ml: 1 }} />
                                        )}
                                    </>
                                }
                                descricao={detector.descricao}
                                valor={`${numero(detector.pesoPercentual ?? 0)} %`}
                            />
                        ))}
                    </Grupo>
                )}
                <Grupo titulo="Limites">
                    {limites.map((linha) => (
                        <LinhaParametro {...linha} key={linha.chave} />
                    ))}
                </Grupo>
            </Secao>

            <Secao titulo="Janelas" texto="Quanto tempo ou quantas leituras a IA olha.">
                {janelas.map((linha) => (
                    <LinhaParametro {...linha} key={linha.chave} />
                ))}
            </Secao>

            <Secao titulo="Chaves" texto="Recursos ligados ou desligados para este cliente.">
                {painel.chaves.map((chave) => (
                    <Linha
                        key={chave.id}
                        nome={chave.nome}
                        descricao={chave.descricao}
                        valor={<Ligado ligado={chave.ligada} />}
                    />
                ))}
                {chaves.map((linha) => (
                    <LinhaParametro {...linha} key={linha.chave} />
                ))}
            </Secao>
        </>
    );
}

// Configuração → Configuração da IA (IAApi, contrato das telas da demo, parte B): o que a detecção usa hoje.
// Só leitura: nada aqui grava nem liga ou desliga detector.
function ConfiguracaoIA() {
    const { clienteId } = useCliente();
    const [painel, setPainel] = useState<PainelIa | null>(null);
    const [erro, setErro] = useState<string | null>(null);
    const [lendo, setLendo] = useState(true);
    const [versao, setVersao] = useState(0);

    useEffect(() => {
        let ativo = true;

        lerPainelIa(clienteId)
            .then((lido) => {
                if (!ativo) return;
                setPainel(lido);
                setErro(null);
            })
            .catch((error) => {
                console.error("Erro ao ler a configuração da IA:", error);
                if (ativo) setErro(mensagemDeErro(error));
            })
            .finally(() => {
                if (ativo) setLendo(false);
            });

        return () => {
            ativo = false;
        };
    }, [clienteId, versao]);

    function atualizar() {
        setLendo(true);
        setVersao((atual) => atual + 1);
    }

    return (
        <Box sx={{ color: "text.primary", maxWidth: LARGURA_COLUNA }}>
            <SectionTitle
                titulo="Configuração da IA"
                subtitulo={`Cliente ${clienteId}. O que a IA usa para decidir se uma leitura é anomalia. Só leitura.`}
                icon={<PsychologyIcon />}
            />

            {painelIaModoFake && (
                <Alert variant="outlined" severity="warning" sx={{ mb: 2, color: "text.primary" }}>
                    Modo de dados falsos: os valores são ilustrativos, não são os da IAApi.
                </Alert>
            )}

            <Box sx={{ display: "flex", alignItems: "center", gap: 2, mb: 2, flexWrap: "wrap" }}>
                <Button
                    size="small"
                    variant="outlined"
                    startIcon={lendo ? <CircularProgress size={16} color="inherit" /> : <RefreshIcon />}
                    disabled={lendo}
                    onClick={atualizar}
                >
                    Atualizar
                </Button>
                {painel && (
                    <Typography variant="body2" sx={{ color: "text.secondary" }}>
                        Lido da IAApi em {formatarDataHora(painel.geradoEm)}.
                    </Typography>
                )}
            </Box>

            {erro && (
                <Alert variant="outlined" severity="error" sx={{ mb: 2, color: "text.primary" }}>
                    Não foi possível ler a configuração da IA: {erro}
                </Alert>
            )}

            {painel && <Painel painel={painel} />}
        </Box>
    );
}

export default ConfiguracaoIA;
