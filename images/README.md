# Portrait images

Tower and hero portraits used by the planner. Bloons TD 6 artwork is © Ninja Kiwi; these images come from the [Bloons Wiki](https://bloons.fandom.com/) and are included for this unofficial fan project.

```
images/
  manifest.js              Maps each tower, upgrade and hero level to an image file
  towers/<tower-id>/000.png      Base tower
  towers/<tower-id>/100.png…500.png  Top path, tiers 1–5
  towers/<tower-id>/010.png…050.png  Middle path
  towers/<tower-id>/001.png…005.png  Bottom path
  heroes/<hero-id>/lv1.png, lv3.png, lv10.png, …   Portrait from that level up
```

Tower and hero ids match the `id` fields in `js/data.js`.

- A crosspath like `2-0-5` uses the art for its highest path (`005`), the same way the game does.
- If an upgrade image is missing, the base `000` image is used; if that's missing too, the app draws a placeholder monkey.
- Images are trimmed, shrunk to 220 px and compressed, so the whole folder is about 7.5 MB.

## Rebuilding after a game update

Save the new PNGs from the wiki into one folder (same file names as the wiki, such as `BTD6_205-TackShooter.png` or `BTD6_QuincyPortraitLvl10.png`), then run:

```bash
pip install pillow
python3 tools/build-portraits.py path/to/saved-pngs images
```

To add a new tower or hero, add it to the `TOWERS` or `HEROES` list at the top of `tools/build-portraits.py` first.
