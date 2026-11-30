export type ActionState = { ok: boolean; message: string; at?: number; data?: unknown } | null;

/** Envolve uma Server Action: transforma erros em mensagens compreensíveis. */
export function act(fn: (fd: FormData) => Promise<string | { message: string; data?: unknown } | void>) {
  return async (_prev: ActionState, fd: FormData): Promise<ActionState> => {
    try {
      const r = await fn(fd);
      if (typeof r === "object" && r) return { ok: true, message: r.message, data: r.data, at: Date.now() };
      return { ok: true, message: r || "Salvo.", at: Date.now() };
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Não foi possível concluir. Tente novamente.";
      // Erros internos do Next (redirect) precisam ser propagados
      if (msg === "NEXT_REDIRECT" || (e as { digest?: string })?.digest?.startsWith("NEXT_")) throw e;
      return { ok: false, message: msg, at: Date.now() };
    }
  };
}
