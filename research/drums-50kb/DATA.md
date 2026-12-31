# Sounds used in this study, and their licences

Checked 2026-12-30. No sound, dataset or other people's model is stored in this repo. The scripts download them.

| Data | What we use it for | Who made the labels | Licence |
| --- | --- | --- | --- |
| Pinned drum kits and instruments from `triple/sources.json` and friends | Overlap clips. Rusty and Unruly kits: training. Gogodze and Wilkinson kits: development. DRS and Muldjord kits: final test only | Exact, we place each hit | CC0, CC BY 4.0 or public domain, listed per bank in the source files |
| [MDB Drums](https://github.com/CarlSouthall/MDBDrums) | 15 songs: training (by fold) and development. 8 songs: final test only | People checked every hit | CC BY-NC-SA 4.0 |
| [ENST-Drums](https://zenodo.org/records/21506051) | **Extra real dataset, final test only** | A program found the hits first, then a person fixed them by hand with video. 3 real drummers with their own kits | CC BY-NC-ND 4.0, research only, no commercial use. Cite Gillet and Richard, ISMIR 2006 |
| [E-GMD](https://magenta.tensorflow.org/datasets/e-gmd) (training part) | Training: 918 recordings, 23.8 hours, 43 kits from an electronic drum module | Exact, from the electronic drum kit | CC BY 4.0. Cite Callender, Hawthorne and Engel 2020 |
| [STAR Drums](https://zenodo.org/records/15690078) (training part only) | Training: real music where the drums were replaced by 20 other kits, the same songs without drums, and the original recordings with their real drummers. Single hits from the 20 kits are also used in the overlap scenes | Exact for the replaced drums. For the original recordings the labels were made by a program, so they are only roughly right | Each song has its own Creative Commons licence (BY, BY-SA, BY-NC, BY-NC-SA). ISMIR04 songs: CC BY-NC-SA 1.0. Cite Weber et al. 2025 |
| [Slakh2100](http://www.slakh.com/) (redux, training part) | Training: computer-played songs with drums. Also music without drums | Exact, from MIDI | CC BY 4.0. Cite Manilow et al. 2019 |
| **Sundrift Neurofunk** (16 drum & bass songs made with ChatGPT, given by the project owner on 2026-12-30) | N01–N12 plus 4 new versions of each: training. N13–N14: extra check. N15–N16: final test only. The 3 songs without labels are not used | Exact, the songs are made by a program | Private file from the owner, not in this repo. No outside songs or samples in it |

Several of these are non-commercial. A model trained on them is fine for this research, but should not go into a commercial product without checking again.

ENST-Drums also has an older download page that asks for a signed form. We used the newer open copy that its authors put on Zenodo in 2026, which needs no form.

## Looked at and not used

* **RBMA13**: the songs are sold on Bandcamp, whose rules do not allow machine learning use.
* **STAR validation and test parts**: they contain MUSDB18 songs, and some of those are also in MDB Drums.
* **IDMT-SMT-Drums**: open, but short loops of drums only, mostly not real kits. ENST is the better final test.
* **RWC 2.0**: real music, open since 2026, but its labels were lined up by software, so they are not exact enough for a 50 ms test.
* **MDB Drums++**: same sound files as MDB Drums, so not new.

## Other people's models, used only to compare

* [ADTOF-pytorch](https://github.com/xavriley/ADTOF-pytorch): the repo has no licence file.
* [tiny-drum-onset-detector](https://huggingface.co/Solshine/tiny-drum-onset-detector): CC BY-NC-SA 4.0.
