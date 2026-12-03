import { Routes, Route, Navigate } from "react-router-dom";

import MainLayout from "./layouts/MainLayout";
import Dashboard from "./pages/Dashboard/Dashboard";
import Equipamentos from "./pages/Equipamentos/Equipamentos";
import DashboardEquipamento from "./pages/Equipamentos/DashboardEquipamento";
import DashboardProcesso from "./pages/Processos/DashboardProcesso";
import Processos from "./pages/Processos/Processos";
import Anomalias from "./pages/Anomalias/Anomalias";
import ComparacaoClp from "./pages/ComparacaoClp/ComparacaoClp";
import Tags from "./pages/Tags/Tags";
import CadastrarTag from "./pages/Tags/CadastrarTag";
import CadastrarProcesso from "./pages/Processos/CadastrarProcesso";
import ConhecimentoIA from "./pages/ConhecimentoIA/ConhecimentoIA";
import CentralIA from "./pages/CentralIA/CentralIA";
import BibliotecaConhecimento from "./pages/BibliotecaConhecimento/BibliotecaConhecimento";
import Configuracao from "./pages/Configuracao/Configuracao";
import TreinoPerfil from "./pages/Configuracao/TreinoPerfil/TreinoPerfil";
import TreinoLote from "./pages/Configuracao/TreinoPerfil/TreinoLote";
import ConfiguracaoTecnica from "./pages/Configuracao/ConfiguracaoTecnica/ConfiguracaoTecnica";
import ConfiguracaoIA from "./pages/Configuracao/ConfiguracaoIA/ConfiguracaoIA";
import RelacoesTags from "./pages/Configuracao/RelacoesTags/RelacoesTags";

function App() {
    return (
        <Routes>
            <Route path="/" element={<MainLayout />}>
                <Route index element={<Dashboard />} />
                <Route path="dashboard" element={<Dashboard />} />
                <Route path="equipamentos" element={<Equipamentos />} />
                <Route path="equipamentos/:id" element={<DashboardEquipamento />} />
                <Route path="processos" element={<Processos />} />
                <Route path="processos/:id" element={<DashboardProcesso />} />
                <Route path="anomalias" element={<Anomalias />} />
                <Route path="comparacao-clp" element={<ComparacaoClp />} />
                <Route path="tags" element={<Tags />} />
                <Route path="tags/cadastrar" element={<CadastrarTag />} />
                <Route path="processos/cadastrar" element={<CadastrarProcesso />} />
                <Route path="conhecimento-ia" element={<ConhecimentoIA />} />
                <Route path="central-ia" element={<CentralIA />} />
                <Route path="configuracao" element={<Configuracao />} />
                <Route path="configuracao/treino-perfil" element={<TreinoPerfil />} />
                <Route path="configuracao/treino-perfil/lote" element={<TreinoLote />} />
                <Route path="configuracao/relacoes-tags" element={<RelacoesTags />} />
                <Route path="configuracao/configuracao-tecnica" element={<ConfiguracaoTecnica />} />
                <Route path="configuracao/configuracao-ia" element={<ConfiguracaoIA />} />
                <Route path="biblioteca-conhecimento" element={<BibliotecaConhecimento />} />
            </Route>

            <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
    );
}

export default App;