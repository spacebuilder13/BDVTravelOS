import React from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { X } from 'lucide-react';

export default function Modal({ title, onClose, children, ...rest }) {
  return (
    <Dialog.Root open onOpenChange={open => !open && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className="v16-shade">
          <Dialog.Content className="v16-panel v16-modal" aria-describedby={undefined} {...rest}>
            <div className="v16-between">
              <Dialog.Title asChild><h2>{title}</h2></Dialog.Title>
              <Dialog.Close className="v16-btn plain" aria-label="Close"><X size={18} /></Dialog.Close>
            </div>
            {children}
          </Dialog.Content>
        </Dialog.Overlay>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
