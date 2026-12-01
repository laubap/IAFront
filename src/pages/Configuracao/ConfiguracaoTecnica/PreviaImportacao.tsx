import { Alert, AlertTitle, Box, Chip, Table, TableBody, TableCell, TableHead, TableRow, Tooltip, Typography } from "@mui/material";

import WarningAmberIcon from "@mui/icons-material/WarningAmber";

import type {
    AvisoImportacao,
    CampoImportacao,
    ItemImportacao,
    PreviaImportacao as Previa,
    SituacaoImportacao,
    TagImportacao,
} from "../../../services/importacaoTecnica";
import { tagCurta } from "../../../utils/nomeTag";
import Ajuda from "../TreinoPerfil/Ajuda";
import { COR, RAIO } from "../TreinoPerfil/estilo";
import { AJUDA, itens, nomeDaSecao, ondeEsta, ROTULO_SITUACAO } from "./textosImportacao";

const COR_SITUACAO: Record<SituacaoImportacao, "success" | "info" | "error"> = {
    entra: "success",
    muda: "info",
    sai: "error",
};

const semQuebra = { overflowWrap: "anywhere" } as const;

function ChipSituacao({ situacao }: { situacao: SituacaoImportacao }) {
    return (
        <Chip
            size="small"
            variant="outlined"
            color={COR_SITUACAO[situacao] ?? "default"}
            label={ROTULO_SITUACAO[situacao] ?? situacao}
        />
    );
}

function Numero({ rotulo, ajuda, valor, cor }: { rotulo: string; ajuda: string; valor: number; cor?: string }) {
    return (
        <Box sx={{ border: `1px solid ${COR.borda}`, borderRadius: RAIO, px: 1.5, py: 1 }}>
            <Box sx={{ display: "flex", alignItems: "center", gap: 0.25 }}>
                <Typography variant="body2" sx={{ color: "text.secondary" }}>
                    {rotulo}
                </Typography>
                <Ajuda texto={ajuda} />
            </Box>
            <Typography sx={{ fontWeight: 600, fontSize: 18, color: valor > 0 ? cor : undefined }}>
                {itens(valor)}
            </Typography>
        </Box>
    );
}

function Titulo({ texto, ajuda }: { texto: string; ajuda?: string }) {
    return (
        <Box sx={{ display: "flex", alignItems: "center", gap: 0.5, mb: 1 }}>
            <Typography component="h3" sx={{ fontWeight: 600 }}>
                {texto}
            </Typography>
            {ajuda && <Ajuda texto={ajuda} />}
        </Box>
    );
}

// Valor de um campo; a leitura gravada (sem conversão) fica na dica do mouse.
function Valor({ texto, leitura, forte }: { texto: string | null; leitura: number | null; forte: boolean }) {
    const conteudo = (
        <Box component="span" sx={{ fontWeight: forte ? 600 : 400, ...semQuebra }}>
            {texto ?? "—"}
        </Box>
    );
    return leitura === null ? (
        conteudo
    ) : (
        <Tooltip title={`Leitura: ${leitura.toLocaleString("pt-BR", { maximumFractionDigits: 6 })}`} arrow>
            {conteudo}
        </Tooltip>
    );
}

function TabelaCampos({ campos }: { campos: CampoImportacao[] }) {
    if (campos.length === 0) return null;

    return (
        <Box sx={{ overflowX: "auto", mt: 0.5 }}>
            <Table size="small" sx={{ maxWidth: 760 }}>
                <TableHead>
                    <TableRow>
                        <TableCell sx={{ color: "text.secondary", width: "30%" }}>Campo</TableCell>
                        <TableCell sx={{ color: "text.secondary", width: "35%" }}>Hoje</TableCell>
                        <TableCell sx={{ color: "text.secondary" }}>Com o arquivo</TableCell>
                    </TableRow>
                </TableHead>
                <TableBody>
                    {campos.map((campo) => (
                        <TableRow key={campo.campo}>
                            <TableCell sx={{ color: "text.secondary" }}>{campo.titulo}</TableCell>
                            <TableCell sx={{ color: campo.mudou ? "text.primary" : "text.secondary" }}>
                                <Valor texto={campo.antes} leitura={campo.leituraAntes} forte={false} />
                            </TableCell>
                            <TableCell sx={{ color: campo.mudou ? "text.primary" : "text.secondary" }}>
                                <Valor texto={campo.depois} leitura={campo.leituraDepois} forte={campo.mudou} />
                            </TableCell>
                        </TableRow>
                    ))}
                </TableBody>
            </Table>
        </Box>
    );
}

function Item({ item }: { item: ItemImportacao }) {
    return (
        <Box>
            <Box sx={{ display: "flex", alignItems: "center", gap: 1, flexWrap: "wrap" }}>
                <ChipSituacao situacao={item.situacao} />
                <Typography sx={{ fontWeight: 600 }}>{item.titulo}</Typography>
            </Box>
            <Typography sx={{ mt: 0.5, ...semQuebra }}>{item.frase}</Typography>
            <TabelaCampos campos={item.campos} />
        </Box>
    );
}

function CartaoTag({ tag, avisos }: { tag: TagImportacao; avisos: AvisoImportacao[] }) {
    return (
        <Box sx={{ border: `1px solid ${COR.borda}`, borderRadius: RAIO, backgroundColor: COR.fundoBloco, p: 2 }}>
            <Box sx={{ display: "flex", alignItems: "center", gap: 1, flexWrap: "wrap", mb: 1.5 }}>
                <Tooltip
                    title={
                        tag.tagArquivo
                            ? `${tag.tagName} (no arquivo: ${tag.tagArquivo})`
                            : `${tag.tagName} (não está no arquivo)`
                    }
                    arrow
                >
                    <Typography component="h4" sx={{ fontWeight: 600, fontSize: 16 }}>
                        {tagCurta(tag.tagName)}
                        {tag.descricao && (
                            <Box component="span" sx={{ fontWeight: 400, opacity: 0.85 }}>
                                {" "}
                                · {tag.descricao}
                            </Box>
                        )}
                    </Typography>
                </Tooltip>
                <ChipSituacao situacao={tag.situacao} />
            </Box>

            {avisos.map((aviso, indice) => (
                <Box
                    key={`${aviso.codigo}-${indice}`}
                    sx={{ display: "flex", gap: 0.75, mb: 1, color: "warning.main", alignItems: "flex-start" }}
                >
                    <WarningAmberIcon sx={{ fontSize: 18, mt: 0.25 }} />
                    <Typography variant="body2" sx={semQuebra}>
                        {aviso.mensagem}
                    </Typography>
                </Box>
            ))}

            <Box sx={{ display: "flex", flexDirection: "column", gap: 2 }}>
                {tag.itens.map((item) => (
                    <Item key={item.secao} item={item} />
                ))}
            </Box>
        </Box>
    );
}

// Prévia da importação (nada gravado): erros ou avisos em destaque, contagens, equipamentos e tag por tag.
// As frases vêm prontas da API.
function PreviaImportacao({ previa }: { previa: Previa }) {
    const { resumo } = previa;
    const avisosDaTag = (tag: TagImportacao) =>
        previa.avisos.filter(
            (aviso) => aviso.tag && tagCurta(aviso.tag).toUpperCase() === tagCurta(tag.tagName).toUpperCase()
        );

    if (previa.erros.length > 0) {
        return (
            <Alert variant="outlined" severity="error" sx={{ color: "text.primary" }}>
                <AlertTitle sx={{ color: "error.main" }}>
                    O arquivo tem {previa.erros.length === 1 ? "1 erro" : `${previa.erros.length} erros`}. Corrija e
                    escolha o arquivo de novo.
                </AlertTitle>
                <Box component="ul" sx={{ m: 0, pl: 2.5 }}>
                    {previa.erros.map((erro, indice) => {
                        const onde = ondeEsta(erro);
                        return (
                            <Typography key={indice} component="li" sx={{ mb: 0.5, ...semQuebra }}>
                                {onde && <b>{onde}: </b>}
                                {erro.mensagem}
                            </Typography>
                        );
                    })}
                </Box>
            </Alert>
        );
    }

    return (
        <Box sx={{ display: "flex", flexDirection: "column", gap: 2.5 }}>
            {!previa.unidadesDisponiveis && (
                <Alert variant="outlined" severity="warning" sx={{ color: "text.primary" }}>
                    As unidades não estão disponíveis agora: os valores abaixo estão na escala da leitura, sem conversão.
                </Alert>
            )}

            {previa.avisos.length > 0 && (
                <Alert variant="outlined" severity="warning" sx={{ color: "text.primary" }}>
                    <AlertTitle sx={{ color: "warning.main" }}>
                        {previa.avisos.length === 1 ? "1 aviso" : `${previa.avisos.length} avisos`}. Não impedem aplicar.
                    </AlertTitle>
                    <Box component="ul" sx={{ m: 0, pl: 2.5 }}>
                        {previa.avisos.map((aviso, indice) => (
                            <Typography key={indice} component="li" sx={{ mb: 0.5, ...semQuebra }}>
                                {aviso.secao && <b>{nomeDaSecao(aviso.secao)}: </b>}
                                {aviso.mensagem}
                            </Typography>
                        ))}
                    </Box>
                </Alert>
            )}

            <Box sx={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(150px, 1fr))", gap: 1.5 }}>
                <Numero rotulo="Entra" ajuda={AJUDA.entra} valor={resumo.entra} cor="success.main" />
                <Numero rotulo="Muda" ajuda={AJUDA.muda} valor={resumo.muda} cor="info.main" />
                <Numero rotulo="Sai" ajuda={AJUDA.sai} valor={resumo.sai} cor="error.main" />
                <Numero rotulo="Igual" ajuda={AJUDA.igual} valor={resumo.igual} />
                <Numero rotulo="Fica de fora" ajuda={AJUDA.ignorado} valor={resumo.ignorado} cor="warning.main" />
            </Box>

            {previa.equipamentos.length > 0 && (
                <Box>
                    <Titulo texto="Equipamentos" ajuda={AJUDA.equipamentos} />
                    <Box sx={{ display: "flex", flexDirection: "column", gap: 0.5 }}>
                        {previa.equipamentos.map((equipamento) => (
                            <Box key={equipamento.nome} sx={{ display: "flex", alignItems: "center", gap: 1 }}>
                                <ChipSituacao situacao={equipamento.situacao as SituacaoImportacao} />
                                <Typography>{equipamento.nome}</Typography>
                            </Box>
                        ))}
                    </Box>
                </Box>
            )}

            <Box>
                <Titulo texto={`Tag por tag (${resumo.tags.toLocaleString("pt-BR")})`} ajuda={AJUDA.previa} />
                {previa.tags.length === 0 ? (
                    <Typography sx={{ color: "text.secondary" }}>
                        Nenhuma tag muda: o cadastro já está como no arquivo.
                    </Typography>
                ) : (
                    <Box sx={{ display: "flex", flexDirection: "column", gap: 1.5 }}>
                        {previa.tags.map((tag) => (
                            <CartaoTag key={tag.tagName} tag={tag} avisos={avisosDaTag(tag)} />
                        ))}
                    </Box>
                )}
            </Box>
        </Box>
    );
}

export default PreviaImportacao;
