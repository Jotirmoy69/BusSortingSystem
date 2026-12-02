import { useEffect, useRef, useState } from "react";
import WaveSurfer from "wavesurfer.js";
import RegionsPlugin from "wavesurfer.js/dist/plugins/regions.esm.js";
import { Button } from "@astryxdesign/core/Button";
import { TextInput } from "@astryxdesign/core/TextInput";
import { ArrowUpTray, MediaPlay, MediaStopSolid, PauseSolid, PencilSquare, PlayMiniSolid, Trash } from "@medusajs/icons";
import DropdownMenuSelect from "./DropdownMenuSelect";
import { listAudioClips, saveAudioClip, deleteAudioClip } from "../utils/audioStore";

const AudioLibrary = ({ availableStands = [] }) => {
  const waveform = useRef(null);
  const wavesurfer = useRef(null);
  const regions = useRef(null);
  const recorder = useRef(null);
  const chunks = useRef([]);
  const [clips, setClips] = useState([]);
  const [searchQuery, setSearchQuery] = useState("");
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
  const savedPlayer = useRef(null);
  const editingId = useRef(null);
  const pendingTrim = useRef(null);

  const refresh = async () => setClips(await listAudioClips());
  useEffect(() => { refresh(); }, []);

  const normalizedSearch = searchQuery.trim().toLowerCase();
  const filteredClips = clips.filter((clip) =>
    `${clip.name} ${clip.assignmentType || ""}`.toLowerCase().includes(normalizedSearch)
  );

  useEffect(() => {
    if (!file || !waveform.current) return;
    const regionsPlugin = RegionsPlugin.create();
    regions.current = regionsPlugin;
    const ws = WaveSurfer.create({
      container: waveform.current,
      height: 100,
      waveColor: "#a5b4fc",
      progressColor: "#5969d9",
      cursorColor: "#3730a3",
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
      const selectedEnd = Math.min(selected.end, end);
      setTrim({ start, end: selectedEnd });
      regionsPlugin.addRegion({ start, end: selectedEnd, color: "rgba(89,105,217,.18)", drag: true, resize: true });
      pendingTrim.current = null;
    });
    regionsPlugin.on("region-updated", (region) => setTrim({ start: region.start, end: region.end }));
    return () => { ws.destroy(); wavesurfer.current = null; };
  }, [file]);

  const chooseFile = (next) => {
    if (!next) return;
    setError(""); setFile(next); setName((current) => current || next.name.replace(/\.[^.]+$/, ""));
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
    if (!file || !name.trim() || trim.end <= trim.start) {
      setError("Add audio, a word or phrase, and a valid trim range first."); return;
    }
    await saveAudioClip({ id: editingId.current || crypto.randomUUID(), name: name.trim(), assignmentType, blob: file, trimStart: trim.start, trimEnd: trim.end, volume: Number(volume), speed: Number(speed), pitch: Number(pitch), createdAt: Date.now() });
    editingId.current = null;
    setFile(null); setName(""); setError(""); await refresh();
  };

  const editClip = (clip) => {
    editingId.current = clip.id;
    pendingTrim.current = { start: clip.trimStart || 0, end: clip.trimEnd || 0 };
    setName(clip.name);
    setAssignmentType(clip.assignmentType || "word");
    setVolume(clip.volume ?? 1); setSpeed(clip.speed ?? 1); setPitch(clip.pitch ?? 0);
    setFile(new File([clip.blob], `${clip.name}.audio`, { type: clip.blob.type || "audio/webm" }));
    setError("");
  };

  return (
    <section className="premium-card space-y-6 p-6 sm:p-8">
      <header>
        <h1 className="text-2xl font-black text-slate-900">Audio library</h1>
        <p className="mt-1 text-sm text-slate-500">Record or upload a reusable word, stand name, number, or greeting. Clips stay on this device.</p>
      </header>
      <div className="flex flex-wrap gap-3">
        <Button label={recording ? "Stop recording" : "Record voice"} icon={recording ? <MediaStopSolid /> : <MediaPlay />} variant={recording ? "destructive" : "primary"} size="md" onClick={recording ? stopRecording : startRecording} />
        <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50">
          <ArrowUpTray className="h-5 w-5" /> Upload audio<input type="file" accept="audio/*" className="sr-only" onChange={(event) => chooseFile(event.target.files?.[0])} />
        </label>
      </div>
      {file && <div className="space-y-5 rounded-2xl border border-slate-200 p-4">
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="space-y-1 text-xs font-bold text-slate-600">Assign this recording to
            <DropdownMenuSelect label="Audio assignment type" value={assignmentType} onChange={(type) => { setAssignmentType(type); setName(type === "greeting" ? "Greeting" : type === "bus" ? "Bus" : type === "girls" ? "For girls" : type === "boys" ? "For boys" : type === "digit" ? "0" : ""); }} placeholder="Choose assignment type" buttonClassName="w-full justify-between" options={[
              { value: "greeting", label: "Greeting" }, { value: "stand", label: "A configured stand" }, { value: "digit", label: "A bus-number digit" }, { value: "bus", label: "The word ‘Bus’" }, { value: "girls", label: "The phrase ‘For girls’" }, { value: "boys", label: "The phrase ‘For boys’" }, { value: "word", label: "A custom word or phrase" },
            ]} />
          </label>
          {assignmentType === "stand" ? <label className="space-y-1 text-xs font-bold text-slate-600">Choose a stand
            <DropdownMenuSelect label="Stand" value={name} onChange={setName} placeholder="Select stand…" searchable searchPlaceholder="Search stands…" buttonClassName="w-full justify-between" options={availableStands.map((stand) => ({ value: stand, label: stand }))} />
          </label> : assignmentType === "digit" ? <label className="space-y-1 text-xs font-bold text-slate-600">Choose the digit
            <DropdownMenuSelect label="Bus number digit" value={name} onChange={setName} buttonClassName="w-full justify-between" options={Array.from({ length: 10 }, (_, digit) => ({ value: String(digit), label: String(digit) }))} />
          </label> : assignmentType === "word" ? <label className="space-y-1 text-xs font-bold text-slate-600">Enter the spoken word or phrase
            <input value={name} onChange={(event) => setName(event.target.value)} placeholder="e.g. Attention, please" className="premium-input w-full" />
          </label> : <p className="self-end pb-3 text-sm text-slate-500">This clip will be assigned to <strong>{name}</strong>.</p>}
        </div>
        <div ref={waveform} className="w-full overflow-hidden rounded-xl bg-slate-50" />
        <p className="text-xs text-slate-500">Drag the waveform selection edges to trim. {duration.toFixed(1)} seconds total · selected {trim.start.toFixed(1)}–{trim.end.toFixed(1)}s</p>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <label className="text-xs font-semibold text-slate-600">Volume {Math.round(volume * 100)}%<input className="mt-2 w-full" type="range" min="0" max="1" step="0.01" value={volume} onChange={(event) => setVolume(event.target.value)} /></label>
          <label className="text-xs font-semibold text-slate-600">Speed {Number(speed).toFixed(2)}×<input className="mt-2 w-full" type="range" min="0.5" max="2" step="0.05" value={speed} onChange={(event) => setSpeed(event.target.value)} /></label>
          <label className="text-xs font-semibold text-slate-600">Pitch {pitch} cents<input className="mt-2 w-full" type="range" min="-600" max="600" step="10" value={pitch} onChange={(event) => setPitch(event.target.value)} /></label>
          <label className="text-xs font-semibold text-slate-600">Trim start {trim.start.toFixed(1)}s<input className="mt-2 w-full" type="range" min="0" max={duration || 1} step="0.05" value={trim.start} onChange={(event) => { const start = Number(event.target.value); setTrim((old) => ({ start, end: Math.max(old.end, start + 0.05) })); }} /></label>
        </div>
        <div className="flex flex-wrap gap-3"><Button label="Preview selection" icon={<PlayMiniSolid />} variant="secondary" size="md" onClick={preview} /><Button label={editingId.current ? "Save audio edits" : "Save voice clip"} variant="primary" size="md" onClick={save} /></div>
      </div>}
      {error && <p role="alert" className="text-sm font-semibold text-rose-600">{error}</p>}
      <div className="space-y-3">
        <h2 className="font-bold text-slate-800">Saved clips</h2>
        {clips.length > 0 && <TextInput type="search" label="Search saved audio clips" isLabelHidden placeholder="Search by word or stand name (e.g. Aryabhat)" value={searchQuery} onChange={setSearchQuery} width="100%" />}
        {clips.length ? filteredClips.length ? filteredClips.map((clip) => <div key={clip.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-100 px-4 py-3">
          <div className="min-w-0"><p className="truncate font-semibold text-slate-800">{clip.name}</p><p className="text-xs text-slate-500">Assigned to {({ greeting: "greeting", stand: "configured stand", digit: "bus number digit", bus: "the word Bus", girls: "girls", boys: "boys", word: "custom phrase" })[clip.assignmentType] || "word"}</p></div>
          <div className="flex gap-2"><Button label={playingClip === clip.id ? `Stop ${clip.name} preview` : `Play ${clip.name} preview`} icon={playingClip === clip.id ? <PauseSolid /> : <PlayMiniSolid />} isIconOnly title={playingClip === clip.id ? "Stop preview" : "Play preview"} variant="secondary" size="sm" className="h-10 w-10 rounded-xl" onClick={() => toggleSavedPreview(clip)} />
            <Button label={`Edit ${clip.name}`} icon={<PencilSquare />} isIconOnly title="Edit audio clip" variant="secondary" size="sm" className="h-10 w-10 rounded-xl" onClick={() => editClip(clip)} />
            <Button label={`Delete ${clip.name}`} icon={<Trash />} isIconOnly title="Delete audio clip" variant="destructive" size="sm" className="h-10 w-10 rounded-xl text-white" onClick={async () => { if (playingClip === clip.id) toggleSavedPreview(clip); await deleteAudioClip(clip.id); refresh(); }} /></div>
        </div>) : <p className="text-sm text-slate-500">No clips match “{searchQuery.trim()}”.</p> : <p className="text-sm text-slate-500">No clips saved yet. Add Greeting, Bus, number, gender, and stand-name clips to build announcements.</p>}
      </div>
    </section>
  );
};

export default AudioLibrary;
