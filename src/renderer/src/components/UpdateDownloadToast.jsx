import { useEffect } from "react";
import { toast } from "sonner";

const UPDATE_TOAST_ID = "app-update-download";

const UpdateDownloadToast = () => {
  useEffect(() => {
    const showDownloadStarted = ({ version }) => {
      toast.loading(`Downloading update ${version}`, {
        id: UPDATE_TOAST_ID,
        position: "bottom-right",
        duration: Infinity,
        description: "The app will ask you to restart when the download is ready.",
      });
    };

    const showDownloadProgress = ({ percent }) => {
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

    const handlers = {
      "download-started": showDownloadStarted,
      "download-progress": showDownloadProgress,
      "download-complete": clearDownloadToast,
      "download-failed": showDownloadFailed,
    };
    const unsubscribe = window.api.update.onEvent((event, data) => handlers[event]?.(data));

    return () => {
      unsubscribe();
      toast.dismiss(UPDATE_TOAST_ID);
    };
  }, []);

  return null;
};

export default UpdateDownloadToast;
