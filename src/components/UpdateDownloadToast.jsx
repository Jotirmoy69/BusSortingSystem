import { useEffect } from "react";
import { toast } from "sonner";

const UPDATE_TOAST_ID = "app-update-download";

const UpdateDownloadToast = () => {
  useEffect(() => {
    if (typeof window.require !== "function") return undefined;

    let ipcRenderer;
    try {
      ipcRenderer = window.require("electron").ipcRenderer;
    } catch {
      return undefined;
    }

    const showDownloadStarted = (_event, { version }) => {
      toast.loading(`Downloading update ${version}`, {
        id: UPDATE_TOAST_ID,
        position: "bottom-right",
        duration: Infinity,
        description: "The app will ask you to restart when the download is ready.",
      });
    };

    const showDownloadProgress = (_event, { percent }) => {
      toast.loading(`Downloading update · ${percent}%`, {
        id: UPDATE_TOAST_ID,
        position: "bottom-right",
        duration: Infinity,
        description: "The app will ask you to restart when the download is ready.",
      });
    };

    const clearDownloadToast = () => toast.dismiss(UPDATE_TOAST_ID);

    const showDownloadFailed = () => {
      toast.dismiss(UPDATE_TOAST_ID);
      toast.error("Update download failed", {
        position: "bottom-right",
        description: "The app will check for the update again later.",
      });
    };

    ipcRenderer.on("app-update-download-started", showDownloadStarted);
    ipcRenderer.on("app-update-download-progress", showDownloadProgress);
    ipcRenderer.on("app-update-download-complete", clearDownloadToast);
    ipcRenderer.on("app-update-download-failed", showDownloadFailed);

    return () => {
      ipcRenderer.removeListener("app-update-download-started", showDownloadStarted);
      ipcRenderer.removeListener("app-update-download-progress", showDownloadProgress);
      ipcRenderer.removeListener("app-update-download-complete", clearDownloadToast);
      ipcRenderer.removeListener("app-update-download-failed", showDownloadFailed);
      toast.dismiss(UPDATE_TOAST_ID);
    };
  }, []);

  return null;
};

export default UpdateDownloadToast;
