# Kunda and international comparators

[Read the five-page study](Kunda-international.pdf) and [inspect all measurements](Kunda-international.csv).
The military examples resemble Kunda more than the five new potato sites. The result is morphological and cannot establish age, occupants or purpose. Areas attributed to a use do not certify every depression. See pages 3–5 for limitations.

## Verify the correlations

With Python 3, NumPy and SciPy installed, run `python recheck.py` from this folder. It compares all 510 scores with the CSV. The six target rows include self-comparisons for verification only. The report excludes those self-comparisons from reference scores.

The NPZ contains 85 north-up, 48 by 48 cell local relief patches at 0.5 m per cell, in metres relative to a filtered background. They are derived data, not raw LiDAR. Rows in the CSV follow the array order. Polish point densities are blank because the input was a raster. The thinning test file contains 12 draws per Kunda pit at a target density of 0.4 points per square metre. The first two columns are offsets from the Kunda comparison grid origin. RMSE is in metres. The CSV r columns compare each reference to individual Kunda pits. Group correlations are the median over all pairs.

## Sources

Maa- ja Ruumiamet, Estonia. Standard survey 597640 (2022) for Kunda. EELIS forest heritage site records and Estonian laser tile IDs below. See inventory.geojson for the original site descriptions and locations. The first five sites are newly sampled. Järveküla was an earlier comparison.

- 22 Lauga · 879:KEL:003 · 426689_2023_tava.laz
- 23 Hindaste · 531:KEL:007 · 555490_2024_tava.laz
- 24 Mustametsa · 353:KEL:004 · 594590_2022_tava.laz
- 25 Magasimaa · 887:KEL:002 · 604617_2022_tava.laz
- 27 Nohipalo · 879:KEL:007 · 423694_2023_tava.laz, 423695_2023_tava.laz
- 13 Järveküla · 797:KEL:001 · 449617_2023_tava.laz
- 20 Kunda, A–F
- 40 Skogby 1–5 and 41 Skogby 6–11. Finnish Heritage Agency register 1000031353–57 and 1000031366–71. Individual links on page 2. National Land Survey of Finland laser scanning data, 2011, K3443D1, distributed by [CSC / Paituli](https://www.nic.funet.fi/index/geodata/mml/laserkeilaus/2008_latest/). The two groups are spatially separate. All eleven were kept, including weak signatures.
- 42 Koverhar, 2011 K3443A4. Two candidates from John Lagerstedt, Hanko Koverhar 2009, map 5. Register 1000014065 is a complex. Correspondence with the two mapped dugouts is approximate.
- 46 Poland. GUGiK laser terrain model M-34-10-C-c-1-1, survey 22 March 2014. [Source grid](https://opendata.geoportal.gov.pl/NumDaneWys/NMT/5483/5483_524740_M-34-10-C-c-1-1.asc). Study area after Niebylski, Stefański & Wierzbicki 2023, fig. 9A. Two rows of candidate hollows. Raw images of the published study were not used for scoring.
- Lithuania contributes published field measurements only. See the page 4 links for the primary studies.

The inventory and terrain sources retain their respective attribution and reuse terms. Field depths and filtered values are distinct. These patches support comparisons of form, without establishing a date. G was excluded.
