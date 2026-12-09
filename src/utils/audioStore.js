import { openDB } from "idb";

const dbPromise = openDB("bus-sorting-audio", 1, {
  upgrade(db) {
    if (!db.objectStoreNames.contains("clips")) {
      db.createObjectStore("clips", { keyPath: "id" });
    }
  },
});

export async function listAudioClips() {
  return (await dbPromise).getAll("clips");
}

export async function saveAudioClip(clip) {
  return (await dbPromise).put("clips", clip);
}

export async function saveAudioClips(clips) {
  if (!clips.length) return;
  const db = await dbPromise;
  const transaction = db.transaction("clips", "readwrite");
  await Promise.all(clips.map((clip) => transaction.store.put(clip)));
  await transaction.done;
}

export async function deleteAudioClip(id) {
  return (await dbPromise).delete("clips", id);
}

export async function clearAudioClips() {
  const db = await dbPromise;
  const transaction = db.transaction("clips", "readwrite");
  await transaction.store.clear();
  await transaction.done;
}

export async function getAudioClip(id) {
  return (await dbPromise).get("clips", id);
}

const normalize = (value) => String(value || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim().replace(/\.(mp3|wav|ogg|m4a|aac|flac|webm|opus)$/i, "").toLowerCase();

export async function playAnnouncement(buses, { signal, rateMultiplier = 1 } = {}) {
  const clips = await listAudioClips();
  const byName = new Map();
  for (const clip of clips) {
    const key = normalize(clip.name);
    const existing = byName.get(key);
    if (!existing || (clip.assignmentType === "digit" && existing.assignmentType !== "digit")) byName.set(key, clip);
  }
  const queue = [];
  const greeting = byName.get("greeting");
  if (!greeting) throw new Error('Assign a recording to “Greeting” in Settings → Audio first.');
  queue.push(greeting);
  queue.push(...clips.filter((clip) => clip.assignmentType === "word"));
  if (signal?.aborted) return { stopped: true, missingStands: [], missingGender: [], hasMixedGender: false };
  const missingStands = new Set();
  const missingGender = new Set();
  const missingBusNumbers = new Set();
  let missingNumber = false;
  let hasMixedGender = false;

  for (const bus of buses || []) {
    for (const stand of bus.stands || bus.assignedStands || []) {
      const standName = typeof stand === "string" ? stand : stand.originalName || stand.name || stand.standName || stand.label || "";
      const clip = byName.get(normalize(standName));
      if (clip) queue.push(clip);
      else if (standName) missingStands.add(standName);
    }
    const standGenders = [...new Set((bus.stands || bus.assignedStands || [])
      .map((stand) => normalize(typeof stand === "string" ? stand.gender : stand.gender))
      .filter((gender) => gender === "girls" || gender === "girl" || gender === "boys" || gender === "boy")
      .map((gender) => gender.startsWith("girl") ? "girls" : "boys"))];
    const busGender = normalize(bus.gender);
    const gender = busGender.startsWith("girl") ? "girls" : busGender.startsWith("boy") ? "boys" : standGenders.length === 1 ? standGenders[0] : null;
    if (!gender) {
      hasMixedGender = true;
    } else {
      const genderClip = byName.get(gender === "girls" ? "for girls" : "for boys");
      if (genderClip) queue.push(genderClip);
      else missingGender.add(gender === "girls" ? "For girls" : "For boys");
    }
    const busNumberValue = [bus.number, bus.busNumber, bus.busNo, bus.vehicleNumber, bus.no, bus.bus?.number, bus.id, bus._id]
      .find((value) => value != null && String(value).trim() !== "");
    const busNumber = String(busNumberValue ?? "").trim();
    if (!busNumber) missingBusNumbers.add("Unknown bus number");
    const numericBusNumber = (busNumber.match(/\d+/g) || []).join("");
    const fullNumberClip = byName.get(normalize(busNumber)) || (numericBusNumber ? byName.get(numericBusNumber) : null);
    if (fullNumberClip) {
      queue.push(fullNumberClip);
    } else {
      let missingDigit = false;
      for (const digit of numericBusNumber || busNumber) {
        if (byName.has(digit)) queue.push(byName.get(digit));
        else missingDigit = true;
      }
      if (busNumber && missingDigit) missingBusNumbers.add(busNumber);
    }
    const numberWordClip = byName.get("number") || clips.find((clip) => clip.assignmentType === "number");
    if (numberWordClip) queue.push(numberWordClip);
    else missingNumber = true;
    const busClip = byName.get("bus");
    if (busClip) queue.push(busClip);
  }

  const context = new AudioContext();
  try {
    if (context.state !== "running") await context.resume();
    const prepared = await Promise.all(queue.map(async (clip) => {
      const buffer = await context.decodeAudioData(await clip.blob.arrayBuffer());
      const start = Math.min(Number(clip.trimStart || 0), buffer.duration);
      const end = Math.min(Number(clip.trimEnd || buffer.duration), buffer.duration);
      const mediaDuration = Math.max(0.05, end - start);
      const playbackRate = Number(clip.speed || 1) * Number(rateMultiplier || 1) * 2 ** (Number(clip.pitch || 0) / 1200);
      return {
        clip,
        buffer,
        start,
        mediaDuration,
        playbackRate,
        duration: mediaDuration / playbackRate,
      };
    }));
    if (signal?.aborted) return { stopped: true, missingStands: [...missingStands], missingGender: [...missingGender], hasMixedGender };

    const scheduled = [];
    const overlap = 0.025;
    let nextStart = context.currentTime + 0.05;
    for (const item of prepared) {
      const source = context.createBufferSource();
      const gain = context.createGain();
      const clipVolume = Number(item.clip.volume ?? 1);
      const fade = Math.min(overlap, item.duration / 3);
      const end = nextStart + item.duration;

      source.buffer = item.buffer;
      source.playbackRate.value = Number(item.clip.speed || 1) * Number(rateMultiplier || 1);
      source.detune.value = Number(item.clip.pitch || 0);
      source.connect(gain).connect(context.destination);

      // Start every clip on the audio clock and overlap their fades slightly,
      // avoiding the small decode/onended pause between separately awaited clips.
      gain.gain.setValueAtTime(0, nextStart);
      gain.gain.linearRampToValueAtTime(clipVolume, nextStart + fade);
      gain.gain.setValueAtTime(clipVolume, Math.max(nextStart + fade, end - fade));
      gain.gain.linearRampToValueAtTime(0, end);

      source.start(nextStart, item.start, item.mediaDuration);
      scheduled.push(source);
      nextStart = end - Math.min(overlap, item.duration / 3);
    }

    let stopScheduled;
    await new Promise((resolve, reject) => {
      let remaining = scheduled.length;
    if (!remaining) return resolve();
      stopScheduled = () => {
        for (const source of scheduled) {
          try { source.stop(); } catch { /* The source may already have ended. */ }
        }
        resolve();
      };
      if (signal?.aborted) return stopScheduled();
      signal?.addEventListener("abort", stopScheduled, { once: true });
      scheduled.forEach((source) => {
        source.onended = () => { if (--remaining === 0) resolve(); };
        source.onerror = reject;
      });
    }).finally(() => {
      if (stopScheduled) signal?.removeEventListener("abort", stopScheduled);
    });
  } finally {
    await context.close();
  }
  return { stopped: Boolean(signal?.aborted), missingStands: [...missingStands], missingGender: [...missingGender], missingBusNumbers: [...missingBusNumbers], missingNumber, hasMixedGender };
}
