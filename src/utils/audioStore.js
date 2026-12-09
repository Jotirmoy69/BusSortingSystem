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

const normalize = (value) => String(value || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim().toLowerCase();

export async function playAnnouncement(buses) {
  const clips = await listAudioClips();
  const byName = new Map(clips.map((clip) => [normalize(clip.name), clip]));
  const queue = [];
  const greeting = byName.get("greeting");
  if (!greeting) throw new Error('Assign a recording to “Greeting” in Settings → Audio first.');
  queue.push(greeting);
  queue.push(...clips.filter((clip) => clip.assignmentType === "word"));
  const missingStands = new Set();
  const missingGender = new Set();
  let hasMixedGender = false;

  for (const bus of buses || []) {
    for (const stand of bus.stands || bus.assignedStands || []) {
      const standName = typeof stand === "string" ? stand : stand.originalName || stand.name || stand.standName || stand.label || "";
      const clip = byName.get(normalize(standName));
      if (clip) queue.push(clip);
      else if (standName) missingStands.add(standName);
    }
    if (byName.has("bus")) queue.push(byName.get("bus"));
    const busNumberValue = [bus.number, bus.busNumber, bus.id].find((value) => value != null && String(value).trim() !== "");
    const busNumber = String(busNumberValue ?? "").trim();
    const fullNumberClip = byName.get(normalize(busNumber));
    if (fullNumberClip) {
      queue.push(fullNumberClip);
    } else {
      for (const digit of busNumber) {
        if (byName.has(digit)) queue.push(byName.get(digit));
      }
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
  }

  const context = new AudioContext();
  try {
    if (context.state !== "running") await context.resume();
    const prepared = await Promise.all(queue.map(async (clip) => {
      const buffer = await context.decodeAudioData(await clip.blob.arrayBuffer());
      const start = Math.min(Number(clip.trimStart || 0), buffer.duration);
      const end = Math.min(Number(clip.trimEnd || buffer.duration), buffer.duration);
      const mediaDuration = Math.max(0.05, end - start);
      const playbackRate = Number(clip.speed || 1) * 2 ** (Number(clip.pitch || 0) / 1200);
      return {
        clip,
        buffer,
        start,
        mediaDuration,
        playbackRate,
        duration: mediaDuration / playbackRate,
      };
    }));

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
      source.playbackRate.value = Number(item.clip.speed || 1);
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

    await new Promise((resolve, reject) => {
      let remaining = scheduled.length;
      if (!remaining) return resolve();
      scheduled.forEach((source) => {
        source.onended = () => { if (--remaining === 0) resolve(); };
        source.onerror = reject;
      });
    });
  } finally {
    await context.close();
  }
  return { missingStands: [...missingStands], missingGender: [...missingGender], hasMixedGender };
}
