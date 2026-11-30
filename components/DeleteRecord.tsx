import { Form } from "./Form";
import { deleteRecord } from "@/app/(app)/gestao/lixeira/actions";

/** Exclusão administrativa com confirmação digitada; o registro vai para a lixeira (restaurável). */
export function DeleteRecord({ kind, id, name }: { kind: string; id: string; name: string }) {
  return (
    <details className="danger-zone">
      <summary>Excluir</summary>
      <Form action={deleteRecord} submit="Excluir definitivamente" secondary confirm={`Excluir “${name}”? Ele irá para a lixeira e poderá ser restaurado.`}>
        <input type="hidden" name="kind" value={kind} /><input type="hidden" name="id" value={id} />
        <div className="field"><label htmlFor={`del-${id}`}>Digite EXCLUIR para confirmar</label><input id={`del-${id}`} name="confirmacao" autoComplete="off" required pattern="[Ee][Xx][Cc][Ll][Uu][Ii][Rr]" /></div>
      </Form>
    </details>
  );
}
