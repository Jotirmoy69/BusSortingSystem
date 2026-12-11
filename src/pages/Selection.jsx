import { Link, useNavigate } from "react-router-dom";
import { FaArrowLeftLong } from "../components/MedusaIcons";
import React, { useEffect } from "react";
import { motion } from "framer-motion";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import "../styles/primer.css";

const Selection = () => {
  const navigate = useNavigate();

  useEffect(() => {
    const handleEsc = (event) => {
      if (event.key === "Escape") {
        navigate("/");
      }
    };

    window.addEventListener("keydown", handleEsc);
    return () => window.removeEventListener("keydown", handleEsc);
  }, [navigate]);
  gsap.registerPlugin(useGSAP);

  useGSAP(() => {
    gsap.from(".selection-headers", {
      opacity: 0,
      duration: 1,
      stagger: 0.1,
      x: 100,
      ease: "power3.out",
    });
  }, []);

  return (
    <div className="pb pb-page min-h-screen flex px-20 py-0 flex-col overflow-hidden" data-color-mode="light">
      <h1 className="pb-title text-start fixed top-10">Select</h1>
      <p className="pb-subtitle text-start fixed top-20">
        The shift you want to assign
      </p>
      <div className="flex flex-row items-center">
        <div className="w-1/3 h-screen gap-3 flex flex-col justify-center items-center">
          <motion.div
            initial={{ opacity: 0, scale: 1 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.4, delay: 0.1 }}
          >
            <Link
              to="/morning"
              className="pb-btn !w-72 !min-h-14 !text-base"
            >
              Morning Shift
            </Link>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.4, delay: 0.2 }}
          >
            <Link
              to="/day"
              className="pb-btn !w-72 !min-h-14 !text-base"
            >
              Day Shift
            </Link>
          </motion.div>
          <motion.div
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.4, delay: 0.2 }}
          >
            <Link
              to="/college"
              className="pb-btn !w-72 !min-h-14 !text-base"
            >
              College Shift
            </Link>
          </motion.div>
        </div>
        <div className="w-2/3 h-[70vh] flex justify-center pl-20 border-l border-[var(--pb-border-muted)] flex-col">
          <h1 className="font-semibold text-6xl selection-headers text-start">
            Innovation on
          </h1>
          <h1 className="font-semibold text-6xl selection-headers text-start">
            wheels for every
          </h1>
          <h1 className="font-semibold text-6xl selection-headers text-start">
            student’s journey.
          </h1>
        </div>
      </div>

      <Link to="/" className="fixed top-6 right-6 z-50">
        <motion.div
          className="pb-btn pb-btn-icon !w-9 !min-h-9 !border-[var(--pb-border)]"
        >
          <FaArrowLeftLong className="text-xl" />
        </motion.div>
      </Link>
    </div>
  );
};

export default Selection;
