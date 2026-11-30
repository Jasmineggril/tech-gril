import { requireViewer } from "@/lib/auth";
import { db } from "@/lib/db";
import { Lab } from "@/components/Lab";

export const metadata = { title: "Laboratório" };

export default async function Laboratorio() {
  const v = await requireViewer();
  const conn = await db();
  const { data } = await conn.from("drafts").select("key,content").eq("user_id", v.id).in("key", ["lab:web", "lab:python"]);
  const get = (k: string) => data?.find((d) => d.key === k)?.content || "";
  return (
    <div className="stack">
      <header className="page-head"><h1>Laboratório de programação</h1><p>Teste exemplos das aulas com segurança. O código roda em um ambiente isolado no seu navegador, sem acesso à sua conta ou à internet (o Python baixa apenas o interpretador, ~10 MB, na primeira vez). Seu código é salvo automaticamente.</p></header>
      <Lab initialWeb={get("lab:web")} initialPy={get("lab:python")} />
      <p className="small muted">Conexão limitada? Prefira a aba HTML/CSS/JS, que não baixa nada. Para entregar, copie o código na atividade prática ou no portfólio.</p>
    </div>
  );
}
