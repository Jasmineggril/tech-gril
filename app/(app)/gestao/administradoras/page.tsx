import { requireViewer } from "@/lib/auth";
import { admin } from "@/lib/db";
import { withTx } from "@/lib/db/pool";
import { configuredSlots } from "@/lib/admins";
import { maskEmail } from "@/lib/privacy";
import { fmtDateTime } from "@/lib/format";

export const metadata = { title: "Administradoras" };

type Row = { id: string; email: string; verified: boolean; sessions: number; last: string | null };

export default async function Administradoras() {
  await requireViewer({ roles: ["coordenacao"] });
  const slots = configuredSlots();
  const emails = slots.filter((s) => s.configured).map((s) => s.email);
  const accounts = emails.length
    ? ((await withTx(undefined, (q) => q(`select u.id, lower(u.email) as email, u."emailVerified" as verified,
        (select count(*)::int from neon_auth.session s where s."userId" = u.id and s."expiresAt" > now()) as sessions,
        (select max(s."createdAt") from neon_auth.session s where s."userId" = u.id) as last
        from neon_auth."user" u where lower(u.email) = any($1)`, [emails]))).rows as Row[])
    : [];
  const { data: admins } = await admin().from("profiles").select("id,full_name,status").eq("role", "coordenacao");
  const active = (admins || []).filter((a) => a.status === "aprovada").length;
  return (
    <div className="stack">
      <header className="page-head">
        <h1>Administradoras</h1>
        <p>As três integrantes da equipe têm os mesmos poderes administrativos completos. O acesso depende de duas condições: o e-mail estar no campo protegido da configuração do servidor e a titular confirmar esse e-mail por código. Nome cadastrado não concede privilégio.</p>
      </header>
      <section className="card">
        <h2>Postos administrativos</h2>
        <div className="table-wrap"><table>
          <thead><tr><th>Integrante</th><th>Apresentação institucional</th><th>Campo protegido</th><th>E-mail</th><th>Conta</th><th>Último acesso</th></tr></thead>
          <tbody>{slots.map((s) => {
            const a = accounts.find((x) => x.email === s.email);
            const prof = a && (admins || []).find((p) => p.id === a.id);
            const state = !s.configured ? ["warn", "Aguardando a proprietária preencher o campo"] : !a ? ["outline", "Aguardando ativação pela titular"] : !a.verified ? ["warn", "E-mail ainda não verificado"] : prof?.status === "aprovada" ? ["ok", "Ativa — acesso completo"] : prof ? ["err", "Desativada"] : ["warn", "Verificada; acesso liberado no próximo login"];
            return (
              <tr key={s.key}>
                <td>{s.name}</td><td>{s.title}</td><td><code>{s.key}</code></td>
                <td>{s.configured ? maskEmail(s.email) : "—"}</td>
                <td><span className={`badge ${state[0]}`}>{state[1]}</span>{a ? <span className="small muted"> · {a.sessions} sessão(ões)</span> : null}</td>
                <td>{a?.last ? fmtDateTime(a.last) : "—"}</td>
              </tr>
            );
          })}</tbody>
        </table></div>
        <p className="small muted">Administradoras ativas no sistema: {active}. A última administradora ativa não pode ser desativada nem rebaixada.</p>
      </section>
      <section className="card">
        <h2>Como ativar uma conta</h2>
        <ol className="small">
          <li>A proprietária preenche o campo protegido da integrante (Vercel → Settings → Environment Variables, tipo <em>Sensitive</em>, sem prefixo <code>NEXT_PUBLIC_</code>) e publica de novo.</li>
          <li>A titular abre <a href="/cadastro/administradora">/cadastro/administradora</a>, informa o próprio e-mail e cria a senha.</li>
          <li>Entra na plataforma e confirma o código de 6 dígitos enviado ao e-mail.</li>
          <li>No acesso seguinte, a área administrativa fica disponível. Cada etapa fica registrada na auditoria.</li>
        </ol>
      </section>
    </div>
  );
}
