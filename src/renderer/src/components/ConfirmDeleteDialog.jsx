import { useRef } from "react";
import { createPortal } from "react-dom";
import { Button } from "@astryxdesign/core/Button";
import { AnimatePresence, motion } from "framer-motion";
import { HiOutlineX } from "./MedusaIcons";

/**
 * Confirmation modal for destructive actions.
 * `request` is { title, name } while open and null while closed. For actions
 * other than deleting one item, pass { title, message, confirmLabel } instead.
 */
const ConfirmDeleteDialog = ({ request, onCancel, onConfirm }) => {
  // Keep the last text on screen while the exit animation plays.
  const lastRequest = useRef(request);
  if (request) lastRequest.current = request;
  const shown = lastRequest.current;

  if (typeof document === "undefined") return null;

  return createPortal((
    <AnimatePresence>
      {request && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.15, ease: "easeOut" }}
          // Without this the fade runs natively and flashes back for a frame on close.
          onUpdate={() => {}}
          data-color-mode="light"
          className="pb pb-backdrop fixed inset-0 z-[100] flex items-center justify-center p-6"
          onClick={onCancel}
        >
          {/* The backdrop fades this with it; a second fade here made the dialog blink on close. */}
          <div
            className="pb-dialog max-w-md w-full p-5 relative"
            onClick={(e) => e.stopPropagation()}
          >
            <Button
              label="Close"
              variant="ghost"
              size="md"
              icon={<HiOutlineX size={20} />}
              isIconOnly
              onClick={onCancel}
              className="pb-btn pb-btn-icon !absolute top-3 right-3"
            />

            <div className="mb-5">
              <h3 className="text-base font-semibold mb-2 pr-8">{shown?.title}</h3>
              <p className="pb-muted text-sm">
                {shown?.message ?? (
                  <>
                    Are you sure you want to delete{" "}
                    <span className="font-semibold text-[var(--pb-text)]">"{shown?.name}"</span>? This action
                    cannot be undone.
                  </>
                )}
              </p>
            </div>

            <div className="flex justify-end gap-2">
              <Button
                label="Cancel"
                variant="secondary"
                size="md"
                onClick={onCancel}
                className="pb-btn"
              >
                Cancel
              </Button>
              <Button
                label={shown?.confirmLabel ?? "Delete"}
                variant="destructive"
                size="md"
                onClick={onConfirm}
                className="pb-btn pb-btn-danger"
              >
                {shown?.confirmLabel ?? "Delete"}
              </Button>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  ), document.body);
};

export default ConfirmDeleteDialog;
