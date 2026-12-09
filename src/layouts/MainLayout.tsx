import {
    Box,
    Drawer,
    List,
    ListItemButton,
    ListItemIcon,
    ListItemText,
    Toolbar,
} from "@mui/material";

import Divider from "@mui/material/Divider";
import Typography from "@mui/material/Typography";

import { Outlet, useLocation, useNavigate } from "react-router-dom";

import DashboardIcon from "@mui/icons-material/Dashboard";
import PrecisionManufacturingIcon from "@mui/icons-material/PrecisionManufacturing";
import AccountTreeIcon from "@mui/icons-material/AccountTree";
import LocalOfferIcon from "@mui/icons-material/LocalOffer";
import WarningIcon from "@mui/icons-material/Warning";
import CompareArrowsIcon from "@mui/icons-material/CompareArrows";
import SettingsIcon from "@mui/icons-material/Settings";
import CategoryIcon from "@mui/icons-material/Category";

import Header from "../components/Header/Header";
import { ALTURA_TOPO_PX } from "../services/modoFake";
import { superficie } from "../theme/theme";
import AppBreadcrumbs from "../components/Breadcrumbs/AppBreadcrumbs";
import PsychologyIcon from "@mui/icons-material/Psychology";
import AutoStoriesIcon from "@mui/icons-material/AutoStories";

const drawerWidth = 260;

const menuDashboard = [
    { label: "Dashboard", icon: <DashboardIcon />, path: "/dashboard" },
];

const menuIndustrial = [
    { label: "Equipamentos", icon: <PrecisionManufacturingIcon />, path: "/equipamentos" },
    { label: "Processos", icon: <AccountTreeIcon />, path: "/processos" },
    { label: "Tags", icon: <LocalOfferIcon />, path: "/tags" },
];

const menuIA = [
    { label: "Anomalias", icon: <WarningIcon />, path: "/anomalias" },
    { label: "IA × Alarmes do CLP", icon: <CompareArrowsIcon />, path: "/comparacao-clp" },
   { label: "Dashboard da IA", icon: <PsychologyIcon />, path: "/conhecimento-ia" },
    { label: "Biblioteca da IA", icon: <AutoStoriesIcon />, path: "/biblioteca-conhecimento" }
];

const menuSistema = [
    { label: "Configuração", icon: <SettingsIcon />, path: "/configuracao" },
    { label: "Categorias e motivos", icon: <CategoryIcon />, path: "/central-ia" },
];

function MainLayout() {
    const navigate = useNavigate();
    const location = useLocation();

    function estaAtivo(path: string) {
        return location.pathname === path || location.pathname.startsWith(path + "/");
    }

    function renderMenu(items: typeof menuDashboard) {
        return items.map((item) => {
            const ativo = estaAtivo(item.path);

            return (
                <ListItemButton
                    key={item.label}
                    onClick={() => navigate(item.path)}
                    sx={{
                        borderRadius: "12px",
                        mb: 0.5,
                        py: 1,
                        backgroundColor: ativo ? "primary.main" : "transparent",
                        color: ativo ? "#FFFFFF" : "text.secondary",
                        "&:hover": {
                            backgroundColor: ativo ? "primary.main" : superficie.hover,
                            color: ativo ? "#FFFFFF" : "text.primary",
                        },
                    }}
                >
                    <ListItemIcon
                        sx={{
                            color: "inherit",
                            minWidth: 40,
                            "& svg": {
                                fontSize: 22,
                            },
                        }}
                    >
                        {item.icon}
                    </ListItemIcon>

                    <ListItemText
                        primary={
                            <Typography sx={{ fontWeight: ativo ? 600 : 500, fontSize: 14 }}>
                                {item.label}
                            </Typography>
                        }
                    />
                </ListItemButton>
            );
        });
    }

    return (
        <Box sx={{ display: "flex", minHeight: "100vh" }}>
            <Header />

            <Drawer
                variant="permanent"
                sx={{
                    width: drawerWidth,
                    flexShrink: 0,
                    [`& .MuiDrawer-paper`]: {
                        width: drawerWidth,
                        boxSizing: "border-box",
                        backgroundColor: "background.paper",
                        backgroundImage: "none",
                        borderRight: "1px solid",
                        borderColor: "divider",
                    },
                }}
            >
                <Toolbar sx={{ minHeight: `${ALTURA_TOPO_PX}px !important` }} />

                <List sx={{ px: 1 }}>
                    {renderMenu(menuDashboard)}

                    <Divider sx={{ my: 2 }} />

                    <Typography sx={sectionTitleStyle}>
                        PLANTA INDUSTRIAL
                    </Typography>

                    {renderMenu(menuIndustrial)}

                    <Divider sx={{ my: 2 }} />

                    <Typography sx={sectionTitleStyle}>
                        INTELIGÊNCIA
                    </Typography>

                    {renderMenu(menuIA)}

                    <Divider sx={{ my: 2 }} />

                    <Typography sx={sectionTitleStyle}>
                        SISTEMA
                    </Typography>

                    {renderMenu(menuSistema)}
                </List>
            </Drawer>

            <Box
                component="main"
                sx={{
                    flexGrow: 1,
                    // Encolhe até a janela: tabela larga rola dentro dela, não a página.
                    minWidth: 0,
                    p: 3,
                    backgroundColor: "background.default",
                    minHeight: "100vh",
                }}
            >
                {/* Espaço da barra fixa do topo (mais a faixa "Dados de exemplo", se aparecer). */}
                <Toolbar sx={{ minHeight: `${ALTURA_TOPO_PX}px !important` }} />

                <AppBreadcrumbs />

                <Outlet />
            </Box>
        </Box>
    );
}

const sectionTitleStyle = {
    color: "text.disabled",
    fontSize: 11,
    fontWeight: 600,
    px: 2,
    mb: 1,
    letterSpacing: 1,
};

export default MainLayout;