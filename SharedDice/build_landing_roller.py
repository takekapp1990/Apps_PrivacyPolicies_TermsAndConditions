#!/usr/bin/env python3
"""Build static SharedDice LPs with localized artwork, stores and an optional roller.

Update roller_copy.json and _templates, then run this file. Use --check in CI.
The SEO and analytics markup in each page's head belongs to the site tools.
"""
import argparse
import json
import re
from html import escape
from pathlib import Path
from string import Template
from urllib.parse import quote

ROOT = Path(__file__).resolve().parent
TEMPLATES = ROOT / '_templates'
LAYOUT = Template((TEMPLATES / 'landing.html').read_text())
GLYPHS = json.loads((TEMPLATES / 'icons.json').read_text())
ART = {p.stem: p.read_text().strip() for p in TEMPLATES.glob('*.html') if p.name != 'landing.html'}
SIDES = (4, 6, 8, 10, 12, 20, 100)
DIGITS = str.maketrans('0123456789', '٠١٢٣٤٥٦٧٨٩')
SIZES = {'iphone_16plus': (1290, 2796), 'pixel_6': (1080, 2400), 'nexus_5X': (1080, 1920)}


def icon(name):
    return ('<svg class="icon" aria-hidden="true" width="24" height="24" viewBox="0 0 24 24" '
            'fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" '
            f'stroke-linejoin="round">{GLYPHS[name]}</svg>')


def options(values, selected, locale, sides=False):
    result = []
    for n in values:
        label = str(n).translate(DIGITS) if locale == 'ar' else str(n)
        if sides:
            label = {'ja': f'{n}面', 'en': f'D{n}'}.get(locale, label)
        attr = ' selected' if n == selected else ''
        result.append(f'<option value="{n}"{attr}>{label}</option>')
    return '\n                                '.join(result)


def badges(copy, position):
    links = []
    for platform in ('ios', 'android'):
        badge = copy['landing']['badges'][platform]
        if not (ROOT.parent / badge['image'].lstrip('/')).is_file():
            raise ValueError(f"Missing store badge: {badge['image']}")
        # Preserve the aspect ratio of the Play (270x80) and localized App Store badges.
        width = 149 if platform == 'android' else (120 if '_JP_' in badge['image'] else 132)
        alt = escape(badge['alt'])
        links.append(
            f'<a href="{escape(badge["url"])}" target="_blank" rel="noopener" data-analytics-position="{position}">'
            f'<img src="{escape(badge["image"])}" width="{width}" height="44" alt="{alt}"></a>'
        )
    return '<div class="stores">' + ''.join(links) + '</div>'


def screen(locale, ui, key, position=''):
    file = ui['images'][key]
    path = f'images/screen_shots/{locale.lower()}/{file}'
    if not (ROOT / path).is_file():
        raise ValueError(f'Missing screenshot: {path}')
    url = '../../' + quote(path)
    width, height = SIZES[file.split('/')[0]]
    load = 'fetchpriority="high"' if position == 'front' else 'loading="lazy"'
    classes = 'phone ' + position if position else 'phone'
    return (f'<a class="{classes}" data-shot="{key}" aria-haspopup="dialog" href="{url}">'
            f'<img src="{url}" width="{width}" height="{height}" {load} '
            f'alt="{escape(ui["captions"][key])}"></a>')


def features(ui):
    cards = []
    designs = [('share', 'room'), ('settings', 'mix'), ('graph', 'chart')]
    if len(ui['cards']) != len(designs):
        raise ValueError('Each LP must have one card per feature')
    for (key, art), (heading, text, action) in zip(designs, ui['cards']):
        attr = 'data-share' if key == 'share' else f'data-shot="{key}"'
        cards.append(f'''<article>
                    {ART['feature-' + art]}
                    <h3>{escape(heading)}</h3>
                    <p>{escape(text)}</p>
                    <button type="button" class="textlink" {attr} aria-haspopup="dialog" hidden>{escape(action)}{icon('next')}</button>
                </article>''')
    return '\n                '.join(cards)


def render_body(copies, locale):
    copy = copies[locale]
    ui = copy['landing']
    languages = []
    for lang in ['ja', 'en', *(k for k in copies if k not in ('ja', 'en'))]:
        label = escape(copies[lang]['landing']['language'])
        current = ' aria-current="page"' if lang == locale else ''
        tag = lang.replace('_', '-')
        languages.append(f'<a lang="{tag}" dir="auto" href="../{lang}/landing_page_{lang}.html"{current}>{label}</a>')
    gallery = [
        f'<figure>{screen(locale, ui, key)}<figcaption>{escape(ui["captions"][key])} {icon("zoom")}</figcaption></figure>'
        for key in ('two', 'many', 'settings', 'graph', 'dark')
    ]
    faq = [
        f'<details><summary>{escape(q)}{icon("plus")}</summary><p>{escape(a)}</p></details>'
        for q, a in ui['questions']
    ]
    labels = {key: escape(value) for key, value in {**copy, **ui}.items() if isinstance(value, str)}
    for key in ('globe', 'down', 'window', 'minus', 'plus', 'dice', 'next'):
        labels[key] = icon(key)
    steps = ui['steps']
    labels.update(
        lead=labels['lead'].replace('|', '<br class="compact">').replace('\n', '<br>'),
        brand_link=('<a class="brand" href="#top"><img src="../../images/icon_512512_app_store.png" '
                    f'width="44" height="44" alt="">{labels["brand"]}</a>'),
        languages='\n                    '.join(languages),
        hero_badges=badges(copy, 'hero'), download_badges=badges(copy, 'download'),
        share_badges=badges(copy, 'share_example'),
        scenery=ART['scenery'], main_screen=screen(locale, ui, 'two', 'front'),
        graph_screen=screen(locale, ui, 'graph', 'back'),
        count_options=options(range(1, 7), 2, locale), side_options=options(SIDES, 6, locale, True),
        feature_heading=labels.get('feature_heading', labels['features']),
        screen_heading=labels.get('screen_heading', labels['screens']),
        faq_heading=labels.get('faq_heading', labels['faq']),
        cards=features(ui), gallery='\n                    '.join(gallery),
        questions='\n            '.join(faq), legal_lang='ja' if locale == 'ja' else 'en',
        terms=escape(ui['legal'][0]), privacy=escape(ui['legal'][1]), blog=labels.get('blog', 'Blog'),
        close_icon=icon('close'), share_title=labels.get('share_title', labels['share']),
        after=labels.get('after', labels['example']),
        steps=('<ol>' + ''.join(f'<li>{escape(item)}</li>' for item in steps) + '</ol>'
               if len(steps) > 1 else f'<p>{escape(steps[0])}</p>'),
    )
    return LAYOUT.substitute(labels)


def update_head(head, copy):
    title = escape(f"{copy['app_name']} | {copy['heading']}")
    description = escape(f"{copy['rooms']} {copy['intro']}")
    head = re.sub(r'<title>[^<]+</title>', lambda _: f'<title>{title}</title>', head, count=1)
    for key, value in [('title', title), ('description', description)]:
        pattern = rf'(<meta (?:property="og:{key}"|name="(?:twitter:)?{key}")\s+content=")[^"]*'
        head = re.sub(pattern, lambda m: m[1] + value, head)

    def schema(match):
        obj = json.loads(match[2])
        obj['name'] = copy['app_name']
        if copy.get('android_name') and copy['android_name'] != copy['app_name']:
            obj['alternateName'] = copy['android_name']
        else:
            obj.pop('alternateName', None)
        return f'{match[1]}\n{json.dumps(obj, ensure_ascii=False, indent=2)}\n    </script>'

    return re.sub(r'(<script type="application/ld\+json">)(.*?)</script>', schema, head, flags=re.S)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--check', action='store_true', help='Report stale pages without changing files')
    args = parser.parse_args()
    copies = json.loads((ROOT / 'roller_copy.json').read_text())
    pages = {p.parent.name: p for p in ROOT.glob('landing_pages/*/landing_page_*.html')}
    if set(copies) != set(pages):
        parser.error(f'LP and copy locales differ: {sorted(set(pages) ^ set(copies))}')
    stale = []
    for locale, path in sorted(pages.items()):
        source = path.read_text()
        head, end, _ = source.partition('</head>')
        if not end:
            parser.error(f'{path}: Missing HTML head')
        updated = update_head(head, copies[locale]) + end + '\n' + render_body(copies, locale)
        if updated != source:
            if args.check:
                stale.append(path.name)
            else:
                path.write_text(updated)
    if stale:
        parser.error('Stale LPs: ' + ', '.join(stale))
    print(f'Checked {len(pages)} SharedDice LPs.' if args.check else f'Rendered {len(pages)} SharedDice LPs.')


if __name__ == '__main__':
    main()
