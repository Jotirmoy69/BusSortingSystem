import { useRef } from "react";
import { createPortal } from "react-dom";
import { Button } from "@astryxdesign/core/Button";
import { AnimatePresence, motion } from "framer-motion";
import { HiOutlineX } from "./MedusaIcons";

/**
 * Confirmation modal for destructive actions.
 * `request` is { title, name } while open and null while closed.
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
          className="fixed inset-0 z-[100] backdrop-blur-md bg-black/20 flex items-center justify-center p-6"
          onClick={onCancel}
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.15, ease: "easeOut" }}
            className="premium-card max-w-md w-full p-8 relative"
            onClick={(e) => e.stopPropagation()}
          >
            <Button
              label="Close"
              variant="ghost"
              size="md"
              icon={<HiOutlineX size={20} />}
              isIconOnly
              onClick={onCancel}
              className="absolute top-4 right-4 p-2 text-slate-400 hover:text-slate-900 hover:bg-slate-100 rounded-xl transition-all"
            />

            <div className="mb-6">
              <h3 className="text-2xl font-black text-slate-900 mb-2">{shown?.title}</h3>
              <p className="text-slate-500 font-medium">
                Are you sure you want to delete{" "}
                <span className="font-bold text-slate-900">"{shown?.name}"</span>? This action
                cannot be undone.
              </p>
            </div>

            <div className="flex gap-3">
              <Button
                label="Cancel"
                variant="secondary"
                size="md"
                onClick={onCancel}
                className="premium-button-secondary flex-1"
              >
                Cancel
              </Button>
              <Button
                label="Delete"
                variant="destructive"
                size="md"
                onClick={onConfirm}
                className="flex-1 py-3 bg-rose-600 text-white rounded-xl font-bold hover:bg-rose-700 transition-all shadow-lg shadow-rose-100"
              >
                Delete
              </Button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  ), document.body);
};

export default ConfirmDeleteDialog;
