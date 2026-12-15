# VersaMemo landing-page screenshots

These images are optimized derivatives of the real app screenshots in the
VersaMemo app repository. Do not redraw or fabricate app UI for this folder.

Source directory:

```text
/Users/takekei0913/Develop/flutterWork/VersaMemo/store_creatives/versamemo/source_screenshots/{ja-JP,en-US}
```

The landing page uses AVIF first and JPEG as a browser fallback. Slots 1–7 are 720 × 1600. Slot 8 uses a 720 × 836 crop of the real trial panel to exclude emulator price errors and disabled purchase controls.

To regenerate one locale with FFmpeg, run from the VersaMemo app repository and
replace `ja-JP` / `ja` with `en-US` / `en` as needed:

```bash
for source in store_creatives/versamemo/source_screenshots/ja-JP/*.png; do
  name="$(basename "$source" .png)"
  filter="scale=720:1600:flags=lanczos"
  if [ "$name" = "08_pro" ]; then
    filter="crop=1080:1254:0:90,scale=720:836:flags=lanczos"
  fi
  ffmpeg -y -i "$source" -vf "$filter" \
    -pix_fmt yuv420p -c:v libsvtav1 -crf 25 -preset 6 -frames:v 1 \
    "/path/to/site/VersaMemo/images/screenshots/ja/${name}.avif"
  ffmpeg -y -i "$source" -vf "$filter" \
    -q:v 3 "/path/to/site/VersaMemo/images/screenshots/ja/${name}.jpg"
done
```

The source filenames currently map directly to landing-page positions:

1. `01_multifunction_memo`
2. `02_image_audio`
3. `03_cards_hierarchy`
4. `04_calendar`
5. `05_statistics`
6. `06_appearance`
7. `07_local_first`
8. `08_pro`

Keep the Japanese and English sets in the same order and verify both formats,
dimensions, and all HTML references before publishing.

The six 1.1.0 captures in ko/ and de/ come from the Flutter widget scenes in
store_creatives/versamemo/captures/{ko,de}/phone. Resize to 720 px wide for
AVIF and JPEG. For 06, crop to the top 1110 pixels (ko) or 1360 (de) before
resizing, to exclude unavailable store pricing. No mock price is shown.
