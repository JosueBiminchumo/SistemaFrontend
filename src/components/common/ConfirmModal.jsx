import { useEffect, useRef } from 'react';
import { AlertTriangle, Check, LoaderCircle, Plus, Save, X } from 'lucide-react';
import './ConfirmModal.css';

const actionPresentation = {
  create: { Icon: Plus, label: 'Crear' },
  save: { Icon: Save, label: 'Guardar' },
  danger: { Icon: AlertTriangle, label: 'Confirmar' },
  enable: { Icon: Check, label: 'Habilitar' },
};

export default function ConfirmModal({
  open,
  title,
  message,
  variant = 'save',
  confirmLabel,
  cancelLabel = 'Volver',
  loading = false,
  onConfirm,
  onCancel,
}) {
  const dialogRef = useRef(null);
  const cancelRef = useRef(null);
  const { Icon, label } = actionPresentation[variant] ?? actionPresentation.save;

  useEffect(() => {
    const dialog = dialogRef.current;
    if (open && dialog && !dialog.open) {
      dialog.showModal();
      cancelRef.current?.focus();
    } else if (!open && dialog?.open) {
      dialog.close();
    }
  }, [open]);

  if (!open) return null;

  return (
    <dialog
      aria-describedby="confirm-modal-message"
      aria-labelledby="confirm-modal-title"
      className={`confirm-modal confirm-modal--${variant}`}
      onCancel={(event) => {
        event.preventDefault();
        if (!loading) onCancel();
      }}
      ref={dialogRef}
    >
      <div className="confirm-modal__heading">
        <span className="confirm-modal__icon"><Icon size={23} aria-hidden="true" /></span>
        <button aria-label="Cerrar confirmación" disabled={loading} onClick={onCancel} type="button">
          <X size={19} aria-hidden="true" />
        </button>
      </div>
      <h2 id="confirm-modal-title">{title}</h2>
      <div className="confirm-modal__message" id="confirm-modal-message">{message}</div>
      <div className="confirm-modal__actions">
        <button className="confirm-modal__cancel" disabled={loading} onClick={onCancel} ref={cancelRef} type="button">
          {cancelLabel}
        </button>
        <button className="confirm-modal__confirm" disabled={loading} onClick={onConfirm} type="button">
          {loading
            ? <><LoaderCircle className="confirm-modal__spinner" size={16} aria-hidden="true" /> Procesando...</>
            : confirmLabel || label}
        </button>
      </div>
    </dialog>
  );
}
