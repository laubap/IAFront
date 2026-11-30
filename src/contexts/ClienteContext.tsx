import {
    createContext,
    useContext,
    useEffect,
    useMemo,
    useState,
} from "react";

import type { ReactNode } from "react";

import { listarTagsBridge } from "../services/cadastroTag";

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
    // Tag no catálogo (descrição, unidade), pelo nome completo ou curto; undefined = não está no catálogo.
    dadosDaTag: (tag: string) => BridgeTag | undefined;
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

        const lista = await listarTagsBridge(CLIENTE_ID);

        // O Bridge filtra pelo começo do nome: cliente=PK2 devolve também PK29.*.
        // Fica só o que é deste cliente (BACKLOG da IAApi).
        const prefixo = `${CLIENTE_ID}.`.toUpperCase();

        setTags(
            lista.filter((tag) =>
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

    const porNome = useMemo(
        () => new Map(tags.map((tag) => [tag.fullName.toUpperCase(), tag])),
        [tags]
    );

    function dadosDaTag(tag: string) {
        // "TAG27^2" (entrada ao quadrado de uma relação) é a TAG27.
        const nome = tag.trim().toUpperCase().replace(/\^\d+$/, "");
        return porNome.get(nome.includes(".") ? nome : `${CLIENTE_ID}.${nome}`.toUpperCase());
    }

    return (
        <ClienteContext.Provider
            value={{
                clienteId: CLIENTE_ID,
                tags,
                carregandoTags,
                atualizarTags,
                dadosDaTag,
            }}
        >
            {children}
        </ClienteContext.Provider>
    );
}

export function useCliente() {
    return useContext(ClienteContext);
}