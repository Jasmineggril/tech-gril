"use client";
import { useActionState, useState } from "react";
import { register } from "@/app/(auth)/cadastro/actions";
import { PasswordInput } from "./PasswordInput";

export function RegisterForm({ token, emailHint }: { token?: string; emailHint?: string | null }) {
  const [state, action, pending] = useActionState(register, null);
  const [age, setAge] = useState("");
  const minor = age === "menor_14" || age === "14_17";
  return (
    <form action={action} noValidate={false}>
      <input type="hidden" name="token" value={token || ""} />
      <div style={{ position: "absolute", left: "-9999px" }} aria-hidden="true">
        <label htmlFor="site">Não preencha</label><input id="site" name="site" tabIndex={-1} autoComplete="off" />
      </div>
      <p className="small muted">Coletamos apenas o necessário para a sua participação. Campos com * são obrigatórios.</p>
      <div className="field"><label htmlFor="full_name">Nome completo *</label><input id="full_name" name="full_name" required autoComplete="name" /></div>
      <div className="field"><label htmlFor="social_name">Como prefere ser chamada (nome social)</label><input id="social_name" name="social_name" autoComplete="nickname" /><p className="hint">Será o nome exibido na plataforma.</p></div>
      <div className="field"><label htmlFor="email">E-mail *</label><input id="email" name="email" type="email" required autoComplete="email" aria-describedby={emailHint ? "email-hint" : undefined} />{emailHint && <p id="email-hint" className="small muted">Este convite está vinculado ao endereço {emailHint}. Digite-o por completo.</p>}</div>
      <div className="field"><label htmlFor="password">Crie uma senha *</label><PasswordInput id="password" name="password" minLength={8} required autoComplete="new-password" aria-describedby="pw-hint" /><p className="hint" id="pw-hint">Mínimo de 8 caracteres. Use uma senha exclusiva.</p></div>
      <div className="field">
        <label htmlFor="age_group">Faixa etária *</label>
        <select id="age_group" name="age_group" required value={age} onChange={(e) => setAge(e.target.value)}>
          <option value="">Selecione</option><option value="menor_14">Menos de 14 anos</option><option value="14_17">14 a 17 anos</option><option value="18_mais">18 anos ou mais</option>
        </select>
      </div>
      <div className="field">
        <label htmlFor="audience">Vínculo *</label>
        <select id="audience" name="audience" required defaultValue="">
          <option value="">Selecione</option><option value="educacao_basica">Estudante da educação básica</option><option value="universitaria">Estudante universitária</option><option value="comunidade">Comunidade / mulher adulta</option>
        </select>
      </div>
      <div className="field">
        <label htmlFor="schooling">Escolaridade (etapa atual) *</label>
        <select id="schooling" name="schooling" required defaultValue="">
          <option value="">Selecione</option>
          <option value="fundamental_ii">Ensino Fundamental II (6º ao 9º ano)</option>
          <option value="medio">Ensino Médio</option>
          <option value="graduacao_undf">Graduação na UnDF</option>
          <option value="graduacao_outra">Graduação em outra instituição</option>
          <option value="pos_graduacao">Pós-graduação</option>
          <option value="professora">Professora</option>
          <option value="outro">Outra situação</option>
        </select>
        <p className="hint">O Ensino Fundamental I ainda não é atendido: é uma possível expansão, sujeita à definição da coordenação.</p>
      </div>
      <div className="field">
        <label htmlFor="tech_level">Experiência com tecnologia *</label>
        <select id="tech_level" name="tech_level" required defaultValue="">
          <option value="">Selecione</option>
          <option value="nenhuma">Nunca estudei programação</option>
          <option value="iniciante">Já fiz alguma atividade introdutória</option>
          <option value="intermediaria">Já programo um pouco</option>
          <option value="avancada">Programo com segurança</option>
        </select>
        <p className="hint">É diferente da escolaridade: serve para recomendar o nível da sua trilha.</p>
      </div>
      <div className="field"><label htmlFor="institution">Escola ou instituição (opcional)</label><input id="institution" name="institution" /></div>
      {minor && (
        <fieldset>
          <legend>Pessoa responsável legal</legend>
          <p className="small">Para participantes menores de 18 anos, a participação depende da autorização da pessoa responsável, validada pela coordenação. Até a validação, o acesso fica em análise.</p>
          <div className="field"><label htmlFor="guardian_name">Nome da pessoa responsável *</label><input id="guardian_name" name="guardian_name" required /></div>
          <div className="field"><label htmlFor="guardian_contact">Telefone ou e-mail da pessoa responsável *</label><input id="guardian_contact" name="guardian_contact" required /></div>
        </fieldset>
      )}
      <label className="check"><input type="checkbox" name="terms" required /> <span>Li e aceito as <a href="/privacidade#regras" target="_blank">regras de participação</a>. *</span></label>
      <label className="check"><input type="checkbox" name="privacy" required /> <span>Li o <a href="/privacidade" target="_blank">aviso de privacidade</a> e entendo como meus dados serão usados. *</span></label>
      {state && !state.ok && <p className="alert err" role="alert">{state.message}</p>}
      <button className="btn" type="submit" disabled={pending} style={{ width: "100%" }}>{pending ? "Criando sua conta…" : "Criar conta"}</button>
    </form>
  );
}
