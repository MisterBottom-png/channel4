"""Named experiments. Each recipe says which data is used for training and what the network looks like.
`sources` = list of (pack name, share): the share says how often rows of that source are drawn in training.
Locked MDB songs are always left out; in each fold the 3 held-out development songs are left out too."""

MDB = [("mdb_drum_only", 1.0), ("mdb_full_mix", 1.0)]
MDB_NEG = [("mdb_no_drums", 0.5), ("mdb_bass", 0.25)]
CLIPS = [("add-train", 1.5)]
EGMD = [("egmd", 1.0)]
IDMT = [("idmt", 0.3)]
SLAKH = [("slakh_mix", 1.5), ("slakh_drums", 0.5)]
SLAKH_NEG = [("slakh_nodrums", 0.75), ("slakh_bass", 0.25)]
HARD = [("hard_mix", 1.0), ("hard_ring", 0.5), ("hard_quiet", 0.5)]

BASE = dict(hidden=[84, 40], epochs=20, lr=1e-3)                 # 361-84-40-3, 47,520 bytes


def R(sources, **kw):
    return dict(BASE, sources=sources, **kw)


RECIPES = {
    # ---- first trials (MDB songs only, no development kits in the score) -------------------------------------
    "trial_mdb": dict(sources=MDB, hidden=[84, 40], dev_kits=[]),
    "trial_mdb_neg": dict(sources=MDB + MDB_NEG, hidden=[84, 40], dev_kits=[]),
    "t_e8": dict(sources=MDB + MDB_NEG, hidden=[84, 40], dev_kits=[], epochs=8),
    "t_e8_relu": dict(sources=MDB + MDB_NEG, hidden=[84, 40], dev_kits=[], epochs=8, relu=True),
    "t_e8_wd": dict(sources=MDB + MDB_NEG, hidden=[84, 40], dev_kits=[], epochs=8, wd=0.05),
    "t_e15_lr1": dict(sources=MDB + MDB_NEG, hidden=[84, 40], dev_kits=[], epochs=15, lr=1e-3, epoch_rows=100000),
    "t_e8_pw1": dict(sources=MDB + MDB_NEG, hidden=[84, 40], dev_kits=[], epochs=8, pos_weight=(1.0, 1.0, 1.0)),

    # ---- E1: which training data? (same network everywhere) --------------------------------------------------
    "e1_clips": R(CLIPS),                                               # clips only
    "e1_mdb": R(MDB + MDB_NEG),                                         # real music only
    "e1_both": R(MDB + MDB_NEG + CLIPS),                                # both
    "e1_both_egmd": R(MDB + MDB_NEG + CLIPS + EGMD),
    "e1_both_idmt": R(MDB + MDB_NEG + CLIPS + IDMT),
    "e1_both_slakh": R(MDB + MDB_NEG + CLIPS + SLAKH + SLAKH_NEG),
    "e1_both_slakhneg": R(MDB + MDB_NEG + CLIPS + SLAKH_NEG),           # only Slakh's music without drums
    "e1_all": R(MDB + MDB_NEG + CLIPS + EGMD + IDMT + SLAKH + SLAKH_NEG),
    "e1_all_hard": R(MDB + MDB_NEG + CLIPS + EGMD + IDMT + SLAKH + SLAKH_NEG + HARD),
    "e1_nomdb": R(CLIPS + EGMD + IDMT + SLAKH + SLAKH_NEG),             # no MDB song at all in training

    # ---- preliminary: more sound before the hit (context), on the data that was ready first -------------------
    "p_ctx_none_64": R(MDB + MDB_NEG + CLIPS + EGMD + IDMT, hidden=[64, 40]),
    "p_ctx_c03": R(MDB + MDB_NEG + CLIPS + EGMD + IDMT, hidden=[64, 40], context="c03"),   # 0.3 s before the hit
    "p_ctx_c06": R(MDB + MDB_NEG + CLIPS + EGMD + IDMT, hidden=[64, 40], context="c06"),   # 0.6 s
    "p_ctx_c10": R(MDB + MDB_NEG + CLIPS + EGMD + IDMT, hidden=[64, 40], context="c10"),   # 1.0 s
}


def get(name):
    r = dict(RECIPES[name])
    r["name"] = name
    return r
