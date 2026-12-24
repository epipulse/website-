"""The daily audio brief as a YouTube video.

make_video(): a still cover picture (title, date, the stories) + the MP3 -> a small MP4 (1 frame a second).
              Always made; it is attached to the same GitHub Release as the MP3, so it can also be uploaded by hand.
upload():     uploads the MP4 to the Epinava YouTube channel and returns its link, when all of these are set:
                GitHub secrets  YT_CLIENT_ID, YT_CLIENT_SECRET, YT_REFRESH_TOKEN  (made once by the owner, see
                                _admin/YOUTUBE_SETUP.md; never stored in the repository)
                GitHub variable YT_UPLOAD = on
              Optional variables: YT_PRIVACY (public | unlisted, default public), YT_PLAYLIST (a playlist ID).
YouTube keeps videos uploaded through the API private until the Google Cloud project passes YouTube's free
API audit, so the link is only put on the website when YouTube reports the video as public or unlisted.
"""

import json
import os
import subprocess
import textwrap
import urllib.parse
import urllib.request
from pathlib import Path

FONT = "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"
BOLD = "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"


def _cover(ep, png):
    from PIL import Image, ImageDraw, ImageFont
    W, H = 1280, 720
    im = Image.new("RGB", (W, H), (11, 47, 42))
    d = ImageDraw.Draw(im)
    f = lambda size, bold=False: ImageFont.truetype(BOLD if bold else FONT, size) if Path(FONT).exists() else ImageFont.load_default()
    d.rectangle([0, 0, W, 10], fill=(242, 182, 50))
    d.text((70, 60), "EPINAVA  ·  PUBLIC HEALTH BRIEF", font=f(26, True), fill=(242, 182, 50))
    from datetime import date
    day = date.fromisoformat(ep["date"]).strftime("%d %B %Y").lstrip("0")
    d.text((70, 105), day, font=f(64, True), fill=(255, 255, 255))
    y = 215
    for s in ep.get("stories", [])[:6]:
        line = textwrap.shorten(s.get("title", ""), 70, placeholder="…")
        d.ellipse([72, y + 12, 84, y + 24], fill=(242, 182, 50))
        d.text((100, y), line, font=f(30), fill=(225, 238, 233))
        y += 62
    d.text((70, H - 80), "epinava.org/listen  ·  AI voices, facts from the linked sources", font=f(24), fill=(160, 190, 182))
    im.save(png)


def make_video(mp3, ep, mp4):
    png = Path(mp4).with_suffix(".png")
    _cover(ep, png)
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-loop", "1", "-framerate", "1", "-i", str(png), "-i", str(mp3),
                    "-c:v", "libx264", "-tune", "stillimage", "-pix_fmt", "yuv420p", "-r", "1",
                    "-c:a", "aac", "-b:a", "96k", "-shortest", "-movflags", "+faststart", str(mp4)], check=True)
    png.unlink(missing_ok=True)
    return mp4


def _token():
    body = urllib.parse.urlencode({"client_id": os.environ["YT_CLIENT_ID"], "client_secret": os.environ["YT_CLIENT_SECRET"],
                                   "refresh_token": os.environ["YT_REFRESH_TOKEN"], "grant_type": "refresh_token"}).encode()
    with urllib.request.urlopen("https://oauth2.googleapis.com/token", body, timeout=30) as r:
        return json.load(r)["access_token"]


def ready():
    return os.environ.get("YT_UPLOAD", "").lower() == "on" and all(os.environ.get(k) for k in ("YT_CLIENT_ID", "YT_CLIENT_SECRET", "YT_REFRESH_TOKEN"))


def upload(mp4, ep):
    """Returns {"id", "url", "privacy"} or None."""
    if not ready():
        print("YouTube: not switched on (secrets or YT_UPLOAD=on missing); MP4 kept on the release only")
        return None
    from datetime import date
    day = date.fromisoformat(ep["date"]).strftime("%d %B %Y").lstrip("0")
    stories = "\n".join(f"• {s.get('title', '')}" + (f"\n  {s['link']}" if s.get("link") else "") for s in ep.get("stories", []))
    desc = (f"Epinava's daily public health news brief for {day}: the stories our volunteers checked today, discussed in "
            f"about {max(1, round(ep.get('seconds', 0) / 60))} minutes.\n\nStories and sources:\n{stories}\n\n"
            "Transcript and more: https://epinava.org/listen.html\n\n"
            "The voices are AI-generated; every fact comes from the linked sources. This is not medical advice.")[:4900]
    meta = {"snippet": {"title": f"Public Health Brief, {day} | Epinava"[:100], "description": desc, "categoryId": "27",
                        "tags": ["public health", "health news", "epidemiology", "Epinava", "community medicine"], "defaultLanguage": "en"},
            "status": {"privacyStatus": os.environ.get("YT_PRIVACY", "public"), "selfDeclaredMadeForKids": False,
                       "containsSyntheticMedia": True}}
    tok = _token()
    size = Path(mp4).stat().st_size
    req = urllib.request.Request("https://www.googleapis.com/upload/youtube/v3/videos?uploadType=resumable&part=snippet,status",
                                 data=json.dumps(meta).encode(), method="POST",
                                 headers={"Authorization": f"Bearer {tok}", "Content-Type": "application/json; charset=UTF-8",
                                          "X-Upload-Content-Type": "video/mp4", "X-Upload-Content-Length": str(size)})
    with urllib.request.urlopen(req, timeout=60) as r:
        where = r.headers["Location"]
    with open(mp4, "rb") as fh:
        put = urllib.request.Request(where, data=fh.read(), method="PUT", headers={"Content-Type": "video/mp4"})
        with urllib.request.urlopen(put, timeout=600) as r:
            v = json.load(r)
    vid, privacy = v["id"], v.get("status", {}).get("privacyStatus", "")
    if os.environ.get("YT_PLAYLIST"):
        try:
            pl = urllib.request.Request("https://www.googleapis.com/youtube/v3/playlistItems?part=snippet", method="POST",
                                        data=json.dumps({"snippet": {"playlistId": os.environ["YT_PLAYLIST"],
                                                                     "resourceId": {"kind": "youtube#video", "videoId": vid}}}).encode(),
                                        headers={"Authorization": f"Bearer {tok}", "Content-Type": "application/json"})
            urllib.request.urlopen(pl, timeout=30).close()
        except Exception as e:  # the video is up; the playlist is a nicety
            print("YouTube: could not add to the playlist:", e)
    print(f"YouTube: uploaded {vid} ({privacy})")
    return {"id": vid, "url": f"https://youtu.be/{vid}", "privacy": privacy}
