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
        className="p-4 fixed z-99 backdrop-blur-md top-0 right-0 flex justify-center items-center bottom-0 left-0"
      >
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.15, ease: "easeOut" }}
          className="h-64 rounded-2xl flex items-center relative justify-center w-1/3 bg-[#F5F5FF] shadow-2xl"
        >
          <IoClose
            className="absolute top-3 right-3 text-2xl cursor-pointer hover:text-slate-700 transition-colors duration-150"
            onClick={onClose}
          />
          <label className="cursor-pointer bg-purple-500 transition-all duration-200 text-white px-4 py-2 rounded hover:bg-purple-600">
            {label}
            <input type="file" accept=".xlsx" onChange={onFile} className="hidden" />
          </label>
        </motion.div>
      </motion.div>
    )}
  </AnimatePresence>
);

export default ImportDialog;
