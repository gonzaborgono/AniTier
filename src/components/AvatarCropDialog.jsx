import { useEffect, useRef, useState } from 'react';
import DismissibleDialog from './DismissibleDialog';
import DialogCloseButton from './DialogCloseButton';

const outputSize = 256;
const clamp = (value) => Math.max(0, Math.min(1, value));

export default function AvatarCropDialog({ file, onSave, onClose }) {
  const dialogRef = useRef(null);
  const canvasRef = useRef(null);
  const dragRef = useRef(null);
  const [bitmap, setBitmap] = useState(null);
  const [zoom, setZoom] = useState(1);
  const [position, setPosition] = useState({ x: 0.5, y: 0.5 });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog.open) dialog.showModal();
    let active = true;
    let image;
    createImageBitmap(file).then((result) => {
      image = result;
      if (active) setBitmap(result);
      else result.close();
    }, () => {
      if (active) setError('Could not open this image.');
    });
    return () => {
      active = false;
      image?.close();
    };
  }, [file]);

  useEffect(() => {
    if (!bitmap) return;
    const context = canvasRef.current.getContext('2d');
    const size = Math.min(bitmap.width, bitmap.height) / zoom;
    const left = (bitmap.width - size) * position.x;
    const top = (bitmap.height - size) * position.y;
    context.fillStyle = '#232332';
    context.fillRect(0, 0, outputSize, outputSize);
    context.drawImage(bitmap, left, top, size, size, 0, 0, outputSize, outputSize);
  }, [bitmap, zoom, position]);

  function moveImage(event) {
    if (!dragRef.current || !bitmap || saving) return;
    const { x, y } = dragRef.current;
    const width = event.currentTarget.getBoundingClientRect().width;
    const size = Math.min(bitmap.width, bitmap.height) / zoom;
    const dx = (event.clientX - x) * size / width;
    const dy = (event.clientY - y) * size / width;
    dragRef.current = { x: event.clientX, y: event.clientY };
    setPosition((previous) => ({
      x: bitmap.width > size ? clamp(previous.x - dx / (bitmap.width - size)) : previous.x,
      y: bitmap.height > size ? clamp(previous.y - dy / (bitmap.height - size)) : previous.y,
    }));
  }

  async function save() {
    if (!bitmap || saving) return;
    setSaving(true);
    setError('');
    try {
      const blob = await new Promise((resolve) => canvasRef.current.toBlob(resolve, 'image/jpeg', 0.85));
      if (!blob) throw new Error('Could not prepare the image.');
      await onSave(blob);
      dialogRef.current?.close();
    } catch (error) {
      setError(error.message || 'Could not save your avatar.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <DismissibleDialog ref={dialogRef} className="details-dialog avatar-crop-dialog"
      dismissible={!saving} aria-labelledby="avatar-crop-title" onClose={onClose}>
      <DialogCloseButton disabled={saving} onClose={() => dialogRef.current?.close()} />
      <h2 id="avatar-crop-title">Adjust profile photo</h2>
      <p className="muted" id="avatar-crop-hint">Drag the image to reposition it or use the arrow keys. Zoom to adjust the crop.</p>
      <canvas ref={canvasRef} width={outputSize} height={outputSize}
        className="avatar-crop-preview" tabIndex={bitmap && !saving ? 0 : -1}
        aria-label="Avatar preview" aria-describedby="avatar-crop-hint"
        onPointerDown={(event) => {
          if (!bitmap || saving || event.button !== 0) return;
          event.currentTarget.setPointerCapture(event.pointerId);
          dragRef.current = { x: event.clientX, y: event.clientY };
        }}
        onPointerMove={moveImage}
        onPointerUp={() => { dragRef.current = null; }}
        onPointerCancel={() => { dragRef.current = null; }}
        onLostPointerCapture={() => { dragRef.current = null; }}
        onKeyDown={(event) => {
          if (!bitmap || saving) return;
          const offsets = { ArrowLeft: [0.04, 0], ArrowRight: [-0.04, 0], ArrowUp: [0, 0.04], ArrowDown: [0, -0.04] };
          const offset = offsets[event.key];
          if (!offset) return;
          event.preventDefault();
          setPosition((previous) => ({ x: clamp(previous.x + offset[0]), y: clamp(previous.y + offset[1]) }));
        }}
      />
      <label className="avatar-zoom">Zoom
        <input type="range" min={1} max={4} step={0.05} value={zoom} disabled={!bitmap || saving}
          onChange={(event) => setZoom(Number(event.target.value))} />
      </label>
      {error && <p className="form-error" role="alert">{error}</p>}
      <div className="dialog-actions">
        <button type="button" disabled={saving} onClick={() => dialogRef.current?.close()}>Cancel</button>
        <button type="button" className="primary-button" disabled={!bitmap || saving} onClick={save}>{saving ? 'Saving…' : 'Save avatar'}</button>
      </div>
    </DismissibleDialog>
  );
}
