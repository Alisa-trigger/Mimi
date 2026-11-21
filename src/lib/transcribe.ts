import "server-only";

export type Transcription = { text: string; ok: boolean };

/** Whisper on Groq (free tier). `ok=false` => ask the user to repeat. */
export async function transcribe(audio: Blob, filename = "voice.webm"): Promise<Transcription> {
  const key = process.env.GROQ_API_KEY;
  if (!key) throw new Error("GROQ_API_KEY missing");

  const form = new FormData();
  form.append("file", audio, filename);
  form.append("model", "whisper-large-v3-turbo");
  form.append("response_format", "verbose_json");
  form.append("temperature", "0");
  // Nudges Whisper to write Roman Urdu / English instead of Urdu script.
  form.append("prompt", "Roman Urdu and English mixed. Reminders, lists, kal, parso, baje, yaad dilana.");

  const res = await fetch("https://api.groq.com/openai/v1/audio/transcriptions", {
    method: "POST",
    headers: { Authorization: `Bearer ${key}` },
    body: form,
    signal: AbortSignal.timeout(20000),
  });
  if (!res.ok) throw new Error(`Whisper ${res.status}`);

  const data = (await res.json()) as {
    text?: string;
    segments?: { avg_logprob?: number; no_speech_prob?: number }[];
  };
  const text = (data.text ?? "").trim();
  const segs = data.segments ?? [];
  const avg = segs.length ? segs.reduce((s, x) => s + (x.avg_logprob ?? 0), 0) / segs.length : 0;
  const noSpeech = segs.length ? Math.max(...segs.map((x) => x.no_speech_prob ?? 0)) : 0;

  // Whisper's own rule: silence = high no_speech AND low logprob. Roman Urdu scores lower, so stay lenient.
  const lowConfidence = text.length < 2 || (noSpeech > 0.6 && avg < -1.0) || avg < -1.8;
  return { text, ok: !lowConfidence };
}
