# Language support matrix

> **SSOT for copy.** Knowledge-base shorts and Help Center articles point here; they must not paste this table.  
> Tasks: **T35** (matrix + three phrase roles) · **T37** (static shorts, same docs PR) · **T36** (Confide Japanese not-yet-open runtime — other PR, needs Brief + freeze exception).  
> Checked on `origin/develop` `09f11959` (2026-10-21): Japanese semantic crisis does not run (kana → keep literal route); no Confide language gate; T14 help entry defaults off.

## Three roles of “Hi, Yin” (do not collapse)

| Role | What it is | Ship? |
|---|---|---|
| Always-on wake | Device listens for the name without a button | **No.** T10 first slice left this out. Parking lot. |
| Voice **do** routing | Spoken (or typed) `Hi Yin, please…` + closed command set | **Yes.** No address → not a command, even if the sentence contains `backup`. Safety / FORGET still win without the address. |
| Recommended wording | Help / knowledge-base example | **Yes, as example only.** Typed how-to questions do **not** require it. |

Typed product questions go to Help Center ask cards (T22 / T23). Do not add a typed “say Hi Yin or we ignore you” gate.

## Matrix

| Surface | English | Chinese | Japanese | Why |
|---|---|---|---|---|
| Buttons, settings, timer, check-in | Open | Open | Open | Static copy |
| Help Center **articles** | Open | Open | Open | Already translated |
| Help Center **ask cards** | Open | Not a release blocker | Same | Retrieval is English-shaped. **T37 does not change retrieval.** Parking lot. |
| Confide mood / generate | Open (Local AI generate) | **Closed:** Local AI generate stays closed; zh UI gets the not-yet-open notice and the model is not called | Open (Local AI generate) | PO 2026-12-21: Local AI generation is open for the English and Japanese UI; the Chinese UI stays closed |
| Confide crisis referral | Must work | Must work | Must work | Language gate must not eat safety |
| Voice do (T10) | Open | Commands not open | Commands not open | English closed set + address |
| Speak-to-type | Open | Not release | Not release | English dictation |

**PO 2026-12-21:** Local AI generation is open for the English and Japanese UI; the Chinese UI stays closed. Safety locks, `l2Sanitize` medical / treatment interception, and the output gate still apply to Japanese replies. *(Superseded condition: Japanese eval set, native review re-opening CR-04, sealed safety not regressing.)*

## Trigger for “not yet open” (T36 · deterministic, no threshold)

1. Safety / crisis / FORGET first (literal, then existing semantic layer). Japanese explicit self-harm still refers.  
2. Then language (**zh UI only** since PO 2026-12-21; when the UI is en or ja, input containing kana no longer enters “not yet open”): treat as non-English when the utterance contains Hiragana or Katakana (`[\u3040-\u30ff]`), same detector as `looksLikeJapaneseConfideText`. Mixed English + kana → not yet open. Latin-only (including `Yin`, `Sit`) → English path.  
3. Where the notice shows (PO 2026-12-21): only the **zh UI**. It shows when zh UI input contains kana and is not safety / aggression (T36 route), and whenever Local AI generate is reached with UI locale zh (output gate returns it before the model is called). The en / ja UI never shows it. No first-open notice, no dismiss memory.  
4. Copy (PO 2026-12-21 11:06): one gentle line in the UI language. It says this interface does not offer this conversation yet and that the English or Japanese interface can be used. It never says Japanese is not open, gives no underlying reason, and no Japanese companion line is appended. Never “cannot be used”.

## T37 shorts (lock here; apply to catalog / Help Center in this docs PR only as documentation until locale slice is in the same PR)

**Voice do (KB / Help 0039 scope):**  
On Mac, to have Yin do something by voice, say a short English request that starts with Hi, Yin, please… Yin repeats anything that writes a file. You do not need this phrase when typing a how-to question in Help Center.

**Language (not-yet-open notice, PO 2026-12-21; source `src/core/confide/confideJapaneseNotYetOpen.js` and slice `confide-ja-not-yet-open.json`; only the zh UI shows it):**  
**zh:** 这个界面暂时还不提供这类对话生成。你可以切换到英文或日语界面使用。  
**en:** This interface does not offer this kind of conversation just yet. You can switch to the English or Japanese interface to use it.  
**ja:** この画面では、この種類の会話はまだご利用いただけません。英語または日本語の画面に切り替えてご利用いただけます。  

**Japanese companion line (retired PO 2026-12-21):** no longer appended to the notice.  

## Parking lot (no new T code)

- Always-on wake  
- Hard-block Chinese Confide  
- Multilingual Help Center **ask** retrieval  

## Ground facts (re-check on `origin/develop` before T36 code)

1. `looksLikeJapaneseConfideText` → semantic crisis **does not run**; literal route kept.  
2. Confide send path has **no** “not yet open” language gate.  
3. `FT_CONFIDE_HELP_ENTRY` defaults **on** (`off` hides the in-card help link).
