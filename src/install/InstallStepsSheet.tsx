import { useEffect, useRef } from "react";
import IosInstallHint from "./IosInstallHint";
import { currentLanguages } from "./iosBrowser";
import { installCopy } from "./i18n";

/**
 * Native <dialog> modal sheet with the full per-browser install steps — the same
 * locked copy Settings shows through IosInstallHint — opened by tapping the TODAY
 * nudge banner text, so iOS visitors get the complete steps without hunting through
 * Settings. Closes on the button, Escape, or a backdrop tap (the nudge itself
 * is NOT dismissed).
 */
export default function InstallStepsSheet({ onClose }: { onClose: () => void }) {
  const copy = installCopy(currentLanguages());
  const dialogRef = useRef<HTMLDialogElement | null>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    const supportsShowModal = typeof dialog.showModal === "function";
    if (supportsShowModal) {
      if (!dialog.open) dialog.showModal();
    } else {
      dialog.setAttribute("open", "");
    }

    const handleClose = () => {
      dialog.returnValue = "";
      onClose();
    };
    dialog.addEventListener("close", handleClose);

    // Fallback light-dismiss for browsers without native <dialog closedby="any">
    // (e.g. Safari): test pointer position against bounding rect on both press
    // and release so drags ending on the backdrop do not dismiss.
    const needsClosedByFallback =
      typeof HTMLDialogElement !== "undefined" &&
      !("closedBy" in HTMLDialogElement.prototype);
    let pressedOutside = false;
    const isOutside = (e: PointerEvent) => {
      const r = dialog.getBoundingClientRect();
      return (
        e.clientX < r.left ||
        e.clientX > r.right ||
        e.clientY < r.top ||
        e.clientY > r.bottom
      );
    };
    const onPointerDown = (e: PointerEvent) => {
      pressedOutside = isOutside(e);
    };
    const onPointerUp = (e: PointerEvent) => {
      if (pressedOutside && isOutside(e)) {
        if (typeof dialog.close === "function") dialog.close();
        else onClose();
      }
      pressedOutside = false;
    };
    if (needsClosedByFallback) {
      dialog.addEventListener("pointerdown", onPointerDown);
      dialog.addEventListener("pointerup", onPointerUp);
    }

    // jsdom fallback where HTMLDialogElement.showModal / native Esc is absent.
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    if (!supportsShowModal) {
      window.addEventListener("keydown", onKey);
    }

    return () => {
      dialog.removeEventListener("close", handleClose);
      if (needsClosedByFallback) {
        dialog.removeEventListener("pointerdown", onPointerDown);
        dialog.removeEventListener("pointerup", onPointerUp);
      }
      if (!supportsShowModal) {
        window.removeEventListener("keydown", onKey);
      }
      if (dialog.open && typeof dialog.close === "function") {
        dialog.close();
      }
    };
  }, [onClose]);

  const dismiss = () => {
    const dialog = dialogRef.current;
    if (dialog && typeof dialog.close === "function" && dialog.open) {
      dialog.close();
    } else {
      onClose();
    }
  };

  return (
    <dialog
      ref={dialogRef}
      className="installDialog"
      aria-label="Install app"
      {...({ closedby: "any" } as Record<string, string>)}
    >
      <div className="installSheetPanel">
        <IosInstallHint />
        <form method="dialog" onSubmit={(e) => { e.preventDefault(); dismiss(); }}>
          <button type="submit" className="secondaryButton" autoFocus>
            {copy.close}
          </button>
        </form>
      </div>
    </dialog>
  );
}
