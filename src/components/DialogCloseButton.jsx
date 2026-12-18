export default function DialogCloseButton({ onClose, disabled }) {
  return (
    <button
      type="button"
      className="dialog-close-button"
      aria-label="Close dialog"
      disabled={disabled}
      onClick={onClose}
    >
      ×
    </button>
  );
}
