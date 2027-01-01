# T7 whole songs: train on songs, learn the other drums

Written before any training on the new material and before any detector is run on the new
test songs. The owner asked for both steps. T6, the first T7, T7 strict and the live game
stay as they are. The complete file stays within 10,000 bytes. Same network design, same
reader (`strict/detector.ts`).

## New training material

- **Computer-made songs.** Slakh2100 redux (CC BY 4.0), publisher's train part, without the
  60 songs scored earlier. Two minutes per song, each minute with its own mastering.
- **Real songs with replayed drums.** STAR Drums (Zenodo 15690078). Only the MTG-Jamendo
  tracks under plain CC BY. The larger part is non-commercial or share-alike and is not used.
- **Other drums.** VCSL (CC0): congas, darbuka, shakers, cabasa, tambourines, sleigh bells,
  blocks, bells, triangles, toms, laid over the earlier scenes in time with the drummer.

A hit on another drum is a "no" for kick, snare and cymbal. While training only, the
network also has to say "another drum", from a part that is not in the file. Side-stick
stays a snare as before. Claps are ignored.

**Notes that lie.** Slakh's drum plug-ins do not all follow the standard note list. For each kit
and note the drum-only track is listened to: silent notes are dropped, notes that sound like
a kick, snare or cymbal are ignored, and only clearly different ones count as another drum.
Songs whose notes are shifted in time against the sound are left out.

## Kept apart

| | Training | Choosing | Final test |
|---|---|---|---|
| Slakh kits | four others and the two Abbey Road Modern | funk | pop |
| Slakh songs | train part | validation part | test part |
| STAR kits | 10 others | 50s Spring, In Da House | 60s, 70s, 80s, Vintage (8 kits) |
| STAR songs | CC BY, other artists | CC BY, own artists | the MUSDB18-based songs |
| VCSL | listed above | other instruments: bongos, frame drum, large shaker, two tambourines, agogo, vibraslap, second toms | none |

## Rule for cutoffs and for picking the network

Development data only, on the strict detector. The limits of `STRICT.md` stay: mixtures at
most 50% of T6's false hits for each drum, neurofunk and control at most 75% in total, at most 5 on
drumless control clips, kicks found at least as often as T6. Added:

- Slakh, STAR and other-drum panels together: at most **80%** of T7 strict's false hits
- none of those three panels above T7 strict

Among cutoffs that meet all of it, the highest mean F1 over mixtures, neurofunk, Slakh, STAR
and other-drum panels wins. Networks are compared by that number.

## Final test

One run after the freeze is committed. **Main test, never scored by any detector here:** the
STAR songs built on MUSDB18, real recordings with replayed drums, without the Music Delta
songs, which share their music with MDB Drums. The songs whose kit is in no training or choosing
set are the main result. The others are shown beside it. Second: Slakh test songs with the
pop kit. Hits on other drums count as false, as a player would see them, and are also counted
apart. Claps are neither right nor wrong. MDB, the controls, neurofunk, E-GMD, IDMT, the 60
Slakh songs and the 75 recordings without drums are a second look.

**The new network replaces T7 strict as the recommendation only if, on the main test, it makes
fewer false hits and finds more real ones than T7 strict**, and on the second look MDB F1 stays
at least 70%, the control at least 90% with at most 10 drumless calls, and kick F1 on both
stays at least T6's. Otherwise T7 strict stays.

## Changes made while the first round trained, before any test run

**Real songs, drums replayed on real recorded kits.** The songs without drums of all 333
plain CC BY tracks that are not by a choosing-set artist, with the dataset's exact notes
played on the two CC0 training kits already in use (`songs.py kits`). The songs are the
same source as above. The eight test kits are still never heard: only the music part of
those tracks is used. This gives more songs, and drums that do not come from a sample plug-in.

**Round two was interrupted** at step 7,000 of 12,000 and not scored. It was continued from
the saved weights for the remaining 5,000 steps (`wave12.json`), starting at the learning rate it
had reached. The optimizer's own state was not saved, so it warmed up again.

**Round two: no version met the rule.** Every version of rounds one and two, and eight blends
with the older networks (`blend.py`), missed one limit on the choosing songs: kicks found on the
mix panel (52 to 63% at the allowed false hits, 64.5% needed; the one that reached it, `whole-b`,
made too many calls on drumless clips). The limit stays as written.

**Round three** (`wave13.json`) continues `whole-c2` and `whole-b` with the share of practice
mixes back at about half, as it was for T7 strict. Its result is judged by the same rule.
If it also fails, no new network is frozen and the song test stays unopened.

**Round three: one version met the rule.** `whole-e` (cutoffs -0.625, 2.25, 1.125, 9,716 bytes)
meets every limit, `whole-f` does not. On the choosing songs its mean F1 is 65.4 against 69.4
for T7 strict: about half the false hits, more hits found on songs, fewer on the older mixes,
the control and the other-drum scenes. It is frozen as the one candidate.

**Test songs as built, before any detector ran on them** (`refs.py`): 19 real songs with unseen
kits, 16 with kits also used for training or choosing, 13 Slakh pop-kit songs, 57 of the 60 older
Slakh songs. Three Slakh songs are left out because their notes do not line up with the sound.
Answer key sha256 `531a792c6bae3991ae445fbcbf8d9c765d77f6216b5e85c488c52e9a371e2f78`.
