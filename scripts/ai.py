"""One door to the AI that reads funders' pages.

Gemini is asked first (GEMINI_API_KEY secret). If it is not set, fails, or its free quota is used up,
ask() raises Waiting: the page is then kept in the "waiting" list and nothing is lost. It is read the
next morning by Gemini, or earlier by Ollama on the admin's laptop when admin.html is open there
(see laptop-ai.js), whose answer is picked up from Firebase. Both answers pass the same checks
in fetch_sources.py, so neither is trusted.
Set the repository variable AI_GEMINI to "off" to leave all of this work to the laptop.
"""

import json
import os

import gemini


class Waiting(Exception):
    """No answer today; try again later."""


_down = ""       # after a quota or key error, do not ask again in this run
_laptop = None   # the owner's switch on the admin page (Set-up, Pages the robot reads): "laptop" = Gemini is not asked


def laptop_only():
    global _laptop
    if _laptop is None:
        try:
            import decisions
            _laptop = decisions.load_extra("aiMode") == "laptop"
        except Exception:  # Firebase not reachable: Gemini as usual
            _laptop = False
    return _laptop


def ask(prompt):
    """The model's reply as text (JSON was asked for, but is not checked here)."""
    global _down
    if os.environ.get("AI_GEMINI", "").lower() == "off":
        gemini.note(False, "Gemini is switched off (AI_GEMINI = off)")
        raise Waiting("Gemini is switched off")
    if laptop_only():
        gemini.note(False, "the admin page is set to the laptop's AI")
        raise Waiting("the admin page is set to the laptop's AI")
    if not gemini.key():
        raise Waiting("no Gemini key")
    if _down:
        raise Waiting(_down)
    try:
        return json.dumps(gemini.text(prompt, as_json=True, temperature=0.1))
    except Exception as e:
        reason = "Gemini's free quota is used up" if "429" in str(e)[:20] else f"Gemini did not answer ({type(e).__name__})"
        if str(e).startswith(("Gemini 400", "Gemini 401", "Gemini 403", "Gemini 404", "Gemini 429")):
            _down = reason
        raise Waiting(reason) from None
