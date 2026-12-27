"""Small helper for the Gemini API (Google AI Studio key in the GEMINI_API_KEY secret).

Plain HTTPS calls, no extra packages. Models can be changed without editing code by
setting the GEMINI_TEXT_MODEL / GEMINI_TTS_MODEL environment variables in the workflow.
"""

import atexit
import base64
import json
import os
import re
import sys
import time
from datetime import datetime, timezone
from pathlib import Path
import urllib.error
import urllib.request

API = "https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent"
TEXT_MODEL = os.environ.get("GEMINI_TEXT_MODEL") or "gemini-3.5-flash-lite"
# used when the main model stays busy (503) or out of quota (429) after its retries
TEXT_FALLBACK = os.environ.get("GEMINI_TEXT_FALLBACK") or "gemini-2.5-flash"
TTS_MODEL = os.environ.get("GEMINI_TTS_MODEL") or "gemini-3.8-flash-tts"
VOICES = {"Meera": "Kore", "Arjun": "Puck"}   # host name -> prebuilt Gemini voice


def key():
    k = os.environ.get("GEMINI_API_KEY", "").strip()
    if not k:
        note(False, "no Gemini key")
    return k


# ---- did Gemini work in this run? Saved in data/ai_status.json, read by the admin page, which then asks
# for the laptop's AI. One entry per robot script (its file name), written when the script ends.
STATUS = [Path(__file__).resolve().parent.parent / d / "ai_status.json" for d in ("data", "docs/data")]
_run = {}


def note(ok, reason=""):
    if ok:
        _run["answered"] = _run.get("answered", 0) + 1
    else:
        _run.setdefault("problem", reason)


def _why(code):
    return {429: "Gemini's free quota is used up", 400: "Gemini did not accept the request", 401: "the Gemini key was not accepted",
            403: "the Gemini key was not accepted", 404: "the Gemini model was not found"}.get(code, f"Gemini did not answer ({code})")


@atexit.register
def _save():
    if not _run or not os.environ.get("GITHUB_ACTIONS"):         # only the robot's runs count, not tests on a laptop
        return
    try:
        old = json.loads(STATUS[0].read_text(encoding="utf-8")) if STATUS[0].exists() else {}
        old[Path(sys.argv[0]).stem] = {"at": datetime.now(timezone.utc).isoformat(timespec="minutes"),
                                       "ok": "problem" not in _run, "why": _run.get("problem", ""), "answered": _run.get("answered", 0)}
        for f in STATUS:
            f.write_text(json.dumps(old, ensure_ascii=False, indent=1), encoding="utf-8")
    except Exception as e:  # the status must never stop a robot
        print("ai_status not saved:", e)


def _post(model, body, timeout=300, tries=3, last=True):
    req = urllib.request.Request(API.format(model=model), data=json.dumps(body).encode(),
                                 headers={"x-goog-api-key": key(), "Content-Type": "application/json"})
    for n in range(tries):
        try:
            with urllib.request.urlopen(req, timeout=timeout) as r:
                out = json.loads(r.read())
            note(True)
            return out
        except urllib.error.HTTPError as e:
            msg = e.read().decode("utf-8", "ignore")[:300]
            if e.code in (429, 500, 502, 503) and n < tries - 1:
                time.sleep(30 * (n + 1))      # free-tier rate limit or a busy server: wait and retry
                continue
            if last or e.code not in (429, 500, 502, 503):
                note(False, _why(e.code))
            raise RuntimeError(f"Gemini {e.code}: {msg}") from None


def text(prompt, as_json=False, temperature=0.4):
    """Return the model's reply (parsed JSON when as_json)."""
    cfg = {"temperature": temperature}
    if as_json:
        cfg["responseMimeType"] = "application/json"
    body = {"contents": [{"role": "user", "parts": [{"text": prompt}]}], "generationConfig": cfg}
    try:
        out = _post(TEXT_MODEL, body, last=TEXT_FALLBACK == TEXT_MODEL)
    except RuntimeError as e:
        if TEXT_FALLBACK == TEXT_MODEL or not re.match(r"Gemini (429|50[023])", str(e)):
            raise
        print(f"{TEXT_MODEL} busy, trying {TEXT_FALLBACK}")
        out = _post(TEXT_FALLBACK, body)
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
