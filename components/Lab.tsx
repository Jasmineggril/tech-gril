"use client";
import { useEffect, useRef, useState } from "react";

const PYODIDE = "https://cdn.jsdelivr.net/pyodide/v0.26.4/full/pyodide.js";

const EXAMPLES = {
  web: `<!-- HTML, CSS e JavaScript -->
<h1>Olá, TECH GIRL!</h1>
<button id="b" type="button">Clique</button>
<p id="saida" aria-live="polite">0 cliques</p>
<style>
  body { font-family: system-ui; background: #fbf6ef; color: #3b1d22; padding: 1rem; }
  button { background: #7a1f2b; color: #fff; border: 0; padding: .6rem 1rem; border-radius: 999px; }
</style>
<script>
  let n = 0;
  document.querySelector("#b").addEventListener("click", () => {
    n++;
    document.querySelector("#saida").textContent = n + " cliques";
    console.log("cliques:", n);
  });
</script>`,
  python: `# Python no navegador (isolado)
oficinas = {"Lógica": 12, "Web": 18, "Python": 9}
capacidade = 15

for nome, inscritas in oficinas.items():
    situacao = "lotada" if inscritas >= capacidade else "com vagas"
    print(f"{nome}: {inscritas} inscritas — {situacao}")

def taxa(inscritas, cap):
    return 0 if cap == 0 else round(inscritas / cap * 100)

assert taxa(10, 20) == 50
print("Testes passaram!")`,
};

// Página isolada: origem opaca (sem allow-same-origin), sem acesso a cookies/sessão; CSP bloqueia rede.
function webDoc(code: string) {
  const bridge = `<script>(function(){const send=(t,a)=>parent.postMessage({lab:1,t,m:a.map(x=>{try{return typeof x==='object'?JSON.stringify(x):String(x)}catch(e){return String(x)}}).join(' ')},'*');['log','info','warn','error'].forEach(k=>{const o=console[k];console[k]=(...a)=>{send(k,a);o.apply(console,a)}});window.onerror=(m,s,l)=>send('error',['Erro: '+m+' (linha '+l+')']);})();<\/script>`;
  return `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data:; font-src data:">${bridge}</head><body>${code}</body></html>`;
}
function pyDoc(code: string) {
  return `<!doctype html><html><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline' 'unsafe-eval' 'wasm-unsafe-eval' https://cdn.jsdelivr.net; connect-src https://cdn.jsdelivr.net; style-src 'unsafe-inline'">
<script src="${PYODIDE}"><\/script></head><body><script>
const send=(t,m)=>parent.postMessage({lab:1,t,m},'*');
(async()=>{try{send('info','Carregando Python… (na primeira vez pode demorar)');const py=await loadPyodide({stdout:m=>send('log',m),stderr:m=>send('error',m)});send('info','Executando…');await py.runPythonAsync(${JSON.stringify(code)});send('done','Execução concluída.');}catch(e){send('error',String(e.message||e).split('\\n').slice(-4).join('\\n'));send('done','');}})();
<\/script></body></html>`;
}

export function Lab({ initialWeb, initialPy }: { initialWeb: string; initialPy: string }) {
  const [tab, setTab] = useState<"web" | "python">("web");
  const [code, setCode] = useState({ web: initialWeb || EXAMPLES.web, python: initialPy || EXAMPLES.python });
  const [out, setOut] = useState<{ t: string; m: string }[]>([]);
  const [doc, setDoc] = useState("");
  const [saved, setSaved] = useState("");
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const kill = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const on = (e: MessageEvent) => { if (e.data?.lab && e.source && (e.source as Window) !== window) setOut((o) => [...o.slice(-200), { t: e.data.t, m: e.data.m }]); };
    window.addEventListener("message", on);
    return () => window.removeEventListener("message", on);
  }, []);

  const save = async (which: "web" | "python", content: string) => {
    try {
      const r = await fetch("/api/rascunho", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ key: `lab:${which}`, content }) });
      setSaved(r.ok ? `✓ Código salvo às ${new Date().toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}` : "Não foi possível salvar agora.");
    } catch { setSaved("Sem conexão: o código continua nesta página."); }
  };
  const run = () => {
    setOut([]);
    if (kill.current) clearTimeout(kill.current);
    setDoc(tab === "web" ? webDoc(code.web) : pyDoc(code.python));
    // Encerra execuções longas (laços infinitos) removendo o ambiente isolado
    kill.current = setTimeout(() => { setDoc(""); setOut((o) => [...o, { t: "warn", m: "Execução interrompida após 20 segundos." }]); }, 20000);
  };

  return (
    <div className="stack">
      <div className="tabs" role="tablist" aria-label="Linguagem">
        {(["web", "python"] as const).map((k) => <a key={k} href="#" role="tab" aria-selected={tab === k} aria-current={tab === k ? "page" : undefined} onClick={(e) => { e.preventDefault(); setTab(k); setDoc(""); setOut([]); }}>{k === "web" ? "HTML, CSS e JavaScript" : "Python"}</a>)}
      </div>
      <div className="grid g2">
        <div>
          <label htmlFor="lab-code">Código</label>
          <textarea id="lab-code" value={code[tab]} spellCheck={false} style={{ fontFamily: "ui-monospace, monospace", minHeight: 360, fontSize: ".9rem" }}
            onChange={(e) => { const v = e.target.value; setCode((c) => ({ ...c, [tab]: v })); if (timer.current) clearTimeout(timer.current); timer.current = setTimeout(() => save(tab, v), 2000); }}
            onKeyDown={(e) => { if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) { e.preventDefault(); run(); } }} />
          <div className="row" style={{ marginTop: ".5rem" }}>
            <button className="btn" type="button" onClick={run}>▶ Executar (Ctrl+Enter)</button>
            <button className="btn secondary" type="button" onClick={() => setCode((c) => ({ ...c, [tab]: EXAMPLES[tab] }))}>Restaurar exemplo</button>
            <span className="small" role="status" aria-live="polite">{saved}</span>
          </div>
        </div>
        <div>
          {tab === "web" && <><p style={{ fontWeight: 600, margin: "0 0 .3rem" }}>Resultado</p><iframe title="Resultado do código (ambiente isolado)" sandbox="allow-scripts" srcDoc={doc} style={{ width: "100%", height: 220, border: "1px solid var(--line)", borderRadius: 10, background: "#fff" }} /></>}
          {tab === "python" && doc && <iframe title="Ambiente Python isolado" sandbox="allow-scripts" srcDoc={doc} style={{ width: 0, height: 0, border: 0, position: "absolute" }} />}
          <p style={{ fontWeight: 600, margin: ".6rem 0 .3rem" }}>Console</p>
          <pre aria-live="polite" style={{ minHeight: 120, maxHeight: 260, overflow: "auto" }}>{out.length ? out.map((o, i) => <div key={i} style={{ color: o.t === "error" ? "#ffb3b3" : o.t === "warn" ? "#ffd99a" : o.t === "info" || o.t === "done" ? "#c9d4ff" : undefined }}>{o.m}</div>) : "As mensagens aparecerão aqui."}</pre>
        </div>
      </div>
    </div>
  );
}
