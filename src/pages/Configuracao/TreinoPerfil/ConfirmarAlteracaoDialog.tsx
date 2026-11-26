import type { ReactNode } from "react";
import {
    Alert,
    Button,
    CircularProgress,
    Dialog,
    DialogActions,
    DialogContent,
    DialogTitle,
} from "@mui/material";

interface ConfirmarAlteracaoDialogProps {
    aberto: boolean;
    titulo: string;
    textoConfirmar: string;
    processando: boolean;
    aoConfirmar: () => void;
    aoCancelar: () => void;
    children: ReactNode;
    // Aviso em amarelo no fim. Padrão: o texto do treino; null = sem aviso (nada vai mudar).
    aviso?: string | null;
}

// Confirmação de "Aplicar" e "Voltar ao anterior": as duas mudam a detecção de verdade.
function ConfirmarAlteracaoDialog({
    aberto,
    titulo,
    textoConfirmar,
    processando,
    aoConfirmar,
    aoCancelar,
    children,
    aviso = "Isto muda a detecção desta tag a partir da próxima leitura.",
}: ConfirmarAlteracaoDialogProps) {
    return (
        <Dialog open={aberto} onClose={processando ? undefined : aoCancelar} maxWidth="sm" fullWidth>
            <DialogTitle>{titulo}</DialogTitle>

            <DialogContent>
                {children}

                {aviso && (
                    <Alert severity="warning" sx={{ mt: 2 }}>
                        <b>{aviso}</b>
                    </Alert>
                )}
            </DialogContent>

            <DialogActions sx={{ px: 3, pb: 2 }}>
                <Button onClick={aoCancelar} disabled={processando}>
                    Cancelar
                </Button>
                <Button
                    variant="contained"
                    color="warning"
                    onClick={aoConfirmar}
                    disabled={processando}
                    startIcon={processando ? <CircularProgress size={16} color="inherit" /> : undefined}
                >
                    {processando ? "Aguarde…" : textoConfirmar}
                </Button>
            </DialogActions>
        </Dialog>
    );
}

export default ConfirmarAlteracaoDialog;
