# Analysis tools (Stage 1)

Small Python scripts used to produce `docs/ANALYSIS.md`. They read the original APK, card photos
and app data from your local copy and write everything into the gitignored `work/` folder.

```powershell
python -m venv work/.venv
work/.venv/Scripts/python -m pip install -r tools/analysis/requirements.txt
```

| Step                                       | Command                                                                                                                | Output                         |
| ------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------- | ------------------------------ |
| 1. Decode QR codes in card photos          | `work/.venv/Scripts/python tools/analysis/decode_qr.py cards`                                                          | table on screen                |
| 2. Unzip APK                               | `unzip "apk/Boss Fighters QR.apk" -d work/apk/unzipped`                                                                | `work/apk/unzipped/`           |
| 3. List Unity assets                       | `work/.venv/Scripts/python tools/analysis/list_assets.py work/apk/unzipped/assets/bin/Data > work/apk/asset_list.txt`  | asset inventory                |
| 4. Extract TextAssets (GameData, MainLoca) | `work/.venv/Scripts/python tools/analysis/extract_textassets.py work/apk/unzipped/assets/bin/Data work/apk/textassets` | `GameData.bin`, `MainLoca.bin` |
| 5. Decompress GameData                     | strip the 12-byte `BrvSqDef` header, raw-deflate the rest (see ANALYSIS.md §5.2)                                       | `GameData.decompressed.bin`    |
| 6. Class/field names from IL2CPP metadata  | `il2cpp_meta.py` (module)                                                                                              | class + field names            |
| 7. Readable token dump of GameData         | `gamedata_tokens.py GameData.decompressed.bin [start] [end]`                                                           | listing                        |
| 8. Card table (QR id → card)               | `extract_cards.py GameData.decompressed.bin loca_en.json work/apk/cards.json`                                          | `cards.json`                   |

`strings.py` is a minimal stand-in for the Unix `strings` tool.
