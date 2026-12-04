// Apple-style panel motion: panels travel in the direction of the tab change,
// enter on a critically damped spring (no bounce), and leave fast so input never feels blocked.
export const panelVariants = {
  enter: (dir) => ({ opacity: 0, x: dir * 28, scale: 0.99 }),
  center: {
    opacity: 1,
    x: 0,
    scale: 1,
    transition: {
      x: { type: "spring", stiffness: 420, damping: 40, mass: 0.9 },
      scale: { type: "spring", stiffness: 420, damping: 40, mass: 0.9 },
      opacity: { duration: 0.18, ease: "easeOut" },
    },
  },
  exit: (dir) => ({
    opacity: 0,
    x: dir * -14,
    scale: 0.995,
    transition: { duration: 0.11, ease: [0.4, 0, 1, 1] },
  }),
};
export const pressSpring = { type: "spring", stiffness: 600, damping: 38 };
