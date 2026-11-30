const AREAS: [string, string][] = [
  ["seguranca", "Segurança e cidadania digital"], ["logica", "Lógica de programação"], ["web", "HTML e CSS"], ["javascript", "JavaScript"],
  ["python", "Python"], ["git", "Git e GitHub"], ["ia", "Inteligência artificial"], ["nuvem", "Computação em nuvem"],
];
const LEVELS = ["Nunca tive contato", "Já ouvi falar", "Já pratiquei um pouco", "Pratico com segurança"];
const SCALES: [string, string][] = [
  ["interest", "Meu interesse por tecnologia é…"],
  ["confidence", "Eu me sinto capaz de aprender programação."],
  ["belonging", "Sinto que a tecnologia também é um lugar para mim."],
  ["pathways", "Conheço caminhos para continuar estudando tecnologia (cursos, técnico, graduação, bolsas)."],
  ["intention", "Pretendo continuar estudando tecnologia depois do programa."],
];
const INTERESTS = ["Sites e design", "Jogos", "Aplicativos", "Dados", "Inteligência artificial", "Robótica", "Segurança digital", "Empreendedorismo"];

export function DiagnosticFields({ phase }: { phase: "inicial" | "final" }) {
  return (
    <>
      <input type="hidden" name="phase" value={phase} />
      <fieldset>
        <legend>Conhecimentos</legend>
        <p className="small muted">Não existe resposta certa. Isso nos ajuda a recomendar sua trilha.</p>
        {AREAS.map(([k, l]) => (
          <div className="field" key={k}>
            <label htmlFor={"k_" + k}>{l}</label>
            <select id={"k_" + k} name={"k_" + k} required defaultValue="">
              <option value="" disabled>Selecione</option>
              {LEVELS.map((t, i) => <option key={i} value={i}>{t}</option>)}
            </select>
          </div>
        ))}
      </fieldset>
      <fieldset>
        <legend>Como você se sente</legend>
        <p className="small muted">1 = discordo totalmente / muito baixo · 5 = concordo totalmente / muito alto</p>
        {SCALES.map(([k, l]) => (
          <fieldset key={k} style={{ border: 0, padding: 0, margin: "0 0 .9rem" }}>
            <legend style={{ fontWeight: 600, padding: 0, color: "var(--ink)" }}>{l}</legend>
            <div className="scale">
              {[1, 2, 3, 4, 5].map((n) => <label key={n}><input type="radio" name={k} value={n} required /> {n}</label>)}
            </div>
          </fieldset>
        ))}
      </fieldset>
      {phase === "inicial" && (
        <>
          <fieldset>
            <legend>Interesses</legend>
            <div className="grid g3">{INTERESTS.map((i) => <label key={i} className="check"><input type="checkbox" name="interests" value={i} /> {i}</label>)}</div>
          </fieldset>
          <fieldset>
            <legend>Condições de acesso</legend>
            <p className="small muted">Visível apenas para a coordenação e a mentora da sua turma, para oferecer apoio.</p>
            <div className="field"><label htmlFor="device">Para estudar, você usa principalmente:</label>
              <select id="device" name="device" required defaultValue=""><option value="" disabled>Selecione</option><option value="computador_proprio">Computador próprio</option><option value="computador_compartilhado">Computador compartilhado</option><option value="somente_celular">Somente celular</option><option value="sem_dispositivo">Não tenho dispositivo</option></select></div>
            <div className="field"><label htmlFor="internet">Sua internet é:</label>
              <select id="internet" name="internet" required defaultValue=""><option value="" disabled>Selecione</option><option value="boa">Boa e estável</option><option value="instavel">Instável</option><option value="somente_dados_moveis">Somente dados móveis</option><option value="sem_acesso">Sem acesso em casa</option></select></div>
            <label className="check"><input type="checkbox" name="needs_support" /> Gostaria de apoio da equipe para acesso a equipamento ou internet.</label>
            <div className="field"><label htmlFor="accessibility_needs">Alguma necessidade de acessibilidade? (opcional)</label><textarea id="accessibility_needs" name="accessibility_needs" maxLength={2000} style={{ minHeight: 80 }} /></div>
          </fieldset>
        </>
      )}
    </>
  );
}
