import { AnimatePresence, motion } from "framer-motion";
import { IoClose } from "./MedusaIcons";

/** Modal with a single "choose an .xlsx file" button. */
const ImportDialog = ({ isOpen, onClose, label, onFile }) => (
  <AnimatePresence>
    {isOpen && (
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.15, ease: "easeOut" }}
        // Without onUpdate the fade runs natively and flashes for a frame.
        onUpdate={() => {}}
        className="pb-backdrop p-4 fixed z-99 inset-0 flex justify-center items-center"
      >
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.15, ease: "easeOut" }}
          onUpdate={() => {}}
          className="pb-dialog h-52 flex items-center relative justify-center w-full max-w-md"
        >
          <IoClose
            className="pb-muted absolute top-3 right-3 text-xl cursor-pointer hover:text-[var(--pb-text)]"
            onClick={onClose}
          />
          <label className="pb-btn pb-btn-primary">
            {label}
            <input type="file" accept=".xlsx" onChange={onFile} className="hidden" />
          </label>
        </motion.div>
      </motion.div>
    )}
  </AnimatePresence>
);

export default ImportDialog;
