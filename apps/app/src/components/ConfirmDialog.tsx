import { useId, type ReactNode } from 'react';
import { Dialog, Heading, Modal, ModalOverlay } from 'react-aria-components';

interface ConfirmDialogProps {
  isOpen: boolean;
  /** Fechar com Escape ou tocando fora: o mesmo que desistir da ação. */
  onCancel: () => void;
  title: string;
  /** Texto e, se for preciso, o que a pessoa tem de ver ou escolher antes de decidir. */
  children: ReactNode;
  /** Botões, do mais seguro para o outro. */
  actions: ReactNode;
}

/** Pergunta antes de uma ação que faz perder alguma coisa. */
export function ConfirmDialog({ isOpen, onCancel, title, children, actions }: ConfirmDialogProps) {
  const id = useId();
  return (
    <ModalOverlay
      isOpen={isOpen}
      isDismissable
      onOpenChange={(open) => {
        if (!open) onCancel();
      }}
      className="bg-ink/50 dark:bg-paper/80 fixed inset-0 z-30 flex items-end justify-center sm:items-center"
    >
      <Modal className="bg-paper border-ink animate-rise max-h-dvh w-full max-w-md overflow-y-auto border-t-3 wrap-break-word">
        <Dialog
          role="alertdialog"
          aria-describedby={id}
          className="p-gutter flex flex-col gap-4 pb-[max(var(--spacing-gutter),env(safe-area-inset-bottom))] outline-none"
        >
          <Heading slot="title" className="text-title font-strong">
            {title}
          </Heading>
          <div id={id} className="flex flex-col gap-4">
            {children}
          </div>
          <div className="mt-2 flex flex-col gap-2">{actions}</div>
        </Dialog>
      </Modal>
    </ModalOverlay>
  );
}
