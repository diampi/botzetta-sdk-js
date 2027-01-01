import type { Chamadas } from "./conversas";
import type {
  ContatoPessoa, CriarContatoPessoa, CriarDocumentoPessoa, CriarEnderecoPessoa, CriarVinculoPessoa, DadosContatoPessoa,
  DadosDocumentoPessoa, DadosEnderecoPessoa, DadosVinculoPessoa, DocumentoPessoa, EnderecoPessoa, VinculoPessoa
} from "./tipos";

/**
 * 1.12: complementos aninhados na pessoa (/pessoas/:id/<recurso>[/:filhoId]).
 * O filho é sempre conferido junto com a pessoa: id de outra pessoa ou empresa → 404.
 */
export const criarComplementos = ({ obter, escrever, criar }: Chamadas, excluir: (caminho: string) => Promise<void>) => {
  const complemento = <T, Criar, Dados>(recurso: string) => ({
    listar: (pessoaId: number) => obter<{ dados: T[] }>(`/pessoas/${pessoaId}/${recurso}`),
    criar: (pessoaId: number, dados: Criar, o: { idempotencyKey: string }) => criar<T>(`/pessoas/${pessoaId}/${recurso}`, dados, o),
    atualizar: (pessoaId: number, id: number, dados: Dados) => escrever<T>("PATCH", `/pessoas/${pessoaId}/${recurso}/${id}`, dados),
    /**
     * Remove (soft-delete). Repetir a remoção de um id já removido → 404. Como o DELETE é repetido em
     * 5xx/timeout, um 404 pode significar que a primeira tentativa já removeu: trate 404 como "já removido".
     */
    remover: (pessoaId: number, id: number) => excluir(`/pessoas/${pessoaId}/${recurso}/${id}`)
  });
  return {
    /** 1.12: contatos da ficha. Um WhatsApp também vira contato do atendimento vinculado à pessoa. */
    contatos: complemento<ContatoPessoa, CriarContatoPessoa, DadosContatoPessoa>("contatos"),
    /** 1.12 */
    documentos: complemento<DocumentoPessoa, CriarDocumentoPessoa, DadosDocumentoPessoa>("documentos"),
    /** 1.12: `listar` traz o padrão primeiro. */
    enderecos: complemento<EnderecoPessoa, CriarEnderecoPessoa, DadosEnderecoPessoa>("enderecos"),
    /**
     * 1.68: pessoas vinculadas (família, sócio, funcionário...). Um vínculo aparece nas duas fichas, cada uma com a sua
     * relação. Relação repetida entre as mesmas pessoas → 409 ERR_CONFLITO; a própria pessoa → 400.
     */
    vinculos: complemento<VinculoPessoa, CriarVinculoPessoa, DadosVinculoPessoa>("vinculos")
  };
};
