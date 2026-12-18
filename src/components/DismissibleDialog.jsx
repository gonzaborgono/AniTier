import { useRef } from 'react';

function clickedBackdrop(event) {
  const dialog = event.currentTarget;
  if (event.target !== dialog) return false;

  const { left, right, top, bottom } = dialog.getBoundingClientRect();
  return (
    event.clientX < left ||
    event.clientX > right ||
    event.clientY < top ||
    event.clientY > bottom
  );
}

export default function DismissibleDialog({ dismissible = true, ...props }) {
  const pressedBackdrop = useRef(false);

  return (
    <dialog
      {...props}
      closedby={dismissible ? 'any' : 'none'}
      onCancel={(event) => {
        if (!dismissible) event.preventDefault();
      }}
      onPointerDown={(event) => {
        pressedBackdrop.current = clickedBackdrop(event);
      }}
      onClick={(event) => {
        const dialog = event.currentTarget;
        if (
          dismissible &&
          !('closedBy' in dialog) &&
          pressedBackdrop.current &&
          clickedBackdrop(event)
        ) {
          dialog.close();
        }
        pressedBackdrop.current = false;
      }}
    />
  );
}
