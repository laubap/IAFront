import { useEffect, useState } from "react";
import { Alert, Box, Table, TableBody, TableCell, TableHead, TableRow, Tooltip, Typography } from "@mui/material";

import WarningAmberIcon from "@mui/icons-material/WarningAmber";

import { useCliente } from "../../../contexts/ClienteContext";
import type { TagEstadoCadastrada } from "../../../services/relacoesTags";
import { listarTagsEstado } from "../../../services/relacoesTags";
import type { EstadoRegimeTreino, EstadosRegime } from "../../../services/treinoPerfil";
import { formatarValor } from "../../../utils/numero";
import { chaveNaMensagem, estadoRegimeEmTexto, estadosAusentes, POUCAS_AMOSTRAS } from "./estadosRegime";

const TEXTO_POUCAS_AMOSTRAS = "poucos exemplos deste estado: a IA pode estranhar quando a planta funcionar assim";
const TEXTO_AUSENTE = "este estado não aparece no período";

const cabecalho = { color: "text.secondary", fontWeight: 500, whiteSpace: "nowrap" };

function inteiro(valor: number): string {
    return valor.toLocaleString("pt-BR", { maximumFractionDigits: 0 });
}

function AvisoAmarelo({ texto, dica }: { texto: string; dica: string }) {
    return (
        <Tooltip title={dica} placement="top-start">
            <Box sx={{ display: "flex", alignItems: "center", gap: 0.5, mt: 0.25, cursor: "help", width: "fit-content" }}>
                <WarningAmberIcon color="warning" sx={{ fontSize: 16 }} />
                <Typography variant="caption" sx={{ color: "warning.main" }}>
                    {texto}
                </Typography>
            </Box>
        </Tooltip>
    );
}

interface EstadosRegimeTabelaProps {
    estadosRegime: EstadosRegime;
    // pontosRemovidos da simulação (IQR no período inteiro), para comparar com o de cada estado.
    pontosRemovidosPeriodo: number | null;
    unidade?: string;
}

// "Estados da planta neste período" (CONTRATO_TELAS_DEMO §E): o período separado pelos estados do regime da tag.
// Só informa: os avisos daqui não entram nos pontos de atenção nem na confirmação de aplicar.
function EstadosRegimeTabela({ estadosRegime, pontosRemovidosPeriodo, unidade }: EstadosRegimeTabelaProps) {
    const { clienteId, dadosDaTag } = useCliente();
    // Rótulos dos estados (ex.: 2 = "Operando"); null enquanto lê ou se a leitura falhar (cai no número).
    const [tagsEstado, setTagsEstado] = useState<TagEstadoCadastrada[] | null>(null);

    useEffect(() => {
        let ativo = true;

        listarTagsEstado(clienteId)
            .then((lista) => {
                if (ativo) setTagsEstado(lista);
            })
            .catch((error) => console.error("Erro ao ler os rótulos das tags de estado:", error));

        return () => {
            ativo = false;
        };
    }, [clienteId]);

    if (estadosRegime.erro) {
        return (
            <Alert variant="outlined" severity="info" sx={{ color: "text.primary" }}>
                Não foi possível separar o período pelos estados da planta ({estadosRegime.erro}). O resto da prévia
                vale do mesmo jeito.
            </Alert>
        );
    }

    const ausentes = estadosAusentes(estadosRegime);
    const emTexto = (chave: string) => estadoRegimeEmTexto(chave, tagsEstado, dadosDaTag);
    const sufixo = unidade ? ` ${unidade}` : "";

    const linhaEstado = (estado: EstadoRegimeTreino) => {
        const avisoPoucas = estado.avisos.find((aviso) => aviso.codigo === POUCAS_AMOSTRAS);

        return (
            <TableRow key={estado.chave} sx={{ verticalAlign: "top" }}>
                <TableCell>
                    <Tooltip title={estado.chave} placement="top-start">
                        <Typography variant="body2" sx={{ color: "text.primary", cursor: "help", width: "fit-content" }}>
                            {emTexto(estado.chave)}
                        </Typography>
                    </Tooltip>
                    {avisoPoucas && <AvisoAmarelo texto={TEXTO_POUCAS_AMOSTRAS} dica={avisoPoucas.mensagem} />}
                </TableCell>
                <TableCell align="right" sx={{ whiteSpace: "nowrap" }}>
                    {inteiro(estado.minutos)}
                </TableCell>
                <TableCell sx={{ whiteSpace: "nowrap" }}>
                    {formatarValor(estado.p5)} / <b>{formatarValor(estado.mediana)}</b> / {formatarValor(estado.p95)}
                    {sufixo}
                </TableCell>
                <TableCell align="right">
                    {estado.pontosRemovidosIqr === null ? (
                        <Tooltip title="Menos de 10 pontos: a limpeza não é calculada.">
                            <Box component="span" sx={{ color: "text.secondary", cursor: "help" }}>
                                —
                            </Box>
                        </Tooltip>
                    ) : (
                        inteiro(estado.pontosRemovidosIqr)
                    )}
                </TableCell>
            </TableRow>
        );
    };

    return (
        <Box sx={{ display: "flex", flexDirection: "column", gap: 1 }}>
            <Typography variant="body2" sx={{ color: "text.secondary" }}>
                O mesmo período, separado pelos estados de operação da planta, como a detecção separa. Só informa: não
                muda o perfil que será aplicado.
            </Typography>

            <Box sx={{ overflowX: "auto" }}>
                <Table size="small">
                    <TableHead>
                        <TableRow>
                            <TableCell sx={cabecalho}>Estado</TableCell>
                            <TableCell sx={cabecalho} align="right">
                                Minutos
                            </TableCell>
                            <TableCell sx={cabecalho}>Faixa (p5 / mediana / p95)</TableCell>
                            <TableCell sx={cabecalho} align="right">
                                Pontos que a limpeza (IQR) tiraria
                            </TableCell>
                        </TableRow>
                    </TableHead>
                    <TableBody>
                        {estadosRegime.estados.map(linhaEstado)}
                        {ausentes.map((aviso, indice) => {
                            const chave = chaveNaMensagem(aviso);
                            return (
                                <TableRow key={`ausente-${indice}`} sx={{ verticalAlign: "top" }}>
                                    <TableCell>
                                        <Tooltip title={chave ?? aviso.mensagem} placement="top-start">
                                            <Typography
                                                variant="body2"
                                                sx={{ color: "text.secondary", cursor: "help", width: "fit-content" }}
                                            >
                                                {chave ? emTexto(chave) : aviso.mensagem}
                                            </Typography>
                                        </Tooltip>
                                        <AvisoAmarelo texto={TEXTO_AUSENTE} dica={aviso.mensagem} />
                                    </TableCell>
                                    <TableCell align="right">0</TableCell>
                                    <TableCell sx={{ color: "text.secondary" }}>—</TableCell>
                                    <TableCell align="right" sx={{ color: "text.secondary" }}>
                                        —
                                    </TableCell>
                                </TableRow>
                            );
                        })}
                    </TableBody>
                </Table>
            </Box>

            <Typography variant="caption" sx={{ color: "text.secondary" }}>
                Faixa antes da limpeza, na escala da leitura. A limpeza (IQR) de cada estado é a que aconteceria olhando
                só aquele estado
                {pontosRemovidosPeriodo !== null
                    ? `; no período inteiro, ela tirou ${inteiro(pontosRemovidosPeriodo)} ponto(s)`
                    : ""}
                .
                {estadosRegime.pontosSemEstado > 0 &&
                    ` ${inteiro(estadosRegime.pontosSemEstado)} ponto(s) ficaram fora de todos os estados (sem leitura ` +
                        "do estado da planta naquele minuto)."}
                {` A detecção usa o estado só com ${inteiro(estadosRegime.minimoAmostrasPorRegime)} pontos ou mais nas últimas 24 h.`}
            </Typography>

            {ausentes.length > 0 && (
                <Typography variant="caption" sx={{ color: "text.secondary" }}>
                    Os estados que não aparecem são todas as combinações possíveis pelo cadastro: algumas podem não
                    existir na operação (por exemplo, as duas bombas paradas), e aí o aviso não pesa.
                </Typography>
            )}
        </Box>
    );
}

export default EstadosRegimeTabela;
