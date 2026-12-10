#!/usr/bin/env python3
"""Render the roller and its metadata into the existing localized LPs.

Edit roller_copy.json for copy and store names. Run this script to update the
checked-in HTML, or run it with --check to verify that the pages match.
"""

import argparse
import html
import json
import re
from pathlib import Path


ROOT = Path(__file__).resolve().parent
SIDE_COUNTS = (4, 6, 8, 10, 12, 20, 100)
ARABIC_DIGITS = str.maketrans('0123456789', '٠١٢٣٤٥٦٧٨٩')


def replace_once(pattern, replacement, source):
    updated, count = re.subn(pattern, replacement, source, flags=re.DOTALL | re.MULTILINE)
    if count != 1:
        raise ValueError(f'Expected one match for {pattern}, got {count}')
    return updated


def render_options(values, selected, locale):
    options = []
    for value in values:
        label = str(value)
        if locale == 'ar':
            label = label.translate(ARABIC_DIGITS)
        default = ' selected' if value == selected else ''
        options.append(f'                                <option value="{value}"{default}>{label}</option>')
    return '\n'.join(options)


def store_badges(source, names):
    download = re.search(r'<section class="download-section"[^>]*>(.*?)</section>', source, re.DOTALL)[1]
    links = re.findall(
        r'<a href="(https://(?:play\.google\.com|apps\.apple\.com)/[^"]+)"[^>]*>\s*'
        r'<img src="([^"]+)"\s*alt="([^"]+)"', download,
    )
    if len(links) != 2:
        raise ValueError('Expected Google Play and App Store links in the download section')

    badges = []
    for href, image, alt in links:
        platform = 'android' if 'play.google.com' in href else 'ios'
        image = image.removeprefix('https://takekapp.com')
        label = html.escape(f'{html.unescape(alt)} ({names[platform]})')
        badges.append(f'''                        <a href="{href}" target="_blank" rel="noopener" data-analytics-position="hero">
                            <img src="{image}" alt="{label}" height="40" decoding="async">
                        </a>''')
    return '\n'.join(badges)


def render_hero(copy, locale, badges):
    text = {key: html.escape(value) for key, value in copy.items()}
    count_options = render_options(range(1, 7), selected=1, locale=locale)
    side_options = render_options(SIDE_COUNTS, selected=6, locale=locale)
    return f'''        <section class="hero-section dice-hero" aria-labelledby="dice-heading">
            <div class="dice-hero__layout">
                <div class="dice-hero__intro">
                    <h1 id="dice-heading">{text['heading']}</h1>
                    <p>{text['intro']}</p>
                </div>
                <div class="dice-roller" data-dice-roller data-announcement="{text['announcement']}" hidden>
                    <div class="dice-roller__settings">
                        <div class="dice-roller__setting">
                            <label for="dice-count">{text['count']}</label>
                            <select id="dice-count" data-count>
{count_options}
                            </select>
                        </div>
                        <div class="dice-roller__setting">
                            <label for="dice-sides">{text['side_count']}</label>
                            <select id="dice-sides" data-sides>
{side_options}
                            </select>
                        </div>
                    </div>
                    <p class="dice-roller__total" aria-hidden="true">{text['total']} <strong data-total>—</strong></p>
                    <button type="button" class="dice-roller__roll" data-roll>
                        <span class="dice-roller__stage" data-dice aria-hidden="true"></span>
                        <span class="dice-roller__roll-label">{text['roll']}</span>
                    </button>
                    <div class="dice-roller__status" role="status" aria-atomic="true"></div>
                </div>
                <noscript><p>{text['noscript']}</p></noscript>
                <div class="dice-hero__app">
                    <h2 class="dice-hero__app-name">
                        <img src="../../images/icon_512512_app_store.png" width="34" height="34" alt="" decoding="async">
                        {text['app_name']}
                    </h2>
                    <p>{text['rooms']}</p>
                    <div class="dice-hero__stores">
{badges}
                    </div>
                </div>
            </div>
        </section>'''


def render_page(source, locale, copy):
    names = {'ios': copy['app_name'], 'android': copy.get('android_name', copy['app_name'])}
    title = html.escape(f"{copy['heading']} | {copy['app_name']}")
    description = html.escape(f"{copy['intro']} {copy['rooms']}")
    source = replace_once(r'<title>[^<]+</title>', f'<title>{title}</title>', source)
    for attr in ('property="og:title"', 'name="twitter:title"'):
        source = replace_once(rf'(<meta {attr}\s+content=")[^"]*', lambda m: m[1] + title, source)
    for attr in ('name="description"', 'property="og:description"', 'name="twitter:description"'):
        source = replace_once(rf'(<meta {attr}\s+content=")[^"]*', lambda m: m[1] + description, source)

    def update_schema(match):
        schema = json.loads(match[2])
        schema['name'] = names['ios']
        if names['ios'] != names['android']:
            schema['alternateName'] = names['android']
        else:
            schema.pop('alternateName', None)
        return f'{match[1]}\n{json.dumps(schema, ensure_ascii=False, indent=2)}\n    </script>'

    source = replace_once(r'(<script type="application/ld\+json">)(.*?)</script>', update_schema, source)
    source = re.sub(r'^    <(?:link|script)[^\n]*(?:css|js)/dice-roller\.(?:css|js)[^\n]*\n', '', source, flags=re.MULTILINE)
    source = replace_once(r'</head>', '''    <link rel="stylesheet" href="../../css/dice-roller.css">
    <script defer src="../../js/dice-roller.js"></script>
</head>''', source)
    source = replace_once(r'<section class="download-section"(?: id="download")?>', '<section class="download-section" id="download">', source)
    hero = render_hero(copy, locale, store_badges(source, names))
    return replace_once(r'^ {8}<section class="hero-section(?: dice-hero)?"[^>]*>.*?</section>', hero, source)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--check', action='store_true', help='Check for stale pages without updating files')
    args = parser.parse_args()
    copies = json.loads((ROOT / 'roller_copy.json').read_text())
    pages = {path.parent.name: path for path in ROOT.glob('landing_pages/*/landing_page_*.html')}
    if set(copies) != set(pages):
        parser.error(f'LP and copy locales differ: {sorted(set(pages) ^ set(copies))}')

    stale = []
    for locale, path in sorted(pages.items()):
        source = path.read_text()
        try:
            updated = render_page(source, locale, copies[locale])
        except ValueError as exc:
            parser.error(f'{path.name}: {exc}')
        if updated != source:
            if args.check:
                stale.append(path.name)
            else:
                path.write_text(updated)
    if stale:
        parser.error(f'Stale LPs: {", ".join(stale)}')
    print(f'Checked {len(pages)} SharedDice LPs.' if args.check else f'Rendered {len(pages)} SharedDice LPs.')


if __name__ == '__main__':
    main()
