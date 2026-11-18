import {
    createContext,
    useContext,
    useEffect,
    useState,
} from "react";

import type { ReactNode } from "react";

import { api } from "../services/api";

export interface BridgeTag {
    fullName: string;
    name: string;
    apelido: string;
    unidade: string;
    descricao: string;
}

interface ClienteContextType {
    clienteId: string;
    tags: BridgeTag[];
    carregandoTags: boolean;
    atualizarTags: () => Promise<void>;
}

// Vem de VITE_CLIENTE_ID (.env.local); padrão PK7. Futuramente virá do login.
const CLIENTE_ID: string = import.meta.env.VITE_CLIENTE_ID?.trim() || "PK7";

const ClienteContext = createContext<ClienteContextType>(
    {} as ClienteContextType
);

export function ClienteProvider({
    children,
}: {
    children: ReactNode;
}) {
    const [tags, setTags] = useState<BridgeTag[]>([]);
    const [carregandoTags, setCarregandoTags] = useState(true);

async function atualizarTags() {
    try {
        setCarregandoTags(true);

        const response = await api.get<BridgeTag[]>(`/tags/bridge/${CLIENTE_ID}`);

        // O Bridge filtra pelo começo do nome: cliente=PK2 devolve também PK29.*.
        // Fica só o que é deste cliente (BACKLOG da IAApi).
        const prefixo = `${CLIENTE_ID}.`.toUpperCase();

        setTags(
            response.data.filter((tag) =>
                tag.fullName?.toUpperCase().startsWith(prefixo)
            )
        );
    } catch (error) {
        console.error(error);
    } finally {
        setCarregandoTags(false);
    }
}
    useEffect(() => {
        atualizarTags();
    }, []);

    return (
        <ClienteContext.Provider
            value={{
                clienteId: CLIENTE_ID,
                tags,
                carregandoTags,
                atualizarTags,
            }}
        >
            {children}
        </ClienteContext.Provider>
    );
}

export function useCliente() {
    return useContext(ClienteContext);
}