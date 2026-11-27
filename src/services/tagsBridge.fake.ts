// Catálogo falso do Bridge (GET /api/tags/bridge/{clienteId}) para o modo de dados falsos do
// cadastro de tag (VITE_CADASTRO_TAG_FAKE=1). Só é carregado com a variável ligada, pelo módulo
// falso do treino (treinoPerfil.fake.ts), que guarda a memória comum da Configuração.
//
// Descrições iguais às dos outros dados falsos (lista de Tags, anomalias); unidades que combinam com
// os cenários do treino falso. "media" e "desvio" são o comportamento típico da tag: o treino falso
// usa esses valores na prévia de uma tag do catálogo sem cenário próprio (ex.: recém-cadastrada).

import type { BridgeTag } from "../contexts/ClienteContext";

export interface TagBridgeFake {
    sufixo: string;
    descricao: string;
    unidade: string;
    media: number;
    desvio: number;
}

export const CATALOGO_BRIDGE: TagBridgeFake[] = [
    { sufixo: "TAG22", descricao: "Temperatura ambiente", unidade: "°C", media: 52.1, desvio: 1.8 },
    { sufixo: "TAG24", descricao: "Rotação da bomba B-01", unidade: "", media: 6, desvio: 2 },
    { sufixo: "TAG25", descricao: "Vazão de recalque", unidade: "m³/h", media: 31.5, desvio: 1.1 },
    { sufixo: "TAG26", descricao: "Vazão de entrada do reservatório", unidade: "m³/h", media: 38.2, desvio: 3.3 },
    { sufixo: "TAG27", descricao: "Vazão de saída do reservatório", unidade: "m³/h", media: 37.9, desvio: 2.1 },
    { sufixo: "TAG28", descricao: "Nível do reservatório", unidade: "", media: 0.04, desvio: 0.01 },
    { sufixo: "TAG30", descricao: "Pressão de descarga", unidade: "bar", media: 7.35, desvio: 0.41 },
    { sufixo: "TAG31", descricao: "Contador de vida do CLP 1", unidade: "", media: 9.8, desvio: 0.5 },
    { sufixo: "TAG33", descricao: "Pressão de sucção", unidade: "kPa", media: 101.3, desvio: 3.2 },
    { sufixo: "TAG34", descricao: "Temperatura do mancal", unidade: "°C", media: 58.4, desvio: 1.5 },
    { sufixo: "TAG35", descricao: "Corrente do motor B-01", unidade: "A", media: 42.5, desvio: 1.6 },
    { sufixo: "TAG36", descricao: "Corrente do motor B-02", unidade: "A", media: 41.8, desvio: 1.9 },
    { sufixo: "TAG37", descricao: "Vibração do mancal", unidade: "mm/s", media: 2.4, desvio: 0.3 },
    { sufixo: "TAG38", descricao: "Temperatura do óleo", unidade: "°C", media: 61.2, desvio: 1.4 },
    { sufixo: "TAG39", descricao: "pH da água tratada", unidade: "pH", media: 7.1, desvio: 0.15 },
    { sufixo: "TAG40", descricao: "Contador de vida do CLP 2", unidade: "", media: 48.2, desvio: 2.4 },
    { sufixo: "TAG42", descricao: "Estado da bomba B-01", unidade: "", media: 3, desvio: 0.8 },
    { sufixo: "TAG43", descricao: "Estado da bomba B-02", unidade: "", media: 2, desvio: 0.8 },
];

export function tagBridgeFake(clienteId: string, tagName: string): TagBridgeFake | null {
    return (
        CATALOGO_BRIDGE.find((t) => `${clienteId}.${t.sufixo}`.toUpperCase() === tagName.toUpperCase()) ?? null
    );
}

// Como o Bridge: nome completo "CLIENTE.TAGnn", nome curto, apelido, unidade e descrição.
export function listarTagsBridgeFake(clienteId: string): BridgeTag[] {
    return CATALOGO_BRIDGE.map((t) => ({
        fullName: `${clienteId}.${t.sufixo}`,
        name: t.sufixo,
        apelido: t.descricao,
        unidade: t.unidade,
        descricao: t.descricao,
    }));
}
