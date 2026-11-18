import axios from "axios";

// Mesma origem: o proxy do Vite (vite.config.ts) repassa /api para a IAApi.
export const api = axios.create({
    baseURL: "/api",
});
