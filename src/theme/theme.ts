import { alpha, createTheme } from "@mui/material/styles";

// Tema único do IAFront: só escuro, sóbrio, fundo liso. O índigo aparece só em destaques
// (item de menu ativo, botão primário, links, foco). Nenhuma fonte nova: pilha do sistema.

// Superfícies (da mais funda à mais alta) e bordas.
export const superficie = {
    pagina: "#0B1020",
    card: "#121832",
    elevada: "#171E3D",
    hover: "rgba(255, 255, 255, 0.04)",
    borda: "rgba(255, 255, 255, 0.08)",
    bordaCampo: "rgba(255, 255, 255, 0.14)",
} as const;

export const texto = {
    principal: "#F1F3FA",
    secundario: "#9AA3C0",
    apagado: "#6B7394",
} as const;

export const indigo = {
    principal: "#5B5FD6",
    claro: "#8B90F0",
    escuro: "#4A4EBD",
} as const;

// Linhas de dado nos gráficos. O medido é azul de propósito: os textos de ajuda dizem "Linha azul" (e
// "lilás" para o estimado), e o índigo fica reservado aos destaques.
export const corSerie = {
    medido: "#60A5FA",
} as const;

// Severidade: cor do ponto/barra, fundo da pílula (cor a 15%) e borda (cor a 35%).
function nivel(cor: string) {
    return { cor, fundo: alpha(cor, 0.15), borda: alpha(cor, 0.35) };
}

export const severidade = {
    alta: nivel("#EF4444"),
    media: nivel("#F5B82E"),
    baixa: nivel("#34C27A"),
} as const;

// Raios em px. Os valores numéricos do `sx` (borderRadius: 2) multiplicam por theme.shape (8 px).
export const raio = {
    card: 14,
    controle: 10,
} as const;

const fontePilha = '"Segoe UI", system-ui, Arial, sans-serif';

const theme = createTheme({
    palette: {
        mode: "dark",

        primary: {
            main: indigo.principal,
            light: indigo.claro,
            dark: indigo.escuro,
            contrastText: "#FFFFFF",
        },

        // Nenhuma tela usa "secondary"; fica neutro para não surgir uma cor sem papel.
        secondary: {
            main: texto.secundario,
        },

        background: {
            default: superficie.pagina,
            paper: superficie.card,
        },

        text: {
            primary: texto.principal,
            secondary: texto.secundario,
            disabled: texto.apagado,
        },

        divider: superficie.borda,

        success: {
            main: severidade.baixa.cor,
            light: "#6FD9A2",
        },

        warning: {
            main: severidade.media.cor,
            light: "#F8CF69",
        },

        error: {
            main: severidade.alta.cor,
            light: "#F68080",
        },

        info: {
            main: "#4F9DF0",
            light: "#8CBFF7",
        },
    },

    typography: {
        fontFamily: fontePilha,

        h3: {
            fontSize: "2.25rem",
            fontWeight: 700,
            letterSpacing: "-0.01em",
        },

        h4: {
            fontSize: "2rem",
            fontWeight: 700,
            letterSpacing: "-0.01em",
        },

        h5: {
            fontSize: "1.25rem",
            fontWeight: 600,
        },

        h6: {
            fontSize: "1rem",
            fontWeight: 600,
        },

        body1: {
            fontSize: "0.875rem",
        },

        body2: {
            fontSize: "0.8125rem",
        },

        caption: {
            fontSize: "0.75rem",
        },

        button: {
            fontSize: "0.875rem",
            textTransform: "none",
            fontWeight: 600,
        },
    },

    shape: {
        borderRadius: 8,
    },

    components: {
        MuiCssBaseline: {
            styleOverrides: {
                body: {
                    backgroundColor: superficie.pagina,
                    color: texto.principal,
                    colorScheme: "dark",
                },
            },
        },

        MuiPaper: {
            styleOverrides: {
                root: {
                    backgroundImage: "none",
                },
                rounded: {
                    borderRadius: raio.card,
                },
            },
        },

        MuiAppBar: {
            defaultProps: {
                elevation: 0,
            },
        },

        MuiCard: {
            defaultProps: {
                elevation: 0,
            },
            styleOverrides: {
                root: {
                    backgroundColor: superficie.card,
                    border: `1px solid ${superficie.borda}`,
                    borderRadius: raio.card,
                    boxShadow: "none",
                },
            },
        },

        MuiCardContent: {
            styleOverrides: {
                root: {
                    padding: 20,
                    "&:last-child": {
                        paddingBottom: 20,
                    },
                },
            },
        },

        MuiTableCell: {
            styleOverrides: {
                root: {
                    borderBottom: `1px solid ${superficie.borda}`,
                    fontSize: "0.8125rem",
                    padding: "12px 16px",
                },
                head: {
                    color: texto.secundario,
                    fontWeight: 500,
                    backgroundColor: "transparent",
                },
                // Tabelas compactas continuam compactas (o padding do root valeria para elas também).
                sizeSmall: {
                    padding: "8px 16px",
                },
            },
        },

        MuiTableRow: {
            styleOverrides: {
                root: {
                    "&.MuiTableRow-hover:hover": {
                        backgroundColor: superficie.hover,
                    },
                },
            },
        },

        // Chip cheio e colorido vira pílula tintada (cor a 15%, texto na cor clara): severidade e estados.
        MuiChip: {
            styleOverrides: {
                root: ({ ownerState, theme: t }) => {
                    const base = {
                        height: 26,
                        borderRadius: 999,
                        fontSize: "0.75rem",
                        fontWeight: 500,
                    };

                    const cor = ownerState.color;

                    if (ownerState.variant === "filled" && cor && cor !== "default") {
                        return {
                            ...base,
                            backgroundColor: alpha(t.palette[cor].main, 0.15),
                            color: t.palette[cor].light,
                            border: `1px solid ${alpha(t.palette[cor].main, 0.35)}`,
                        };
                    }

                    if (ownerState.variant === "filled") {
                        return {
                            ...base,
                            backgroundColor: "rgba(255, 255, 255, 0.06)",
                            color: texto.principal,
                        };
                    }

                    return base;
                },
            },
        },

        MuiButton: {
            defaultProps: {
                disableElevation: true,
            },
            styleOverrides: {
                root: {
                    borderRadius: raio.controle,
                    minHeight: 40,
                    textTransform: "none",
                    fontWeight: 600,
                    boxShadow: "none",
                },
                sizeSmall: {
                    minHeight: 32,
                },
            },
            variants: [
                {
                    props: { variant: "outlined", color: "primary" },
                    style: {
                        color: indigo.claro,
                        borderColor: alpha(indigo.principal, 0.6),
                        "&:hover": {
                            borderColor: indigo.claro,
                            backgroundColor: alpha(indigo.principal, 0.12),
                        },
                    },
                },
                {
                    props: { variant: "text", color: "primary" },
                    style: {
                        color: indigo.claro,
                    },
                },
            ],
        },

        // Campos de 40 px (tamanho "small") em todo o front.
        MuiTextField: {
            defaultProps: {
                size: "small",
            },
        },

        MuiFormControl: {
            defaultProps: {
                size: "small",
            },
        },

        MuiSelect: {
            defaultProps: {
                size: "small",
            },
        },

        MuiOutlinedInput: {
            styleOverrides: {
                root: {
                    borderRadius: raio.controle,
                    backgroundColor: "rgba(255, 255, 255, 0.03)",
                    "& .MuiOutlinedInput-notchedOutline": {
                        borderColor: superficie.bordaCampo,
                    },
                    "&:hover .MuiOutlinedInput-notchedOutline": {
                        borderColor: texto.apagado,
                    },
                    "&.Mui-focused .MuiOutlinedInput-notchedOutline": {
                        borderColor: indigo.claro,
                        borderWidth: 1,
                    },
                },
            },
        },

        MuiInputLabel: {
            styleOverrides: {
                root: {
                    "&.Mui-focused": {
                        color: indigo.claro,
                    },
                },
            },
        },

        // Padrão do link: índigo claro (legível no fundo escuro). `color="inherit"` continua valendo.
        MuiLink: {
            defaultProps: {
                color: "primary.light",
            },
        },

        MuiTabs: {
            styleOverrides: {
                indicator: {
                    backgroundColor: indigo.claro,
                },
            },
        },

        MuiTab: {
            styleOverrides: {
                root: {
                    textTransform: "none",
                    fontWeight: 600,
                    "&.Mui-selected": {
                        color: indigo.claro,
                    },
                },
            },
        },

        MuiToggleButton: {
            styleOverrides: {
                root: {
                    textTransform: "none",
                    color: texto.secundario,
                    borderColor: superficie.bordaCampo,
                    "&.Mui-selected": {
                        color: indigo.claro,
                        backgroundColor: alpha(indigo.principal, 0.18),
                    },
                    "&.Mui-selected:hover": {
                        backgroundColor: alpha(indigo.principal, 0.26),
                    },
                },
            },
        },

        MuiAlert: {
            styleOverrides: {
                root: {
                    borderRadius: raio.card - 2,
                },
            },
        },

        MuiAccordion: {
            defaultProps: {
                disableGutters: true,
                elevation: 0,
            },
            styleOverrides: {
                root: {
                    backgroundColor: superficie.card,
                    border: `1px solid ${superficie.borda}`,
                    "&::before": {
                        display: "none",
                    },
                },
            },
        },

        MuiDialog: {
            styleOverrides: {
                paper: {
                    backgroundColor: superficie.elevada,
                    border: `1px solid ${superficie.borda}`,
                    borderRadius: raio.card,
                },
            },
        },

        MuiDialogTitle: {
            styleOverrides: {
                root: {
                    fontWeight: 600,
                },
            },
        },

        MuiPopover: {
            styleOverrides: {
                paper: {
                    backgroundColor: superficie.elevada,
                    border: `1px solid ${superficie.borda}`,
                    borderRadius: raio.controle + 2,
                },
            },
        },

        MuiMenu: {
            styleOverrides: {
                paper: {
                    backgroundColor: superficie.elevada,
                    border: `1px solid ${superficie.borda}`,
                    borderRadius: raio.controle + 2,
                },
            },
        },

        MuiTooltip: {
            styleOverrides: {
                tooltip: {
                    backgroundColor: superficie.elevada,
                    color: texto.principal,
                    border: `1px solid ${superficie.borda}`,
                    fontSize: "0.75rem",
                },
                arrow: {
                    color: superficie.elevada,
                },
            },
        },

        MuiLinearProgress: {
            styleOverrides: {
                root: {
                    borderRadius: 999,
                    backgroundColor: "rgba(255, 255, 255, 0.08)",
                },
            },
        },
    },
});

export default theme;
