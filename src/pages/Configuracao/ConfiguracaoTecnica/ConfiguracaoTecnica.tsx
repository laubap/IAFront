import { useRef, useState } from "react";
import { isAxiosError } from "axios";
import type { ReactNode } from "react";
import { Alert, AlertTitle, Box, Button, CircularProgress, Typography } from "@mui/material";

import DownloadIcon from "@mui/icons-material/Download";
import RuleIcon from "@mui/icons-material/Rule";
import UploadFileIcon from "@mui/icons-material/UploadFile";

import AvisoTrava from "../../../components/AvisoTrava/AvisoTrava";
import ProximoPasso from "../../../components/ProximoPasso/ProximoPasso";
import SectionTitle from "../../../components/SectionTitle/SectionTitle";
import { useCliente } from "../../../contexts/ClienteContext";
import type { ImportacaoAplicada, PreviaImportacao as Previa } from "../../../services/importacaoTecnica";
import {
    aplicarImportacao,
    gravarTecnicaPermitido,
    importacaoTecnicaModoFake,
    lerArquivo,
    simularImportacao,
    TRAVA_TECNICA,
} from "../../../services/importacaoTecnica";
import { mensagemDeErro } from "../../../services/treinoPerfil";
import Ajuda from "../TreinoPerfil/Ajuda";
import ConfirmarAlteracaoDialog from "../TreinoPerfil/ConfirmarAlteracaoDialog";
import { COR, RAIO } from "../TreinoPerfil/estilo";
import { formatarDataHora } from "../TreinoPerfil/formatar";
import { caminhoTreinoLote } from "../TreinoPerfil/linhaLote";
import PreviaImportacao from "./PreviaImportacao";
import { AJUDA, itens, itensQueSaem, nadaMuda, resumoEmTexto } from "./textosImportacao";

const LARGURA_COLUNA = 1100;

// Arquivo escolhido. O texto é o lido do disco na escolha: simular e aplicar mandam o mesmo.
interface ArquivoEscolhido {
    nome: string;
    texto: string;
}

function Bloco({ titulo, ajuda, children }: { titulo: string; ajuda: string; children: ReactNode }) {
    return (
        <Box
            component="section"
            aria-label={titulo}
            sx={{ border: `1px solid ${COR.borda}`, borderRadius: RAIO, p: 2, mb: 2, backgroundColor: COR.fundoBlocoAtual }}
        >
            <Box sx={{ display: "flex", alignItems: "center", gap: 0.5, mb: 1.5 }}>
                <Typography component="h2" sx={{ fontWeight: 600, fontSize: 17 }}>
                    {titulo}
                </Typography>
                <Ajuda texto={ajuda} />
            </Box>
            {children}
        </Box>
    );
}

// Sem resposta da API (rede, tempo esgotado), ela pode ter gravado; com resposta, nada foi gravado.
function mensagemAoAplicar(error: unknown): string {
    const semResposta = isAxiosError(error) && !(error.response?.data as { motivo?: string } | undefined)?.motivo;
    return semResposta
        ? `Não deu para confirmar se foi aplicada: ${mensagemDeErro(error)}. Gere a prévia de novo: se nada mudar, ela já foi aplicada.`
        : `Não foi possível aplicar: ${mensagemDeErro(error)} Nada foi gravado.`;
}

// Baixa a configuração de antes (arquivoAnterior), no formato de importação.
function baixarAnterior(resposta: ImportacaoAplicada) {
    const quando = resposta.aplicadoEm.slice(0, 16).replace("T", "_").replace(":", "");
    const url = URL.createObjectURL(
        new Blob([JSON.stringify(resposta.arquivoAnterior, null, 2)], { type: "application/json" })
    );
    const link = document.createElement("a");
    link.href = url;
    link.download = `configuracao-anterior_${resposta.clienteId}_${quando}.json`;
    link.click();
    URL.revokeObjectURL(url);
}

// Configuração → Configuração técnica (IAApi, contrato das telas da demo, parte A): escolher o arquivo →
// prévia tag por tag → Aplicar. Só o Aplicar grava (e muda a detecção): com VITE_PERMITIR_GRAVAR_TECNICA=1,
// confirmação e o hash da prévia.
function ConfiguracaoTecnica() {
    const { clienteId } = useCliente();
    const entrada = useRef<HTMLInputElement>(null);

    const [arquivo, setArquivo] = useState<ArquivoEscolhido | null>(null);
    const [previa, setPrevia] = useState<Previa | null>(null);
    const [simulando, setSimulando] = useState(false);
    const [erro, setErro] = useState<string | null>(null);
    // A prévia mostrada veio de um 409: o que havia antes não vale mais.
    const [mudou, setMudou] = useState<string | null>(null);

    const [confirmando, setConfirmando] = useState(false);
    const [aplicando, setAplicando] = useState(false);
    const [erroAplicar, setErroAplicar] = useState<string | null>(null);
    const [aplicada, setAplicada] = useState<ImportacaoAplicada | null>(null);
    // Tags do arquivo que a prévia aplicada listava (a API não lista as que ficaram iguais): vão marcadas no treino.
    const [tagsAplicadas, setTagsAplicadas] = useState<string[]>([]);

    // O resultado do último Aplicar continua na tela: é dele que se baixa a configuração anterior.
    function limpar() {
        setPrevia(null);
        setErro(null);
        setMudou(null);
        setErroAplicar(null);
    }

    async function gerarPrevia(escolhido: ArquivoEscolhido) {
        limpar();
        setSimulando(true);
        try {
            setPrevia(await simularImportacao(clienteId, escolhido.texto));
        } catch (error) {
            console.error("Erro ao gerar a prévia da configuração técnica:", error);
            setErro(mensagemDeErro(error));
        } finally {
            setSimulando(false);
        }
    }

    async function escolher(lido: File) {
        limpar();
        setArquivo(null);
        try {
            const escolhido = { nome: lido.name, texto: await lerArquivo(lido) };
            setArquivo(escolhido);
            await gerarPrevia(escolhido);
        } catch (error) {
            setErro(mensagemDeErro(error));
        }
    }

    // MUDA A DETECÇÃO: grava exatamente a prévia mostrada (hash), ou nada.
    async function aplicar() {
        if (!arquivo || !previa?.hash || !gravarTecnicaPermitido) return;

        setAplicando(true);
        setErroAplicar(null);
        setMudou(null);
        try {
            const resultado = await aplicarImportacao(clienteId, arquivo.texto, previa.hash);
            if (resultado.tipo === "aplicado") {
                setTagsAplicadas(previa.tags.filter((tag) => tag.tagArquivo !== null).map((tag) => tag.tagName));
                setPrevia(null);
                setAplicada(resultado.resposta);
            } else {
                setPrevia(resultado.previa);
                if (resultado.tipo === "previa_diferente") setMudou(resultado.mensagem);
            }
        } catch (error) {
            console.error("Erro ao aplicar a configuração técnica:", error);
            setErroAplicar(mensagemAoAplicar(error));
        } finally {
            setAplicando(false);
            setConfirmando(false);
        }
    }

    const ocupado = simulando || aplicando;
    const semMudanca = previa !== null && nadaMuda(previa.resumo);
    const podeAplicar = Boolean(previa?.podeAplicar && previa.hash) && !semMudanca;
    const saem = previa ? itensQueSaem(previa) : [];

    return (
        <Box sx={{ color: "text.primary", maxWidth: LARGURA_COLUNA }}>
            <SectionTitle
                titulo="Configuração técnica"
                subtitulo={`Cliente ${clienteId}. Importar as regras das tags de um arquivo, com prévia antes de gravar.`}
                icon={<RuleIcon />}
            />

            {importacaoTecnicaModoFake && (
                <Alert variant="outlined" severity="warning" sx={{ mb: 2, color: "text.primary" }}>
                    Modo de dados falsos: nada vai para a API; a prévia é um exemplo fixo, e o Aplicar só muda a memória
                    desta aba.
                </Alert>
            )}

            <Bloco titulo="1. Arquivo" ajuda={AJUDA.arquivo}>
                <input
                    ref={entrada}
                    type="file"
                    accept=".json,.jsonc,.txt,application/json"
                    hidden
                    aria-label="Arquivo da configuração técnica"
                    onChange={(evento) => {
                        const lido = evento.target.files?.[0];
                        // Permite escolher o mesmo arquivo de novo, depois de corrigido.
                        evento.target.value = "";
                        if (lido) void escolher(lido);
                    }}
                />
                <Box sx={{ display: "flex", alignItems: "center", gap: 2, flexWrap: "wrap" }}>
                    <Button
                        variant={arquivo ? "outlined" : "contained"}
                        startIcon={<UploadFileIcon />}
                        disabled={ocupado}
                        onClick={() => entrada.current?.click()}
                    >
                        {arquivo ? "Escolher outro arquivo" : "Escolher arquivo"}
                    </Button>
                    {arquivo ? (
                        <>
                            <Typography sx={{ fontWeight: 600, overflowWrap: "anywhere" }}>{arquivo.nome}</Typography>
                            <Button
                                size="small"
                                color="inherit"
                                disabled={ocupado}
                                onClick={() => void gerarPrevia(arquivo)}
                            >
                                Gerar a prévia de novo
                            </Button>
                        </>
                    ) : (
                        <Typography variant="body2" sx={{ color: "text.secondary" }}>
                            Escolher o arquivo só gera a prévia. Nada é gravado.
                        </Typography>
                    )}
                </Box>

                {simulando && (
                    <Box sx={{ display: "flex", alignItems: "center", gap: 1, mt: 2, color: "text.secondary" }}>
                        <CircularProgress size={18} color="inherit" /> Gerando a prévia…
                    </Box>
                )}
                {erro && (
                    <Alert variant="outlined" severity="error" sx={{ mt: 2, color: "text.primary" }}>
                        Não foi possível gerar a prévia: {erro}
                    </Alert>
                )}
            </Bloco>

            {mudou && (
                <Alert variant="outlined" severity="error" sx={{ mb: 2, color: "text.primary" }}>
                    <AlertTitle sx={{ color: "error.main" }}>Nada foi aplicado</AlertTitle>
                    {mudou}{" "}
                    {previa ? "A prévia abaixo já é a nova." : 'Use "Gerar a prévia de novo".'}
                </Alert>
            )}

            {previa && (
                <Bloco titulo="2. Prévia" ajuda={AJUDA.previa}>
                    {/* Prévia nova (outro hash) começa com tudo fechado. */}
                    <PreviaImportacao key={previa.hash ?? "sem-hash"} previa={previa} />
                </Bloco>
            )}

            {previa && previa.erros.length === 0 && (
                <Bloco titulo="3. Aplicar" ajuda={AJUDA.aplicar}>
                    <Typography sx={{ mb: 2 }}>
                        {semMudanca
                            ? "Nada a aplicar: o cadastro já está como no arquivo."
                            : podeAplicar
                              ? `Ao aplicar: ${resumoEmTexto(previa.resumo)}. Vale a partir da próxima leitura.`
                              : "Esta prévia não pode ser aplicada."}
                        {saem.length > 0 && (
                            <Box component="span" sx={{ color: "error.main", fontWeight: 600 }}>
                                {" "}
                                O que sai é apagado.
                            </Box>
                        )}
                    </Typography>
                    {erroAplicar && (
                        <Alert variant="outlined" severity="error" sx={{ mb: 2, color: "text.primary" }}>
                            {erroAplicar}
                        </Alert>
                    )}
                    <Button
                        variant="contained"
                        disabled={!podeAplicar || !gravarTecnicaPermitido || ocupado}
                        onClick={() => setConfirmando(true)}
                    >
                        Aplicar esta configuração
                    </Button>
                    {!gravarTecnicaPermitido && <AvisoTrava trava={TRAVA_TECNICA} />}
                </Bloco>
            )}

            {aplicada && (
                <Alert variant="outlined" severity={aplicada.alterado ? "success" : "info"} sx={{ color: "text.primary" }}>
                    <AlertTitle>
                        {aplicada.alterado
                            ? `Configuração aplicada em ${formatarDataHora(aplicada.aplicadoEm)}`
                            : "Nada foi alterado: o cadastro já estava como no arquivo"}
                    </AlertTitle>
                    {aplicada.alterado && (
                        <>
                            <Typography>
                                Resultado: {resumoEmTexto(aplicada.resumo)}. Vale a partir da próxima leitura.
                            </Typography>
                            {aplicada.equipamentosCriados.length > 0 && (
                                <Typography>Equipamentos criados: {aplicada.equipamentosCriados.join(", ")}.</Typography>
                            )}
                            {aplicada.arquivoAnterior !== null && aplicada.arquivoAnterior !== undefined && (
                                <Box sx={{ display: "flex", alignItems: "center", gap: 0.5, flexWrap: "wrap", mt: 1.5 }}>
                                    <Button
                                        size="small"
                                        variant="outlined"
                                        startIcon={<DownloadIcon />}
                                        onClick={() => baixarAnterior(aplicada)}
                                    >
                                        Baixar a configuração anterior
                                    </Button>
                                    <Ajuda texto={AJUDA.anterior} />
                                    <Typography variant="body2" sx={{ color: "text.secondary" }}>
                                        Baixe antes de sair desta tela: é o que permite desfazer.
                                    </Typography>
                                </Box>
                            )}
                        </>
                    )}
                    {aplicada.avisos.length > 0 && (
                        <Box component="ul" sx={{ mt: 1.5, mb: 0, pl: 2.5 }}>
                            {aplicada.avisos.map((aviso, indice) => (
                                <Typography key={indice} component="li" variant="body2" sx={{ color: "warning.main" }}>
                                    {aviso.mensagem}
                                </Typography>
                            ))}
                        </Box>
                    )}

                    <ProximoPasso
                        texto="Treinar as tags"
                        para={caminhoTreinoLote(tagsAplicadas)}
                        detalhe={
                            tagsAplicadas.length === 0
                                ? "Abre o treino em lote; escolha lá as tags."
                                : `Abre o treino em lote com ${
                                      tagsAplicadas.length === 1 ? "a tag" : `as ${tagsAplicadas.length} tags`
                                  } do arquivo marcadas.`
                        }
                    />
                </Alert>
            )}

            {previa && (
                <ConfirmarAlteracaoDialog
                    aberto={confirmando}
                    titulo="Aplicar a configuração técnica?"
                    textoConfirmar="Sim, aplicar"
                    processando={aplicando}
                    aviso={`Isto muda a detecção do cliente ${clienteId} a partir da próxima leitura.`}
                    aoConfirmar={() => void aplicar()}
                    aoCancelar={() => setConfirmando(false)}
                >
                    <Typography sx={{ mb: 1.5 }}>
                        Arquivo <b>{arquivo?.nome}</b>: {resumoEmTexto(previa.resumo)}.
                    </Typography>
                    {saem.length > 0 && (
                        <Alert variant="outlined" severity="error" sx={{ mb: 1.5, color: "text.primary" }}>
                            <AlertTitle sx={{ color: "error.main" }}>
                                {saem.length === 1 ? "1 item será apagado" : `${itens(saem.length)} serão apagados`}
                            </AlertTitle>
                            {saem.join("; ")}.
                        </Alert>
                    )}
                    {previa.equipamentos.length > 0 && (
                        <Typography sx={{ mb: 1.5 }}>
                            Equipamentos que serão criados: {previa.equipamentos.map((e) => e.nome).join(", ")}.
                        </Typography>
                    )}
                    {previa.avisos.length > 0 && (
                        <Typography sx={{ mb: 1.5 }}>
                            A prévia tem {previa.avisos.length === 1 ? "1 aviso" : `${previa.avisos.length} avisos`}:
                            confira antes de aplicar.
                        </Typography>
                    )}
                    <Typography variant="body2" sx={{ color: "text.secondary" }}>
                        Para desfazer: depois de aplicar, baixe a configuração anterior e importe aqui. Equipamento criado
                        não é apagado.
                    </Typography>
                </ConfirmarAlteracaoDialog>
            )}
        </Box>
    );
}

export default ConfiguracaoTecnica;
