// Fade each Settings panel in while keeping the outgoing panel visible.
export const panelVariants = {
  enter: { opacity: 0.9 },
  center: {
    opacity: 1,
    transition: { duration: 0.15, ease: [0.22, 1, 0.36, 1] },
  },
  exit: { opacity: 1, transition: { duration: 0 } },
};
export const pressSpring = { type: "spring", stiffness: 600, damping: 50 };
