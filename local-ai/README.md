# Free AI on the admin's laptop

`check_cards.py` uses **Ollama** (a free AI that runs on the laptop, with no paid service and no API key). Each time you run it, it:

1. **Reads the pages that wait for an AI** (`data/ai_waiting.json`): funders' pages that Gemini couldn't read. The robot uses these answers in its next morning run.
2. **Opens the page of every card on the website**, including PDF calls (and, with the hidden browser, pages built by scripts). It notes for the reviewer:
   - a broken link;
   - a page that says the call is closed;
   - a closing date that has passed or differs from the card;
   - a closing date or amount the card doesn't have yet;
   - who can apply.
   Each card is checked again after 3 days.
3. **Suggests keep or hide** for news headlines that have no suggestion yet.

Its answers pass the same checks as Gemini's:
- every date must be written on the page;
- every amount must stand on the page;
- "closed" counts only when the page says so.

A person still decides on every card. The notes show on the admin page under each card, as "Laptop AI read the page". Everything goes to `data/laptop_checks.json`, which the program pushes to GitHub.

## Setting it up (once)

Everything large goes on drive **D**: Ollama, the AI model (about 5 GB) and the checker's own small copy of the website. You need Python and Git (both are already on this laptop).

In PowerShell, from this folder:

```powershell
powershell -ExecutionPolicy Bypass -File setup.ps1
```

The script:
- downloads Ollama from ollama.com and installs it into `D:\epinava-local-ai\ollama`;
- downloads the model `qwen2.5:7b`;
- makes the copy of the website;
- adds a Windows task, **Epinava laptop AI**, that runs every day at 7:00. If the laptop is off at 7:00, it runs as soon as the laptop is next switched on. It is switched on on the admin's laptop (switched back on 27 December 2026). To pause it: `Disable-ScheduledTask -TaskName "Epinava laptop AI"` in PowerShell; to resume: `Enable-ScheduledTask -TaskName "Epinava laptop AI"`.

Options:
- `-Root "E:\somewhere"` puts everything on another drive.
- `-Model "qwen2.5:3b"` uses a smaller model: twice as fast, but it misses more.
- `-At "13:00"` changes the time.
- `-WithBrowser` adds a hidden browser for pages built by scripts (about 300 MB, also on D).
- `-Installer "D:\Downloads\OllamaSetup.exe"` uses an Ollama installer you already downloaded, instead of downloading it again. Do not double-click the installer yourself: on its own it installs to drive C.

## Using it

- **Try it now:** run `D:\epinava-local-ai\run.cmd`, then read `D:\epinava-local-ai\last-run.txt`.
- **Speed:** with no graphics card, a 7B model takes about 1 to 2 minutes per page. It checks up to 40 cards per run; the environment variable `EPINAVA_CARDS` changes that.
- **Turn it off:** open Task Scheduler and disable "Epinava laptop AI".
- **Leave the funders' pages to the laptop entirely:** set the GitHub repository variable `AI_GEMINI` to `off`. Gemini then stops reading them, and the laptop reads them all; they wait a day if the laptop was off.
