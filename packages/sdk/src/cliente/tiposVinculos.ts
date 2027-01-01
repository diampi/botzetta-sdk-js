/** 1.68: o que a pessoa vinculada é da pessoa consultada. Os nomes e as inversas vêm de `tiposVinculo.listar()`. */
export type RelacaoPessoa =
  | "conjuge"
  | "pai_mae"
  | "filho"
  | "irmao"
  | "responsavel"
  | "dependente"
  | "socio"
  | "empregador"
  | "funcionario"
  | "representada"
  | "representante"
  | "indicador"
  | "indicado"
  | "outro";

/** 1.68: uma pessoa vinculada à pessoa consultada. */
export interface VinculoPessoa {
  id: number;
  /** Só id e nome: para telefone e o resto, `pessoas.obter(pessoa.id)`. */
  pessoa: { id: number; nome: string };
  /** O que `pessoa` é da pessoa consultada: `filho` = `pessoa` é filho(a) dela. */
  relacao: RelacaoPessoa;
  /** A mesma nas duas fichas. */
  observacao: string | null;
}

export interface CriarVinculoPessoa {
  /** Pessoa da mesma empresa, já cadastrada. */
  pessoaId: number;
  relacao: RelacaoPessoa;
  /** Até 500 caracteres. */
  observacao?: string | null;
}

/** Ao menos um campo. Para trocar a pessoa, remova o vínculo e crie outro. */
export interface DadosVinculoPessoa {
  relacao?: RelacaoPessoa;
  observacao?: string | null;
}

/** 1.68: item do catálogo de relações, igual para todas as empresas. */
export interface TipoVinculo {
  relacao: RelacaoPessoa;
  nome: string;
  /** Como a outra pessoa vê o mesmo vínculo (`filho` → `pai_mae`). */
  inversa: RelacaoPessoa;
}
