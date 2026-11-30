"use client";
import { useMemo } from "react";
import { createRealtimeClient, type SealedLiveQuery } from "@neon/realtime/client";
import { RealtimeProvider, useLiveQuery } from "@neon/realtime-react";
import { sealUnreadAction } from "@/app/realtime-actions";

type Row = { unread: number };

function Count({ sealed, initial, render }: { sealed: SealedLiveQuery<Row>; initial: number; render: (n: number, live: boolean) => React.ReactNode }) {
  const { data, status } = useLiveQuery(sealed, { refreshQuery: () => sealUnreadAction() as Promise<SealedLiveQuery<Row>>, initialData: [{ unread: initial }] });
  const n = Number(data?.[0]?.unread ?? initial);
  return <>{render(n, status === "live")}</>;
}

/** Sino de notificações com contador ao vivo (Neon Realtime). Sem Realtime configurado, mostra o valor do servidor. */
export function LiveBell({ url, sealed, initial }: { url?: string; sealed?: SealedLiveQuery<Row> | null; initial: number }) {
  const client = useMemo(() => (url && sealed ? createRealtimeClient({ url }) : null), [url, sealed]);
  const view = (n: number, live: boolean) => (
    <a className="topbar-bell" href="/notificacoes" aria-label={`Notificações${n ? `: ${n} não lidas` : ""}`} data-live={live ? "1" : "0"} data-unread={n}>
      🔔{n ? <span className="dot-count">{n > 9 ? "9+" : n}</span> : null}
    </a>
  );
  if (!client || !sealed) return view(initial, false);
  return <RealtimeProvider client={client}><Count sealed={sealed} initial={initial} render={view} /></RealtimeProvider>;
}
