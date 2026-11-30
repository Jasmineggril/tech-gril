import { RevealEmail } from "@/components/RevealEmail";
import { PasswordInput } from "@/components/PasswordInput";
import { maskEmail } from "@/lib/privacy";
import { requireViewer } from "@/lib/auth";
import { db } from "@/lib/db";
import { fmtDateTime, label } from "@/lib/format";
import { Form } from "@/components/Form";
import { DiagnosticFields } from "@/components/DiagnosticForm";
import { saveDiagnostic } from "../boas-vindas/actions";
import { changeEmail, changePassword, revealEmail, saveConsent, savePrefs, saveProfile, signOutEverywhere } from "./actions";

export const metadata = { title: "Perfil e privacidade" };

export default async function Perfil() {
  const v = await requireViewer();
  const conn = await db();
  const [{ data: prefs }, { data: consents }, { data: diags }] = await Promise.all([
    conn.from("reminder_prefs").select("*").eq("user_id", v.id).maybeSingle(),
    conn.from("consents").select("*").eq("user_id", v.id).order("created_at", { ascending: false }),
    conn.from("diagnostics").select("phase,created_at").eq("user_id", v.id),
  ]);
  const latest = (k: string) => (consents || []).find((c) => c.kind === k);
  const hasFinal = (diags || []).some((d) => d.phase === "final");
  return (
    <div className="stack" style={{ maxWidth: 860 }}>
      <header className="page-head"><h1>Perfil e privacidade</h1><p>Papel: <span className="badge">{v.profile.role === "coordenacao" ? "Administradora" : label(v.profile.role)}</span></p></header>
      <section className="card" aria-labelledby="seguranca">
        <h2 id="seguranca">Acesso e segurança</h2>
        <p>E-mail de acesso: <RevealEmail masked={maskEmail(v.email)} action={revealEmail} /> {v.emailVerified ? <span className="badge ok">verificado</span> : <a className="badge warn" href="/verificar-email">não verificado — confirmar</a>}</p>
        <details><summary>Alterar senha</summary>
          <Form action={changePassword} submit="Alterar senha" reset>
            <div className="field"><label htmlFor="pw-cur">Senha atual</label><PasswordInput id="pw-cur" name="current" autoComplete="current-password" required /></div>
            <div className="grid g2">
              <div className="field"><label htmlFor="pw-new">Nova senha (mínimo de 10 caracteres)</label><PasswordInput id="pw-new" name="next" autoComplete="new-password" minLength={10} required /></div>
              <div className="field"><label htmlFor="pw-again">Repita a nova senha</label><PasswordInput id="pw-again" name="again" autoComplete="new-password" minLength={10} required /></div>
            </div>
          </Form>
        </details>
        <details><summary>Alterar e-mail</summary>
          <p className="small">O novo endereço precisa ser confirmado por código. Até lá, funções administrativas ficam suspensas. Suas sessões serão encerradas.</p>
          <Form action={changeEmail} submit="Alterar e-mail" confirm="Alterar o e-mail de acesso? Você precisará entrar de novo e confirmar o código enviado ao novo endereço.">
            <div className="grid g2">
              <div className="field"><label htmlFor="em-new">Novo e-mail</label><input id="em-new" name="email" type="email" autoComplete="email" required /></div>
              <div className="field"><label htmlFor="em-again">Repita o novo e-mail</label><input id="em-again" name="again" type="email" autoComplete="off" required /></div>
            </div>
            <div className="field"><label htmlFor="em-pw">Senha atual</label><PasswordInput id="em-pw" name="password" autoComplete="current-password" required /></div>
          </Form>
        </details>
        <Form action={signOutEverywhere} submit="Sair de todos os dispositivos" secondary confirm="Encerrar todas as suas sessões, inclusive esta?"><span /></Form>
      </section>
      <section className="card">
        <h2>Meu perfil</h2>
        <Form action={saveProfile}>
          <div className="field"><label htmlFor="full_name">Nome completo</label><input id="full_name" name="full_name" defaultValue={v.profile.full_name} required /></div>
          <div className="field"><label htmlFor="social_name">Nome social / como prefere ser chamada</label><input id="social_name" name="social_name" defaultValue={v.profile.social_name} /></div>
          <div className="grid g2">
            <div className="field"><label htmlFor="schooling">Escolaridade</label><select id="schooling" name="schooling" defaultValue={(v.profile as any).schooling || ""}><option value="">Não informada</option><option value="fundamental_ii">Ensino Fundamental II</option><option value="medio">Ensino Médio</option><option value="graduacao_undf">Graduação na UnDF</option><option value="graduacao_outra">Graduação em outra instituição</option><option value="pos_graduacao">Pós-graduação</option><option value="professora">Professora</option><option value="outro">Outra situação</option></select></div>
            <div className="field"><label htmlFor="tech_level">Experiência com tecnologia</label><select id="tech_level" name="tech_level" defaultValue={(v.profile as any).tech_level || ""}><option value="">Não informada</option><option value="nenhuma">Nunca estudei programação</option><option value="iniciante">Atividade introdutória</option><option value="intermediaria">Já programo um pouco</option><option value="avancada">Programo com segurança</option></select></div>
          </div>
          <div className="field"><label htmlFor="bio">Sobre mim (visível para a turma)</label><textarea id="bio" name="bio" defaultValue={v.profile.bio} maxLength={1000} style={{ minHeight: 80 }} /></div>
        </Form>
      </section>
      <section className="card">
        <h2>Lembretes</h2>
        <p className="small">Lembretes gentis sobre aulas e entregas pendentes, como notificações internas.</p>
        <Form action={savePrefs}>
          <div className="field"><label htmlFor="frequency">Frequência</label>
            <select id="frequency" name="frequency" defaultValue={prefs?.enabled === false ? "nunca" : prefs?.frequency || "semanal"}><option value="diaria">Diária</option><option value="semanal">Semanal</option><option value="nunca">Não quero lembretes</option></select></div>
          <div className="field"><label htmlFor="weekday">Dia da semana (lembrete semanal)</label>
            <select id="weekday" name="weekday" defaultValue={String(prefs?.weekday ?? 1)}>{["Domingo", "Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado"].map((d, i) => <option key={d} value={i}>{d}</option>)}</select></div>
          <label className="check"><input type="checkbox" name="email_opt_in" defaultChecked={!!prefs?.email_opt_in} /> Autorizo também lembretes por e-mail, quando a coordenação ativar esse serviço.</label>
        </Form>
      </section>
      <section className="card">
        <h2>Autorizações</h2>
        <p className="small">Você pode conceder ou revogar quando quiser. Para menores de 18 anos, a divulgação também depende da autorização da pessoa responsável, validada pela coordenação.</p>
        {[["uso_imagem", "Uso da minha imagem em registros do programa (fotos e vídeos de atividades)"], ["exposicao_portfolio", "Divulgação externa de nome e trabalhos que eu escolher no portfólio (sempre com aprovação da coordenação)"]].map(([k, l]) => {
          const c = latest(k);
          return (
            <div key={k} className="card" style={{ boxShadow: "none" }}>
              <p><strong>{l}</strong><br /><span className="small muted">Situação: {c ? (c.granted ? `autorizado em ${fmtDateTime(c.created_at)}` : `não autorizado (registrado em ${fmtDateTime(c.created_at)})`) : "não autorizado"}</span></p>
              <Form action={saveConsent} submit={c?.granted ? "Revogar" : "Autorizar"} secondary={!!c?.granted} inline>
                <input type="hidden" name="kind" value={k} /><input type="hidden" name="granted" value={c?.granted ? "0" : "1"} />
              </Form>
            </div>
          );
        })}
      </section>
      {v.profile.role === "participante" && (
        <section className="card">
          <h2>Avaliação final do programa</h2>
          {hasFinal ? <p className="alert ok">Você já respondeu a avaliação final. Obrigada!</p> : (
            <>
              <p className="small">Responda ao final da sua participação. Compararemos de forma agregada com o diagnóstico inicial para avaliar o impacto do programa. Suas respostas individuais não são exibidas à equipe.</p>
              <Form action={saveDiagnostic} submit="Enviar avaliação final"><DiagnosticFields phase="final" /></Form>
            </>
          )}
        </section>
      )}
      <section className="card">
        <h2>Meus dados</h2>
        <p className="small">Baixe uma cópia dos seus dados (portabilidade, LGPD). Para correção ou eliminação, fale com a coordenação pelo <a href="/ajuda">canal de ajuda</a>.</p>
        <a className="btn secondary" href="/api/meus-dados">Baixar meus dados (JSON)</a>
        <p className="small"><a href="/privacidade">Aviso de privacidade e regras</a></p>
      </section>
    </div>
  );
}
