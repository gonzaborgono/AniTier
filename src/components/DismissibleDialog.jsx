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

export default function DismissibleDialog(props) {
  const pressedBackdrop = useRef(false);

  return (
    <dialog
      {...props}
      closedby="any"
      onPointerDown={(event) => {
        pressedBackdrop.current = clickedBackdrop(event);
      }}
      onClick={(event) => {
        const dialog = event.currentTarget;
        if (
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
