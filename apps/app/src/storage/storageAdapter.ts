export type StoredValues = Readonly<Record<string, unknown>>;

/** Único acesso ao que fica guardado no dispositivo. Quem lê valida: pode vir qualquer coisa. */
export interface StorageAdapter {
  read(key: string): Promise<unknown>;
  write(key: string, value: unknown): Promise<void>;
  remove(key: string): Promise<void>;
  /**
   * Lê as chaves, chama `change` e grava o que devolver, pela ordem, sem que outro separador possa
   * escrever a meio. Grava tudo ou nada. `change` não pode esperar por nada.
   */
  update(keys: readonly string[], change: (values: StoredValues) => StoredValues): Promise<void>;
  /** Avisa quando outro separador grava esta chave. Devolve a função que deixa de avisar. */
  watch(key: string, listener: () => void): () => void;
}
