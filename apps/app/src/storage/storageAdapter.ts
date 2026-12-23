/** Único acesso ao que fica guardado no dispositivo. Quem lê valida: pode vir qualquer coisa. */
export interface StorageAdapter {
  read(key: string): Promise<unknown>;
  write(key: string, value: unknown): Promise<void>;
  remove(key: string): Promise<void>;
}
