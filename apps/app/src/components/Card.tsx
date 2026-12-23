import type { ReactNode } from 'react';

interface CardProps {
  children: ReactNode;
  as?: 'div' | 'section' | 'article' | 'li';
}

/** Bloco de conteúdo entre dois fios, como uma entrada de livro. Sem caixa nem sombra. */
export function Card({ children, as: Tag = 'div' }: CardProps) {
  return <Tag className="border-t-ink border-b-rule border-t-2 border-b py-3">{children}</Tag>;
}
