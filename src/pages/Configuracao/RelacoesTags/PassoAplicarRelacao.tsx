import { numeroSimples } from "../TreinoPerfil/faixaNormal";
import type { ResultadoAplicar } from "../TreinoPerfil/PassoAplicar";
import PassoAplicar from "../TreinoPerfil/PassoAplicar";
import NomeTag from "../../../components/NomeTag/NomeTag";
import { r2EmTexto } from "./formatarRelacao";
import { FRASE_APLICAR_LIGA, TEXTO_TRAVA_RELACAO, TEXTOS_APLICAR_RELACAO } from "./textosGravacao";
import type { PreviaPronta } from "./tipos";

const TEXTO_DESFAZER_RECALIBRAR = 'Dá para desfazer depois com "Voltar ao anterior".';
const TEXTO_DESFAZER_NOVA = 'Relação nova: não haverá versão anterior. Para desfazer, use "Desativar".';

interface PassoAplicarRelacaoProps {
    previa: PreviaPronta;
    nome: string;
    restanteMs: number | null;
    permitido: boolean;
    processando: boolean;
    resultado: ResultadoAplicar | null;
    aoAplicar: () => Promise<void>;
    aoGerarOutra: () => void;
    aoRecarregarEGerar: () => void;
}

// ⑤ Aplicar: o PassoAplicar do treino com os textos da relação.
function PassoAplicarRelacao({
    previa,
    nome,
    restanteMs,
    permitido,
    processando,
    resultado,
    aoAplicar,
    aoGerarOutra,
    aoRecarregarEGerar,
}: PassoAplicarRelacaoProps) {
    const { candidato } = previa;
    const tolerancia = numeroSimples(candidato.toleranciaDesvio);

    return (
        <PassoAplicar
            resumo={
                <>
                    Ao aplicar, a relação <b>{nome}</b> passa a valer para a tag{" "}
                    <b>
                        <NomeTag tag={candidato.tagPrevista} />
                    </b>{" "}
                    com
                    tolerância <b>± {tolerancia}</b>
                    {previa.atual ? ` (hoje: ± ${numeroSimples(previa.atual.toleranciaDesvio)})` : ""}.{" "}
                    <b>{FRASE_APLICAR_LIGA}</b>
                </>
            }
            resumoConfirmacao={
                <>
                    A relação <b>{nome}</b> passará a valer para a tag{" "}
                    <b>
                        <NomeTag tag={candidato.tagPrevista} />
                    </b>
                    , com
                    tolerância ± {tolerancia} e R² {r2EmTexto(candidato.r2)}. <b>{FRASE_APLICAR_LIGA}</b> Se a
                    detecção por relação estiver ligada para este cliente, ela passa a avisar a partir da próxima
                    avaliação.
                </>
            }
            textoDesfazer={previa.atual ? TEXTO_DESFAZER_RECALIBRAR : TEXTO_DESFAZER_NOVA}
            avisos={previa.avisos}
            informacoes={previa.informacoes}
            contextoAvisos="relacao"
            validaAte={previa.validaAte}
            textos={TEXTOS_APLICAR_RELACAO}
            restanteMs={restanteMs}
            permitido={permitido}
            textoTrava={TEXTO_TRAVA_RELACAO}
            processando={processando}
            resultado={resultado}
            aoAplicar={aoAplicar}
            aoGerarOutra={aoGerarOutra}
            aoRecarregarEGerar={aoRecarregarEGerar}
        />
    );
}

export default PassoAplicarRelacao;
