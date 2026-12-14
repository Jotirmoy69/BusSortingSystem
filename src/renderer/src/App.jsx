import { HashRouter, Routes, Route, Link, Navigate, useLocation } from "react-router-dom";
import { Toaster } from "sonner";
import { AnimatePresence } from "framer-motion";
import Home from "./pages/Home.jsx";
import Settings from "./pages/Settings.jsx";
import Automation from "./pages/Automation.jsx";
import Print from "./pages/Print.jsx";
import Manual from "./pages/Manual.jsx";
import Timetable from "./pages/Timetable.jsx";
import useAppMode from "./hooks/useAppMode";
import PageTransition from "./components/PageTransition";
import UpdateDownloadToast from "./components/UpdateDownloadToast.jsx";

function AppRoutes() {
  const location = useLocation();
  const [mode, setMode] = useAppMode();
  const timetable = mode === "timetable";
  // Planning by hand or shift by shift belongs to Classic mode only.
  const classicOnly = (page) => (timetable ? <Navigate to="/" replace /> : page);

  return (
    <AnimatePresence mode="wait">
      <Routes location={location} key={location.pathname}>
        <Route path="/" element={<PageTransition routePath="/">{timetable
          ? <Timetable onClassic={() => setMode("classic")} />
          : <Home onTimetable={() => setMode("timetable")} />}</PageTransition>} />
        <Route path="/settings" element={<PageTransition routePath="/settings"><Settings /></PageTransition>} />
        <Route path="/automation" element={classicOnly(<PageTransition routePath="/automation"><Automation /></PageTransition>)} />
        <Route path="/manual" element={classicOnly(<PageTransition routePath="/manual"><Manual /></PageTransition>)} />
        <Route path="/new" element={<PageTransition><Print /></PageTransition>} />
        <Route path="*" element={<PageTransition><h1>404 Not Found</h1></PageTransition>} />
      </Routes>
    </AnimatePresence>
  );
}

function App() {
  return (
    <HashRouter>
      <Toaster position="top-center" />
      <UpdateDownloadToast />
      <AppRoutes />
    </HashRouter>
  );
}

export default App;
