import { StrictMode } from "react";
import { createRoot } from "react-dom/client";

import { BrowserRouter } from "react-router-dom";

import CssBaseline from "@mui/material/CssBaseline";
import { ThemeProvider } from "@mui/material/styles";

import { ClienteProvider } from "./contexts/ClienteContext";

import App from "./App";
import theme from "./theme/theme";

createRoot(document.getElementById("root")!).render(
    <StrictMode>
        <BrowserRouter>
            <ThemeProvider theme={theme}>
                {/* Fonte, fundo e cor do tema no body, margem 0: nenhum texto em Times New Roman. */}
                <CssBaseline />
        <ClienteProvider>
            <App />
        </ClienteProvider>
            </ThemeProvider>
        </BrowserRouter>
    </StrictMode>
);