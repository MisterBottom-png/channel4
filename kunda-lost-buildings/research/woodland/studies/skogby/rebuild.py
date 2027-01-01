"""Recompute the nine site/year models and tables. Run from this directory."""
from main import rebuild,series
from traits import gow
from thinning import run
from geometrytest import shape
from compare_entrance import check
from morechecks import compare
from page import data
rebuild()
series()
gow()
run()
shape()
check()
compare()
data()
import compose
from card import graphics
graphics()
