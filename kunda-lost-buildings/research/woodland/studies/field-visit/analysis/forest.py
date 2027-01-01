import os,csv,glob,re,datetime
from pathlib import Path
import numpy as np
from scipy.spatial import cKDTree
raw=Path(__file__).resolve().parents[1]/'data'
inv=Path(__file__).resolve().parents[1]
def readcsv(path):
 return list(csv.DictReader(open(path)))
sites={r['id']:(float(r['easting'])-640000, float(r['northing'])-6590000) for r in readcsv(inv/'data'/'centres.csv')}
planes={r['id']:[float(r[x]) for x in ('east_grade','north_grade','plane_height_m')] for r in readcsv(inv/'data'/'surroundings.csv') if r['year']=='2021'}
