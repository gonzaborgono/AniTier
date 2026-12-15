export default function DialogCloseButton({ onClose }) {
  return (
    <button
      type="button"
      className="dialog-close-button"
      aria-label="Close dialog"
      onClick={onClose}
    >
      x
    </button>
  );
}
