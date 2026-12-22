"""Small helper for the Gemini API (Google AI Studio key in the GEMINI_API_KEY secret).

Plain HTTPS calls, no extra packages. Models can be changed without editing code by
setting the GEMINI_TEXT_MODEL / GEMINI_TTS_MODEL environment variables in the workflow.
"""

import base64
import json
import os
import time
import urllib.error
import urllib.request

API = "https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent"
TEXT_MODEL = os.environ.get("GEMINI_TEXT_MODEL") or "gemini-3.5-flash-lite"
TTS_MODEL = os.environ.get("GEMINI_TTS_MODEL") or "gemini-3.8-flash-tts"
VOICES = {"Meera": "Kore", "Arjun": "Puck"}   # host name -> prebuilt Gemini voice


def key():
    return os.environ.get("GEMINI_API_KEY", "").strip()


def _post(model, body, timeout=300, tries=3):
    req = urllib.request.Request(API.format(model=model), data=json.dumps(body).encode(),
                                 headers={"x-goog-api-key": key(), "Content-Type": "application/json"})
    for n in range(tries):
        try:
            with urllib.request.urlopen(req, timeout=timeout) as r:
                return json.loads(r.read())
        except urllib.error.HTTPError as e:
            msg = e.read().decode("utf-8", "ignore")[:300]
            if e.code in (429, 500, 502, 503) and n < tries - 1:
                time.sleep(30 * (n + 1))      # free-tier rate limit or a busy server: wait and retry
                continue
            raise RuntimeError(f"Gemini {e.code}: {msg}") from None


def text(prompt, as_json=False, temperature=0.4):
    """Return the model's reply (parsed JSON when as_json)."""
    cfg = {"temperature": temperature}
    if as_json:
        cfg["responseMimeType"] = "application/json"
    out = _post(TEXT_MODEL, {"contents": [{"role": "user", "parts": [{"text": prompt}]}], "generationConfig": cfg})
    reply = "".join(p.get("text", "") for p in out["candidates"][0]["content"]["parts"])
    return json.loads(reply) if as_json else reply


def speech(turns):
    """Two-voice audio for [{"speaker": "Meera"|"Arjun", "text": ...}]. Returns WAV bytes (24 kHz mono 16-bit)."""
    parts = [{"text": t["text"], "speech_metadata": {"speaker": t["speaker"], "style": "warm, clear and conversational"}}
             for t in turns]
    body = {"contents": [{"role": "user", "parts": parts}],
            "generationConfig": {"responseModalities": ["AUDIO"], "speechConfig": {"multiSpeakerVoiceConfig": {
                "speakerVoiceConfigs": [{"speaker": s, "voiceConfig": {"prebuiltVoiceConfig": {"voiceName": v}}}
                                        for s, v in VOICES.items()]}}}}
    out = _post(TTS_MODEL, body, timeout=600)
    data = out["candidates"][0]["content"]["parts"][0]["inlineData"]
    return base64.b64decode(data["data"]), data.get("mimeType", "")
