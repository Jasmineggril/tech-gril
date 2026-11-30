import { auth } from "@/lib/neon-auth";

// Encaminha as chamadas de autenticação do navegador para o Neon Auth (cookies assinados no próprio domínio).
export const { GET, POST, PUT, DELETE, PATCH } = auth.handler();
