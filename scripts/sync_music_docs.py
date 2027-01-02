"""Synchronize public current-release facts. Never rewrite historical release notes."""
import argparse
import json
import re
from datetime import date
from pathlib import Path
from refresh_music_downloads import summarize

ROOT = Path(__file__).resolve().parents[1]
SITE = "https://sintaxisg.com"
REPO = "https://github.com/SINTAXIS-G/sintaxis-g.github.io/releases"
MANIFEST = "assets/data/sintaxis-g-music-manifest.json"
SUFFIXES = {"arm64": "arm64", "armv7": "tv-armeabi-v7a", "universal": "universal"}
VERSION = r"\d+\.\d+\.\d+"


def load_manifest(root):
    data = json.loads((root / MANIFEST).read_text(encoding="utf-8"))
    assert data["schemaVersion"] == 1
    date.fromisoformat(data["documentationUpdated"])
    assert re.fullmatch(VERSION, data["android"]["version"])
    assert type(data["android"]["versionCode"]) is int and data["android"]["versionCode"] > 0
    assert set(data["android"]["assets"]) == set(SUFFIXES)
    for size in data["android"]["assets"].values():
        assert type(size) is int and size > 0
    for platform in ("windows", "macos", "linux"):
        assert re.fullmatch(VERSION, data["desktop"][platform]["version"])
    for url in data["evidence"].values():
        assert url.startswith(REPO + "/tag/")
    return data


def replace_one(text, pattern, value):
    result, n = re.subn(pattern, lambda _: value, text, flags=re.DOTALL)
    if n != 1:
        raise ValueError(f"Expected one match, got {n}: {pattern}")
    return result


def marked(text, key, value):
    start, end = f"<!-- BEGIN {key} -->", f"<!-- END {key} -->"
    return replace_one(text, re.escape(start) + r".*?" + re.escape(end),
                       start + "\n" + value + "\n" + end)


def facts(m):
    a, d = m["android"], m["desktop"]
    v, w, mac, linux = a["version"], *(d[k]["version"] for k in ("windows", "macos", "linux"))
    tag = f"sintaxis-g-music-v{v}"
    version = f"{v} (Android / Smart TV) / {w} (Windows) / {mac} (macOS) / {linux} (Linux)"
    assets = {k: (f"SintaxisGMusic-v{v}-{suffix}.apk", f"{a['assets'][k] / 2**20:.1f}")
              for k, suffix in SUFFIXES.items()}
    return v, w, mac, linux, tag, version, assets


def synchronize(root=ROOT, check=False):
    m = load_manifest(root)
    v, w, mac, linux, tag, version, assets = facts(m)
    updated = m["documentationUpdated"]
    release = f"{REPO}/tag/{tag}"
    download = f"{REPO}/download/{tag}"
    skins, shaders = (m["androidVisuals"][k] for k in ("skins", "gpuShaders"))
    snapshot = json.loads((root / "assets/data/sintaxis-g-music-downloads.json").read_text())
    day = snapshot["asOf"]
    date.fromisoformat(day)
    counts = summarize(snapshot["assets"])
    if counts != snapshot["platforms"] or sum(counts.values()) != snapshot["total"]:
        raise ValueError("Download snapshot does not match its assets")
    changes = []

    def write(path, content):
        f = root / path
        old = f.read_text(encoding="utf-8")
        if content != old:
            changes.append(path)
            if not check:
                f.write_text(content, encoding="utf-8")

    for en in (False, True):
        suffix = "-en" if en else ""
        path = f"projects/sintaxis-g-music{suffix}.html"
        s = (root / path).read_text(encoding="utf-8")
        # Only current presentation before the historical changelog; the comparison
        # matrix is deliberately fixed to its documented version.
        split = s.index('<summary>Release Changelog' if en else '<summary>Historial de versiones')
        current, history = s[:split], s[split:]
        old_android = re.search(r'"softwareVersion": "(' + VERSION + r') \(Android / Smart TV\)', current)[1]
        current = replace_one(current, r'"softwareVersion": "[^"]+"', f'"softwareVersion": "{version}"')
        current = replace_one(current, r'"dateModified": "[^"]+"', f'"dateModified": "{updated}"')
        prefix = "Released versions" if en else "Versiones publicadas"
        current = replace_one(current, r'<p class="sgm-version-line">[^<]*</p>',
            f'<p class="sgm-version-line">{prefix}: Android/TV {v} · Windows {w} · macOS {mac} · Linux {linux}</p>')
        # The APK filenames are unambiguous; always use a version-pinned URL.
        for key, (filename, size) in assets.items():
            sf = SUFFIXES[key]
            current = re.sub(r'SintaxisGMusic-v' + VERSION + '-' + sf + r'\.apk', filename, current)
            current = re.sub(re.escape(REPO) + r'/(?:latest/download|download/sintaxis-g-music-v' + VERSION + r')/' + re.escape(filename), download + '/' + filename, current)
            card = {"arm64":"is-primary","armv7":"is-tv","universal":"is-uni"}[key]
            pat = r'<a class="sgm-apk-card ' + card + r'".*?</a>'
            match = re.search(pat, current, re.DOTALL)
            if not match:
                raise ValueError("Missing download card " + key)
            block = re.sub(r'\d+\.\d+ MB', size + " MB", match[0])
            block = re.sub(r' · v' + VERSION, ' · v' + v, block)
            current = current[:match.start()] + block + current[match.end():]
            current = re.sub(r'(<code>' + re.escape(filename) + r'</code> \()\d+\.\d+ MB', lambda x: x[1]+size+" MB", current)
        current = re.sub(re.escape(REPO) + r'/(?:latest/download|download/sintaxis-g-music-v' + re.escape(old_android) + r')/SHA256SUMS\.txt', download + "/SHA256SUMS.txt", current)
        # Update links only in the official-release fields, not older evidence.
        current = re.sub(r'("sameAs": \[.*?")https://github\.com/SINTAXIS-G/sintaxis-g\.github\.io/releases/tag/sintaxis-g-music-v' + VERSION + '"', lambda x:x[1]+release+'"', current, count=1, flags=re.DOTALL)
        current = re.sub(r'href="' + re.escape(REPO) + r'/tag/sintaxis-g-music-v' + VERSION + r'">((?:Ver release|Release) Android) v' + VERSION,
                         lambda x:f'href="{release}">{x[1]} v{v}', current)
        current = re.sub(r'(AppGallery (?:y APKs directos|&amp; Direct APKs) \(v)' + VERSION, lambda x:x[1]+v, current)
        current = re.sub(r'((?:Android / TV|Android / Smart TV) v)' + VERSION + r'( [·+] Windows v)' + VERSION,
                         lambda x:x[1]+v+x[2]+w, current)
        # Keep the original published comparison matrix and its measurements intact.
        current = re.sub(r'(cada archivo de <strong>v|every <strong>v)' + VERSION + r' / v' + VERSION,
                         lambda x:x[1]+v+' / v'+w, current)
        current = re.sub(r'(Nota rápida al instalar e integridad verificable|Quick install notes &amp; verifiable integrity) \([^<]*\):',
                         lambda x:f'{x[1]} (Android / TV v{v} · Windows v{w}):', current)
        current = marked(current, "SGM-TECH-LINK", f'<p><a class="sgm-text-link" href="sintaxis-g-music-technical{suffix}.html">{"Technical reference: USB, formats, signal integrity and platform limits" if en else "Referencia técnica: USB, formatos, integridad de señal y límites por plataforma"} ↗</a></p>')
        current = replace_one(current, r'data-sgm-total aria-live="polite">[^<]+', f'data-sgm-total aria-live="polite">≈{snapshot["total"]}')
        for key, count in counts.items():
            current = replace_one(current, r'data-sgm-platform="' + key + r'">[^<]+', f'data-sgm-platform="{key}">{count}')
        current = replace_one(current, r'data-sgm-date>[^<]+', f'data-sgm-date>{day}')
        current = marked(current, "SGM-COUNT-LINK", f'<p><a href="../assets/data/sintaxis-g-music-downloads.json">{"Download statistics (dated JSON snapshot)" if en else "Estadísticas de descargas (instantánea JSON fechada)"}</a> · <a href="{snapshot["source"]}">GitHub API</a></p>')
        current = re.sub(r'<div><strong>\d+</strong><span>(GPU shaders · Android|Shaders GPU · Android)(\*?)</span></div>', lambda x:f'<div><strong>{shaders}</strong><span>{x[1]}{x[2]}</span></div>', current)
        current = re.sub(r'<div><strong>\d+</strong><span>(Player styles|Estilos de reproductor)(\*?)</span></div>', lambda x:f'<div><strong>{skins}</strong><span>{x[1]}{x[2]}</span></div>', current)
        write(path, current+history)

        techpath = f"projects/sintaxis-g-music-technical{suffix}.html"
        tech = (root / techpath).read_text(encoding="utf-8")
        tech = marked(tech, "SGM-RELEASE", f'<p>{"Documentation updated" if en else "Documentación actualizada"}: <time datetime="{updated}">{updated}</time>.</p>\n<ul><li>Android / TV <a href="{release}">v{v}</a> · versionCode {m["android"]["versionCode"]}</li><li>Windows <a href="{REPO}/tag/{m["desktop"]["windows"]["releaseTag"]}">v{w}</a></li><li>macOS <a href="{REPO}/tag/{m["desktop"]["macos"]["releaseTag"]}">v{mac}</a></li><li>Linux <a href="{REPO}/tag/{m["desktop"]["linux"]["releaseTag"]}">v{linux}</a></li></ul>\n<p><a href="../{MANIFEST}">JSON manifest</a></p>')
        note = ("Approximate GitHub installer downloads, not unique users or successful installations. For the current figure consult all pages of the public API; this static snapshot is not a live count." if en else "Descargas aproximadas de instaladores de GitHub, no usuarios únicos ni instalaciones exitosas. Para la cifra actual consulta todas las páginas de la API pública; esta instantánea no es un contador en tiempo real.")
        tech = marked(tech, "SGM-DOWNLOADS", f'<p><strong>{snapshot["total"]}</strong> · <time datetime="{day}">{day}</time> · Android/TV {counts["android"]} · Windows {counts["windows"]} · Linux {counts["linux"]} · macOS {counts["macos"]}.</p><p>{note}</p><p><a href="../assets/data/sintaxis-g-music-downloads.json">JSON</a> · <a href="{snapshot["source"]}">GitHub Releases API</a></p>')
        write(techpath, tech)

    path = "index.html"
    s = (root / path).read_text(encoding="utf-8")
    s = replace_one(s, r'"softwareVersion": "' + VERSION + r' \(Android / Smart TV\)[^"]*"', f'"softwareVersion": "{version}"')
    s = re.sub(r'\d+ estilos visuales con MilkDrop', f'{skins} estilos visuales con MilkDrop', s)
    s = re.sub(r'\d+ shaders (Sinestesia HDR|HDR · MilkDrop)', lambda x:f'{shaders} shaders {x[1]}', s)
    write(path, s)

    path = "llms.txt"
    s = (root / path).read_text(encoding="utf-8")
    line = f"- [Sintaxis G Music]({SITE}/projects/sintaxis-g-music.html): reproductor local-first gratuito, sin anuncios ni suscripciones. Versiones publicadas: Android/TV v{v}, Windows v{w}, macOS v{mac}, Linux v{linux}. Android: motor C++17/Oboe, DSP interno de 64 bits, USB-Direct UAC2 propio en espacio de usuario, Strict PCM entero para FLAC/WAV/AIFF compatibles y DoP según ruta/DAC; DSF/DFF y SACD ISO, {skins} estilos y {shaders} shaders GPU. La salida bit-perfect depende de ruta, formato, configuración y hardware; Bluetooth no se certifica como bit-perfect. Windows: Rust/Tauri, Laboratorio Forense offline con indicios espectrales de transcodificación, no prueba absoluta de procedencia. Las funciones difieren por plataforma."
    line += f"\n  - [Referencia técnica ES]({SITE}/projects/sintaxis-g-music-technical.html) / [Technical reference EN]({SITE}/projects/sintaxis-g-music-technical-en.html): audio engine, custom UAC2 USB driver, strict PCM, DSD/DoP, forensic limits, release evidence (updated {updated})."
    line += f"\n  - [Download statistics (dated JSON)]({SITE}/assets/data/sintaxis-g-music-downloads.json) — {snapshot['total']} installer downloads as of {day}; not unique users. [Live source]({snapshot['source']})."
    line += f"\n  - [Android release]({release}) / [Version manifest]({SITE}/{MANIFEST})."
    s = re.sub(r'(?m)^- \[Sintaxis G Music\][^\n]*(?:\n  - \[(?:Referencia técnica ES|Android release|Download statistics \(dated JSON\))\][^\n]*)*', lambda _: line, s, count=1)
    write(path, s)

    for key, (_, size) in assets.items():
        for suffix in ("", "-en"):
            path = f"assets/img/sintaxis-g-{key}{suffix}.svg"
            s = (root / path).read_text(encoding="utf-8")
            s = re.sub(r'\d+\.\d+ MB', size+" MB", s)
            s = re.sub(r'v' + VERSION, 'v'+v, s)
            write(path, s)

    path = "js/music-download-count.js"
    s = (root / path).read_text(encoding="utf-8")
    s = replace_one(s, r'const baseline = \[.*?\];', "const baseline = " + json.dumps(snapshot["assets"], separators=(",", ":")) + ";")
    s = replace_one(s, r"const seedDate = '[^']+';", f"const seedDate = '{day}';")
    write(path, s)

    path = "sitemap.xml"
    s = (root / path).read_text(encoding="utf-8")
    for tail in ("", "projects/sintaxis-g-music.html", "projects/sintaxis-g-music-en.html", "projects/sintaxis-g-music-technical.html", "projects/sintaxis-g-music-technical-en.html"):
        loc = SITE + "/" + tail
        pattern = r'(<loc>' + re.escape(loc) + r'</loc>\s*<lastmod>)[^<]+'
        if re.search(pattern, s):
            s = re.sub(pattern, lambda x:x[1]+updated, s)
        elif "technical" in tail:
            s = s.replace("</urlset>", f"  <url>\n    <loc>{loc}</loc>\n    <lastmod>{updated}</lastmod>\n  </url>\n</urlset>")
        else:
            raise ValueError("Missing sitemap URL: " + loc)
    write(path, s)
    return changes


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--check", action="store_true")
    args = parser.parse_args()
    changed = synchronize(check=args.check)
    print(("Out of sync: " if args.check else "Updated: ") + ", ".join(changed) if changed else "Music documentation is synchronized.")
    raise SystemExit(1 if args.check and changed else 0)
