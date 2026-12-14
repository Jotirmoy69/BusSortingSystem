import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import WaveSurfer from "wavesurfer.js";
import RegionsPlugin from "wavesurfer.js/dist/plugins/regions.esm.js";
import { Button } from "@astryxdesign/core/Button";
import { TextInput } from "@astryxdesign/core/TextInput";
import { CheckboxInput } from "@astryxdesign/core/CheckboxInput";
import { ArrowUpTray, MediaPlay, MediaStopSolid, PauseSolid, PencilSquare, PlayMiniSolid, Trash } from "@medusajs/icons";
import DropdownMenuSelect from "./DropdownMenuSelect";
import ConfirmDeleteDialog from "./ConfirmDeleteDialog";
import { listAudioClips, saveAudioClip, saveAudioClips, deleteAudioClip, clearAudioClips } from "../utils/audioStore";

const normalizeClipName = (value) => String(value || "").normalize("NFKC").trim().toLowerCase();
const audioBackupFormat = "bus-sorting-audio-backup";
const audioAssignmentTypes = new Set(["greeting", "stand", "digit", "bus", "number", "girls", "boys", "word"]);

const blobToBase64 = (blob) => new Promise((resolve, reject) => {
  const reader = new FileReader();
  reader.onload = () => resolve(String(reader.result).split(",")[1] || "");
  reader.onerror = () => reject(reader.error || new Error("Could not read an audio clip."));
  reader.readAsDataURL(blob);
});

const base64ToBlob = (value, type) => {
  const binary = atob(value);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index);
  return new Blob([bytes], { type: type || "audio/mpeg" });
};

const AudioLibrary = ({ availableStands = [], availableBusNumbers = [] }) => {
  const waveform = useRef(null);
  const editorPanel = useRef(null);
  const bulkInput = useRef(null);
  const wavesurfer = useRef(null);
  const regions = useRef(null);
  const recorder = useRef(null);
  const chunks = useRef([]);
  const [clips, setClips] = useState([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [sortMode, setSortMode] = useState("name");
  const [file, setFile] = useState(null);
  const [name, setName] = useState("");
  const [assignmentType, setAssignmentType] = useState("word");
  const [recording, setRecording] = useState(false);
  const [trim, setTrim] = useState({ start: 0, end: 0 });
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(1);
  const [speed, setSpeed] = useState(1);
  const [pitch, setPitch] = useState(0);
  const [error, setError] = useState("");
  const [playingClip, setPlayingClip] = useState(null);
  const [pendingDelete, setPendingDelete] = useState(null);
  const [pendingAudioNuke, setPendingAudioNuke] = useState(false);
  const [selectedIds, setSelectedIds] = useState(() => new Set());
  const [pendingBulkDelete, setPendingBulkDelete] = useState(false);
  const [backupDialogOpen, setBackupDialogOpen] = useState(false);
  const [backupText, setBackupText] = useState("");
  const [backupStatus, setBackupStatus] = useState("");
  const [backupError, setBackupError] = useState("");
  const [backupBusy, setBackupBusy] = useState(false);
  const [bulkFiles, setBulkFiles] = useState([]);
  const [bulkIndex, setBulkIndex] = useState(0);
  const [bulkSaved, setBulkSaved] = useState(0);
  const [bulkSkipped, setBulkSkipped] = useState(0);
  const [bulkDuplicates, setBulkDuplicates] = useState(0);
  const [bulkSummary, setBulkSummary] = useState(null);
  const [bulkSaveAllMode, setBulkSaveAllMode] = useState(false);
  const [bulkSaveAllRunning, setBulkSaveAllRunning] = useState(false);
  const savedPlayer = useRef(null);
  const editingId = useRef(null);
  const pendingTrim = useRef(null);

  const refresh = async () => setClips(await listAudioClips());
  useEffect(() => {
    refresh();
    navigator.storage?.persist?.().catch(() => {});
  }, []);

  const downloadAudioBackup = async () => {
    setBackupBusy(true);
    setBackupError("");
    setBackupStatus("");
    try {
      const currentClips = await listAudioClips();
      const backup = {
        format: audioBackupFormat,
        version: 1,
        exportedAt: new Date().toISOString(),
        clips: await Promise.all(currentClips.map(async (clip) => {
          const { blob, ...metadata } = clip;
          return { ...metadata, audioType: blob.type || "audio/mpeg", audioBase64: await blobToBase64(blob) };
        })),
      };
      const backupBlob = new Blob([JSON.stringify(backup)], { type: "application/json" });
      const url = URL.createObjectURL(backupBlob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `bus-sorting-audio-backup-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      setBackupStatus(`Downloaded a backup of ${currentClips.length} audio clip${currentClips.length === 1 ? "" : "s"}.`);
    } catch (cause) {
      setBackupError(cause.message || "Could not create the audio backup.");
    } finally {
      setBackupBusy(false);
    }
  };

  const restoreAudioBackup = async () => {
    setBackupBusy(true);
    setBackupError("");
    setBackupStatus("");
    try {
      const backup = JSON.parse(backupText);
      if (backup.format !== audioBackupFormat || backup.version !== 1 || !Array.isArray(backup.clips)) {
        throw new Error("This is not a supported Bus Sorting audio backup.");
      }

      const restored = await Promise.all(backup.clips.map(async (clip) => {
        if (!String(clip.name || "").trim() || typeof clip.audioBase64 !== "string") {
          throw new Error("The backup contains a clip without a name or audio data.");
        }
        return { ...clip, name: String(clip.name).trim(), blob: base64ToBlob(clip.audioBase64, clip.audioType) };
      }));
      const names = new Set();
      for (const clip of restored) {
        const key = normalizeClipName(clip.name);
        if (names.has(key)) throw new Error(`The backup has more than one clip named “${clip.name}”.`);
        names.add(key);
      }

      const currentClips = await listAudioClips();
      const currentByName = new Map(currentClips.map((clip) => [normalizeClipName(clip.name), clip]));
      const currentById = new Map(currentClips.map((clip) => [clip.id, clip]));
      let added = 0;
      let updated = 0;
      const clipsToSave = restored.map((clip) => {
        const { audioBase64, audioType, ...metadata } = clip;
        const existing = currentByName.get(normalizeClipName(clip.name)) || currentById.get(clip.id);
        if (existing) updated += 1;
        else added += 1;
        return {
          ...metadata,
          id: existing?.id || clip.id || crypto.randomUUID(),
          assignmentType: clip.assignmentType || "word",
          trimStart: Number(clip.trimStart || 0),
          trimEnd: Number(clip.trimEnd || 0),
          volume: Number(clip.volume ?? 1),
          speed: Number(clip.speed || 1),
          pitch: Number(clip.pitch || 0),
        };
      });
      await saveAudioClips(clipsToSave);
      await refresh();
      setBackupStatus(`Restored ${clipsToSave.length} clip${clipsToSave.length === 1 ? "" : "s"}: ${added} added, ${updated} updated.`);
    } catch (cause) {
      setBackupError(cause.message || "Could not restore the audio backup.");
    } finally {
      setBackupBusy(false);
    }
  };

  const normalizedSearch = searchQuery.trim().toLowerCase();
  const unassignedClipCount = clips.filter((clip) => !String(clip.name || "").trim() || !audioAssignmentTypes.has(clip.assignmentType)).length;
  const filteredClips = clips.filter((clip) =>
    `${clip.name} ${clip.assignmentType || ""}`.toLowerCase().includes(normalizedSearch)
  ).sort((first, second) => sortMode === "name"
    ? first.name.localeCompare(second.name, undefined, { numeric: true, sensitivity: "base" })
    : Number(second.createdAt || 0) - Number(first.createdAt || 0)
      || first.name.localeCompare(second.name, undefined, { numeric: true, sensitivity: "base" })
  );
  // Selection follows the library, so ids of clips that are gone never count.
  const selectedClips = clips.filter((clip) => selectedIds.has(clip.id));
  const shownSelected = filteredClips.filter((clip) => selectedIds.has(clip.id)).length;
  const toggleSelected = (ids, checked) => setSelectedIds((current) => {
    const next = new Set(current);
    for (const id of ids) {
      if (checked) next.add(id);
      else next.delete(id);
    }
    return next;
  });
  const matchingBusNumber = (clipName) => availableBusNumbers.find((busNumber) => normalizeClipName(busNumber) === normalizeClipName(clipName));

  useEffect(() => {
    if (!file || !waveform.current) return;
    const regionsPlugin = RegionsPlugin.create();
    regions.current = regionsPlugin;
    const ws = WaveSurfer.create({
      container: waveform.current,
      height: 100,
      waveColor: "#8dd6ff",
      progressColor: "#0055d5",
      cursorColor: "#002f7a",
      barWidth: 2,
      barGap: 2,
      plugins: [regionsPlugin],
    });
    wavesurfer.current = ws;
    ws.loadBlob(file);
    ws.on("ready", () => {
      const end = ws.getDuration();
      setDuration(end);
      const selected = pendingTrim.current || { start: 0, end };
      const start = Math.min(selected.start, end);
      const selectedEnd = Math.min(selected.end > start ? selected.end : end, end);
      setTrim({ start, end: selectedEnd });
      regionsPlugin.addRegion({ start, end: selectedEnd, color: "rgba(0,85,213,.15)", drag: true, resize: true });
      pendingTrim.current = null;
    });
    regionsPlugin.on("region-updated", (region) => setTrim({ start: region.start, end: region.end }));
    return () => { ws.destroy(); wavesurfer.current = null; };
  }, [file]);

  const chooseFile = (next) => {
    if (!next) return;
    const suggestedName = next.name.replace(/\.[^.]+$/, "").trim();
    const busNumber = matchingBusNumber(suggestedName);
    setError("");
    setFile(next);
    if (busNumber) {
      setName(busNumber);
      setAssignmentType("digit");
    } else {
      setName((current) => current || suggestedName);
    }
  };

  const prepareBulkFile = (next) => {
    const suggestedName = next.name.replace(/\.[^.]+$/, "").trim();
    const busNumber = matchingBusNumber(suggestedName);
    editingId.current = null;
    pendingTrim.current = null;
    setFile(next);
    setName(busNumber || suggestedName);
    setAssignmentType(busNumber ? "digit" : "word");
    setTrim({ start: 0, end: 0 });
    setDuration(0);
    setVolume(1);
    setSpeed(1);
    setPitch(0);
    setError("");
  };

  const startBulkImport = async (fileList) => {
    const audioFiles = Array.from(fileList || [])
      .filter((candidate) => candidate.type.startsWith("audio/") || /\.(mp3|wav|ogg|m4a|aac|flac|webm|opus)$/i.test(candidate.name))
      .sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: "base" }));
    if (!audioFiles.length) {
      setError("No supported audio files were found in that selection.");
      return;
    }

    let savedClips;
    try {
      savedClips = await listAudioClips();
    } catch (cause) {
      setError(cause.message || "Could not check for duplicate audio names.");
      return;
    }
    const knownNames = new Set(savedClips.map((clip) => normalizeClipName(clip.name)));
    const uniqueFiles = [];
    let duplicateCount = 0;
    for (const candidate of audioFiles) {
      const candidateName = candidate.name.replace(/\.[^.]+$/, "").trim();
      const normalizedName = normalizeClipName(candidateName);
      if (!normalizedName || knownNames.has(normalizedName)) {
        duplicateCount += 1;
        continue;
      }
      knownNames.add(normalizedName);
      uniqueFiles.push(candidate);
    }

    setBulkFiles(uniqueFiles);
    setBulkIndex(0);
    setBulkSaved(0);
    setBulkSkipped(duplicateCount);
    setBulkDuplicates(duplicateCount);
    setBulkSummary(null);
    if (!uniqueFiles.length) {
      setFile(null);
      setName("");
      setBulkSummary({ saved: 0, skipped: duplicateCount, duplicates: duplicateCount });
      setError("");
      return;
    }
    prepareBulkFile(uniqueFiles[0]);
  };

  const advanceBulkImport = ({ saved = false, skipped = false, duplicate = false } = {}) => {
    const savedCount = bulkSaved + (saved ? 1 : 0);
    const skippedCount = bulkSkipped + (skipped ? 1 : 0);
    const duplicateCount = bulkDuplicates + (duplicate ? 1 : 0);
    const nextIndex = bulkIndex + 1;
    setBulkSaved(savedCount);
    setBulkSkipped(skippedCount);
    setBulkDuplicates(duplicateCount);
    setError("");

    if (nextIndex >= bulkFiles.length) {
      setBulkFiles([]);
      setBulkIndex(0);
      setFile(null);
      setName("");
      setBulkSummary({ saved: savedCount, skipped: skippedCount, duplicates: duplicateCount });
      return;
    }

    setBulkIndex(nextIndex);
    prepareBulkFile(bulkFiles[nextIndex]);
  };

  const cancelBulkImport = () => {
    setBulkFiles([]);
    setBulkIndex(0);
    setBulkSaveAllMode(false);
    setBulkSaveAllRunning(false);
    setFile(null);
    setName("");
    setError("");
  };

  const saveAllWithoutTrimming = async (startIndex = bulkIndex, savedCount = bulkSaved, skippedCount = bulkSkipped, duplicateCount = bulkDuplicates) => {
    setBulkSaveAllMode(true);
    setBulkSaveAllRunning(true);
    setError("");
    let currentClips;
    try {
      currentClips = await listAudioClips();
    } catch (cause) {
      setBulkSaveAllRunning(false);
      setError(cause.message || "Could not read the saved audio library.");
      return;
    }

    for (let index = startIndex; index < bulkFiles.length; index += 1) {
      const candidate = bulkFiles[index];
      const candidateName = candidate.name.replace(/\.[^.]+$/, "").trim();
      const busNumber = matchingBusNumber(candidateName);
      const assignedName = busNumber || candidateName;
      const existing = currentClips.find((clip) => normalizeClipName(clip.name) === normalizeClipName(assignedName));
      setBulkIndex(index);

      if (existing) {
        skippedCount += 1;
        duplicateCount += 1;
        setBulkSkipped(skippedCount);
        setBulkDuplicates(duplicateCount);
        continue;
      }

      const savedClip = {
        id: crypto.randomUUID(),
        name: assignedName,
        assignmentType: busNumber ? "digit" : "word",
        blob: candidate,
        trimStart: 0,
        trimEnd: 0,
        volume: 1,
        speed: 1,
        pitch: 0,
        createdAt: Date.now(),
      };
      try {
        await saveAudioClip(savedClip);
      } catch (cause) {
        prepareBulkFile(candidate);
        setBulkSaveAllRunning(false);
        setError(cause.message || `Could not save ${candidate.name}.`);
        return;
      }
      currentClips = [...currentClips, savedClip];
      savedCount += 1;
      setBulkSaved(savedCount);
    }

    await refresh();
    setBulkFiles([]);
    setBulkIndex(0);
    setBulkSaveAllMode(false);
    setBulkSaveAllRunning(false);
    setFile(null);
    setName("");
    setBulkSummary({ saved: savedCount, skipped: skippedCount, duplicates: duplicateCount });
  };

  const startRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      chunks.current = [];
      recorder.current = new MediaRecorder(stream);
      recorder.current.ondataavailable = (event) => { if (event.data.size) chunks.current.push(event.data); };
      recorder.current.onstop = () => {
        chooseFile(new File(chunks.current, `${name || "voice-clip"}.webm`, { type: recorder.current.mimeType }));
        stream.getTracks().forEach((track) => track.stop());
      };
      recorder.current.start(); setRecording(true);
    } catch (cause) { setError(cause.message || "Microphone access is unavailable."); }
  };

  const stopRecording = () => { recorder.current?.stop(); setRecording(false); };
  const toggleSavedPreview = (clip) => {
    if (playingClip === clip.id) {
      savedPlayer.current?.pause();
      savedPlayer.current = null;
      setPlayingClip(null);
      return;
    }
    savedPlayer.current?.pause();
    const url = URL.createObjectURL(clip.blob);
    const player = new Audio(url);
    player.volume = Number(clip.volume ?? 1);
    player.playbackRate = Number(clip.speed || 1);
    player.currentTime = Number(clip.trimStart || 0);
    player.ontimeupdate = () => {
      if (player.currentTime >= Number(clip.trimEnd || player.duration)) player.pause();
    };
    player.onended = () => { URL.revokeObjectURL(url); setPlayingClip(null); savedPlayer.current = null; };
    player.onpause = () => {
      if (player.currentTime >= Number(clip.trimEnd || player.duration)) {
        URL.revokeObjectURL(url); setPlayingClip(null); savedPlayer.current = null;
      }
    };
    savedPlayer.current = player;
    setPlayingClip(clip.id);
    player.play().catch((cause) => { setError(cause.message); setPlayingClip(null); });
  };
  const preview = () => {
    const ws = wavesurfer.current;
    if (!ws) return;
    ws.setVolume(Number(volume)); ws.setPlaybackRate(Number(speed));
    ws.setPlaybackRate(Number(speed) * 2 ** (Number(pitch) / 1200));
    ws.play(trim.start, trim.end);
  };

  const save = async () => {
    if (!file || !name.trim() || (!bulkSaveAllMode && trim.end <= trim.start)) {
      setError("Add audio, a word or phrase, and a valid trim range first."); return;
    }
    const existing = (await listAudioClips()).find((clip) => normalizeClipName(clip.name) === normalizeClipName(name));
    if (existing && existing.id !== editingId.current) {
      if (bulkFiles.length > 0) {
        if (bulkSaveAllMode) {
          await saveAllWithoutTrimming(bulkIndex + 1, bulkSaved, bulkSkipped + 1, bulkDuplicates + 1);
        } else {
          advanceBulkImport({ skipped: true, duplicate: true });
        }
      } else {
        setError(`“${existing.name}” is already in your library. This duplicate was not saved.`);
      }
      return;
    }
    await saveAudioClip({ id: existing?.id || editingId.current || crypto.randomUUID(), name: name.trim(), assignmentType, blob: file, trimStart: bulkSaveAllMode ? 0 : trim.start, trimEnd: bulkSaveAllMode ? 0 : trim.end, volume: bulkSaveAllMode ? 1 : Number(volume), speed: bulkSaveAllMode ? 1 : Number(speed), pitch: bulkSaveAllMode ? 0 : Number(pitch), createdAt: Date.now() });
    editingId.current = null;
    setError("");
    await refresh();
    if (bulkFiles.length > 0) {
      if (bulkSaveAllMode) {
        await saveAllWithoutTrimming(bulkIndex + 1, bulkSaved + 1, bulkSkipped);
      } else {
        advanceBulkImport({ saved: true });
      }
    } else {
      setFile(null); setName("");
    }
  };

  const editClip = (clip) => {
    editingId.current = clip.id;
    pendingTrim.current = { start: clip.trimStart || 0, end: clip.trimEnd || 0 };
    setName(clip.name);
    setAssignmentType(clip.assignmentType || "word");
    setVolume(clip.volume ?? 1); setSpeed(clip.speed ?? 1); setPitch(clip.pitch ?? 0);
    setFile(new File([clip.blob], `${clip.name}.audio`, { type: clip.blob.type || "audio/webm" }));
    setError("");
    window.requestAnimationFrame(() => editorPanel.current?.scrollIntoView({ behavior: "smooth", block: "start" }));
  };

  const confirmClipDelete = async () => {
    if (!pendingDelete) return;
    try {
      if (playingClip === pendingDelete.id) toggleSavedPreview(pendingDelete);
      await deleteAudioClip(pendingDelete.id);
      await refresh();
      setPendingDelete(null);
    } catch (cause) {
      setError(cause.message || `Could not delete ${pendingDelete.name}.`);
    }
  };

  const confirmBulkDelete = async () => {
    setPendingBulkDelete(false);
    try {
      for (const clip of selectedClips) {
        if (playingClip === clip.id) toggleSavedPreview(clip);
        await deleteAudioClip(clip.id);
      }
      setSelectedIds(new Set());
    } catch (cause) {
      setError(cause.message || "Could not delete the selected clips.");
    }
    await refresh();
  };

  const confirmAudioNuke = async () => {
    try {
      wavesurfer.current?.stop();
      savedPlayer.current?.pause();
      savedPlayer.current = null;
      setPlayingClip(null);
      await clearAudioClips();
      await refresh();
      setFile(null);
      setName("");
      setAssignmentType("word");
      setBulkFiles([]);
      setBulkIndex(0);
      setBulkSaved(0);
      setBulkSkipped(0);
      setBulkDuplicates(0);
      setBulkSummary(null);
      setBulkSaveAllMode(false);
      setBulkSaveAllRunning(false);
      setPendingDelete(null);
      setPendingAudioNuke(false);
      editingId.current = null;
      pendingTrim.current = null;
      setError("");
    } catch (cause) {
      setError(cause.message || "Could not erase the audio library.");
      setPendingAudioNuke(false);
    }
  };

  return (
    <section className="space-y-5">
      <ConfirmDeleteDialog
        request={pendingAudioNuke
          ? { title: "Erase audio library", name: "all saved audio clips and assignments" }
          : pendingDelete && { title: "Delete audio clip", name: pendingDelete.name }}
        onCancel={() => { setPendingDelete(null); setPendingAudioNuke(false); }}
        onConfirm={pendingAudioNuke ? confirmAudioNuke : confirmClipDelete}
      />
      <ConfirmDeleteDialog
        request={pendingBulkDelete ? {
          title: `Delete ${selectedClips.length} audio clip${selectedClips.length === 1 ? "" : "s"}?`,
          message: "The selected recordings will be removed from your library. This cannot be undone.",
        } : null}
        onCancel={() => setPendingBulkDelete(false)}
        onConfirm={confirmBulkDelete}
      />
      <header className="pb-page-header">
        <h1 className="pb-title">Audio library</h1>
        <p className="pb-subtitle">Record or upload a reusable word, stand name, number, or greeting. Clips stay on this device.</p>
      </header>
      <div className="flex flex-wrap gap-2">
        <Button label={recording ? "Stop recording" : "Record voice"} icon={recording ? <MediaStopSolid /> : <MediaPlay />} variant={recording ? "destructive" : "primary"} size="md" className={`pb-btn ${recording ? "pb-btn-danger" : "pb-btn-primary"}`} isDisabled={bulkFiles.length > 0} onClick={recording ? stopRecording : startRecording} />
        <label className="pb-btn">
          <ArrowUpTray className="h-4 w-4" /> Upload audio<input type="file" accept="audio/*" className="sr-only" disabled={bulkFiles.length > 0} onChange={(event) => chooseFile(event.target.files?.[0])} />
        </label>
        <Button label="Bulk import folder" className="pb-btn" icon={<ArrowUpTray className="h-4 w-4" />} variant="secondary" size="md" isDisabled={bulkFiles.length > 0 || recording} onClick={() => bulkInput.current?.click()} />
        <input ref={bulkInput} type="file" accept="audio/*,.mp3,.wav,.ogg,.m4a,.aac,.flac,.webm,.opus" multiple webkitdirectory="" directory="" className="sr-only" onChange={(event) => { startBulkImport(event.target.files); event.target.value = ""; }} />
        <Button label="Paste to New All Data from Audio Tab" className="pb-btn" variant="secondary" size="md" isDisabled={bulkFiles.length > 0 || bulkSaveAllRunning} onClick={() => { setBackupText(""); setBackupError(""); setBackupStatus(""); setBackupDialogOpen(true); }} />
        <Button label="Nuke Audio" className="pb-btn pb-btn-danger" variant="destructive" size="md" isDisabled={bulkFiles.length > 0 || recording || backupBusy} onClick={() => setPendingAudioNuke(true)} />
      </div>
      {backupDialogOpen && typeof document !== "undefined" && createPortal(
        <section role="dialog" aria-modal="true" aria-labelledby="audio-backup-title" data-color-mode="light" className="pb pb-backdrop fixed inset-0 z-[110] flex items-center justify-center overflow-y-auto p-4 sm:p-8" onClick={() => { if (!backupBusy) setBackupDialogOpen(false); }}>
          <article className="pb-dialog max-h-[90vh] w-full max-w-2xl space-y-4 overflow-y-auto p-5" onClick={(event) => event.stopPropagation()}>
            <header>
              <h2 id="audio-backup-title" className="text-base font-semibold">Audio data backup</h2>
              <p className="pb-muted mt-2 text-sm">Backups include audio, clip names, assignments, annotations, and trim settings. The database reset leaves this audio store untouched. Restore adds missing clips and updates clips with matching names.</p>
            </header>
            <Button label={backupBusy ? "Preparing backup…" : "Download audio backup"} className="pb-btn" variant="secondary" size="md" isDisabled={backupBusy} onClick={downloadAudioBackup} />
            <label className="pb-label space-y-1.5">Paste backup JSON
              <textarea value={backupText} onChange={(event) => setBackupText(event.target.value)} placeholder="Paste a Bus Sorting audio backup here…" className="pb-input min-h-48 resize-y !font-mono !text-xs" />
            </label>
            <label className="pb-btn">
              Choose downloaded backup file<input type="file" accept="application/json,.json" className="sr-only" disabled={backupBusy} onChange={async (event) => { const selected = event.target.files?.[0]; if (selected) { try { setBackupText(await selected.text()); setBackupError(""); setBackupStatus("Backup file loaded. Select Restore audio data to continue."); } catch (cause) { setBackupError(cause.message || "Could not read that backup file."); } } event.target.value = ""; }} />
            </label>
            {backupError && <p role="alert" className="pb-text-danger text-sm font-semibold">{backupError}</p>}
            {backupStatus && <p role="status" className="pb-text-success text-sm font-semibold">{backupStatus}</p>}
            <footer className="flex flex-wrap justify-end gap-3">
              <Button label="Close" className="pb-btn" variant="ghost" size="md" isDisabled={backupBusy} onClick={() => setBackupDialogOpen(false)} />
              <Button label={backupBusy ? "Restoring…" : "Restore audio data"} className="pb-btn pb-btn-primary" variant="primary" size="md" isDisabled={backupBusy || !backupText.trim()} onClick={restoreAudioBackup} />
            </footer>
          </article>
        </section>,
        document.body
      )}
      {bulkFiles.length > 0 && <div className="pb-flash pb-flash-info flex flex-wrap items-center justify-between gap-3 p-4">
        <div><p className="text-sm font-semibold">Reviewing file {bulkIndex + 1} of {bulkFiles.length}</p><p className="mt-1 text-sm">{bulkFiles[bulkIndex]?.name}</p><p className="mt-1 text-xs">Choose the clip type and label, then save to continue. Numbered files matching a configured bus are assigned to that bus automatically. “Save all without trimming” keeps the full clip. Duplicate names are skipped automatically.</p>{bulkDuplicates > 0 && <p className="pb-text-danger mt-1 text-xs font-semibold">{bulkDuplicates} duplicate{bulkDuplicates === 1 ? "" : "s"} skipped by name so far.</p>}</div>
        <div className="flex flex-wrap gap-2"><Button label={bulkSaveAllRunning ? "Saving all…" : "Save all without trimming"} className="pb-btn pb-btn-primary" variant="primary" size="sm" isDisabled={bulkSaveAllRunning} onClick={() => saveAllWithoutTrimming()} /><Button label="Skip this file" className="pb-btn" variant="secondary" size="sm" isDisabled={bulkSaveAllRunning} onClick={() => bulkSaveAllMode ? saveAllWithoutTrimming(bulkIndex + 1, bulkSaved, bulkSkipped + 1) : advanceBulkImport({ skipped: true })} /><Button label="Cancel import" className="pb-btn" variant="ghost" size="sm" isDisabled={bulkSaveAllRunning} onClick={cancelBulkImport} /></div>
      </div>}
      {bulkSummary && <p className="pb-flash pb-flash-success px-4 py-3 text-sm font-semibold">Bulk import finished: {bulkSummary.saved} saved{bulkSummary.skipped ? `, ${bulkSummary.skipped} skipped` : ""}{bulkSummary.duplicates ? ` (${bulkSummary.duplicates} duplicate${bulkSummary.duplicates === 1 ? "" : "s"} by name)` : ""}.</p>}
      {file && <div ref={editorPanel} className="pb-box scroll-mt-20 space-y-4 p-4">
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="pb-label space-y-1.5">Assign this recording to
            <DropdownMenuSelect label="Audio assignment type" value={assignmentType} onChange={(type) => { setAssignmentType(type); setName(type === "greeting" ? "Greeting" : type === "bus" ? "Bus" : type === "number" ? "Number" : type === "girls" ? "For girls" : type === "boys" ? "For boys" : ""); }} placeholder="Choose assignment type" buttonClassName="pb-select w-full" options={[
              { value: "greeting", label: "Greeting" }, { value: "stand", label: "A configured stand" }, { value: "digit", label: "A bus number" }, { value: "bus", label: "The word ‘Bus’" }, { value: "number", label: "The word ‘Number’" }, { value: "girls", label: "The phrase ‘For girls’" }, { value: "boys", label: "The phrase ‘For boys’" }, { value: "word", label: "A custom word or phrase" },
            ]} />
          </label>
          {assignmentType === "stand" ? <label className="pb-label space-y-1.5">Choose a stand
            <DropdownMenuSelect label="Stand" value={name} onChange={setName} placeholder="Select stand…" searchable searchPlaceholder="Search stands…" buttonClassName="pb-select w-full" options={availableStands.map((stand) => ({ value: stand, label: stand }))} />
          </label> : assignmentType === "digit" ? <label className="pb-label space-y-1.5">Choose bus number
            <DropdownMenuSelect label="Bus number" value={name} onChange={setName} placeholder={availableBusNumbers.length ? "Select bus number…" : "No buses configured"} isDisabled={!availableBusNumbers.length} buttonClassName="pb-select w-full" options={availableBusNumbers.map((busNumber) => ({ value: busNumber, label: busNumber }))} />
          </label> : assignmentType === "word" ? <label className="pb-label space-y-1.5">Enter the spoken word or phrase
            <input value={name} onChange={(event) => setName(event.target.value)} placeholder="e.g. Attention, please" className="pb-input" />
          </label> : <p className="pb-muted self-end pb-1.5 text-sm">This clip will be assigned to <strong>{name}</strong>.</p>}
        </div>
        <div ref={waveform} className="pb-box-subtle w-full overflow-hidden" />
        <p className="pb-muted text-xs">Drag the waveform selection edges to trim. {duration.toFixed(1)} seconds total · selected {trim.start.toFixed(1)}–{trim.end.toFixed(1)}s</p>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <label className="text-xs font-semibold">Volume {Math.round(volume * 100)}%<input className="mt-2 w-full" type="range" min="0" max="1" step="0.01" value={volume} onChange={(event) => setVolume(event.target.value)} /></label>
          <label className="text-xs font-semibold">Speed {Number(speed).toFixed(2)}×<input className="mt-2 w-full" type="range" min="0.5" max="2" step="0.05" value={speed} onChange={(event) => setSpeed(event.target.value)} /></label>
          <label className="text-xs font-semibold">Pitch {pitch} cents<input className="mt-2 w-full" type="range" min="-600" max="600" step="10" value={pitch} onChange={(event) => setPitch(event.target.value)} /></label>
          <label className="text-xs font-semibold">Trim start {trim.start.toFixed(1)}s<input className="mt-2 w-full" type="range" min="0" max={duration || 1} step="0.05" value={trim.start} onChange={(event) => { const start = Number(event.target.value); setTrim((old) => ({ start, end: Math.max(old.end, start + 0.05) })); }} /></label>
        </div>
        <div className="flex flex-wrap gap-2"><Button label="Preview selection" className="pb-btn" icon={<PlayMiniSolid />} variant="secondary" size="md" onClick={preview} /><Button label={editingId.current ? "Save audio edits" : bulkFiles.length > 0 ? "Save and continue" : "Save voice clip"} variant="primary" size="md" className="pb-btn pb-btn-primary" onClick={save} /></div>
      </div>}
      {error && <p role="alert" className="pb-text-danger text-sm font-semibold">{error}</p>}
      <div className="space-y-2">
        <header className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2"><h2 className="text-base font-semibold">Saved clips</h2><p className="pb-counter pb-text-danger">need to assign: {unassignedClipCount}</p></div>
          {clips.length > 0 && <Button label={sortMode === "name" ? "Sort by time" : "Sort by name"} title={`Current order: ${sortMode === "name" ? "name, A to Z" : "time, newest first"}`} variant="secondary" size="sm" className="pb-btn" onClick={() => setSortMode((current) => current === "name" ? "time" : "name")} />}
        </header>
        {clips.length > 0 && <TextInput type="search" label="Search saved audio clips" isLabelHidden placeholder="Search by word or stand name (e.g. Aryabhat)" value={searchQuery} onChange={setSearchQuery} width="100%" />}
        {filteredClips.length > 0 && <div className="flex flex-wrap items-center justify-between gap-3 px-4">
          <CheckboxInput
            label={normalizedSearch ? `Select all ${filteredClips.length} shown` : "Select all"}
            value={shownSelected === 0 ? false : shownSelected === filteredClips.length ? true : "indeterminate"}
            onChange={(checked) => toggleSelected(filteredClips.map((clip) => clip.id), checked)}
          />
          {selectedClips.length > 0 && <div className="flex items-center gap-2">
            <p className="pb-muted text-sm">{selectedClips.length} selected</p>
            <Button label="Clear selection" variant="secondary" size="sm" className="pb-btn" onClick={() => setSelectedIds(new Set())} />
            <Button label="Delete selected" icon={<Trash />} variant="destructive" size="sm" className="pb-btn pb-btn-danger" isDisabled={bulkFiles.length > 0} onClick={() => setPendingBulkDelete(true)} />
          </div>}
        </div>}
        {clips.length ? filteredClips.length ? filteredClips.map((clip) => <div key={clip.id} className="pb-box flex flex-wrap items-center justify-between gap-3 px-4 py-2">
          <CheckboxInput label={`Select ${clip.name}`} isLabelHidden value={selectedIds.has(clip.id)} onChange={(checked) => toggleSelected([clip.id], checked)} />
          <div className="min-w-0 flex-1"><p className="truncate text-sm font-semibold">{clip.name}</p><p className="pb-muted text-xs">Assigned to {({ greeting: "greeting", stand: "configured stand", digit: "bus number", bus: "the word Bus", number: "the word Number", girls: "girls", boys: "boys", word: "custom phrase" })[clip.assignmentType] || "word"}</p></div>
          <div className="flex gap-2"><Button label={playingClip === clip.id ? `Stop ${clip.name} preview` : `Play ${clip.name} preview`} icon={playingClip === clip.id ? <PauseSolid /> : <PlayMiniSolid />} isIconOnly title={playingClip === clip.id ? "Stop preview" : "Play preview"} variant="secondary" size="sm" className="pb-btn pb-btn-icon" onClick={() => toggleSavedPreview(clip)} />
            <Button label={`Edit ${clip.name}`} icon={<PencilSquare />} isIconOnly isDisabled={bulkFiles.length > 0} title="Edit audio clip" variant="secondary" size="sm" className="pb-btn pb-btn-icon" onClick={() => editClip(clip)} />
            <Button label={`Delete ${clip.name}`} icon={<Trash />} isIconOnly isDisabled={bulkFiles.length > 0} title="Delete audio clip" variant="destructive" size="sm" className="pb-btn pb-btn-icon pb-btn-danger" onClick={() => setPendingDelete(clip)} /></div>
        </div>) : <p className="pb-muted text-sm">No clips match “{searchQuery.trim()}”.</p> : <p className="pb-muted text-sm">No clips saved yet. Add Greeting, Bus, number, gender, and stand-name clips to build announcements.</p>}
      </div>
    </section>
  );
};

export default AudioLibrary;
