# Kunda atlas checks

## Map dates

The [historical WMS](https://kaart.maaamet.ee/wms/ajalooline?service=WMS&version=1.1.1&request=GetCapabilities)
lists publication ranges for whole series. For the local sheets I queried
GetFeatureInfo on the corresponding metadata layers in EPSG:3301. The
request frame was 640500,6595500,646500,6601700 at 600 × 620 pixels.

| Metadata layer | Pixel x,y | Sheet | Year |
| --- | --- | --- | --- |
| kolmeverstakaart_info | 270,210 and 255,495 | III-6 | 1867 |
| ew_25T_info | 270,210 | II-37 | 1930 |
| ew_25T_info | 255,495 | III-37 | 1931 |

The one-verst and Soviet metadata queries returned no feature at the sampled
positions. Their labels and the date of the 1990s aerial photography follow
the earlier project research. The WMS groups the latter as 1994–2000.
The three-verst map is useful for roads and settlements. Its symbols cannot
determine precise building footprints.

## Cross-checks

* **Elias chapel.** The [parish account](https://e-kirik.eelk.ee/2022/koguduse-lugu-kunda-kogudus/)
  explicitly gives 23 December 1918 and describes foundations cut by a trench.
  The wartime sources collected in warfire.json also give 1918. The 1914 date
  remains in the original civic notes. Accounts differ about the cause.
* **Old station.** The indexed text of [Postimees, 7 September 1938, p. 3](https://dea.digar.ee/cgi-bin/dea?a=is&oid=postimeesew19380907&type=staticpdf#page=3)
  describes the cooperative shop and baggage room under the same roof. It
  reports a partial rescue. The 1939 station is a separate location.
* **Cinema.** EHR 108004456 (kino, first use 1965) and 120273031 (shop,
  first use 2005) share Kasemäe 12. The retailer [lists that address](https://grossitoidukaubad.ee/kauplused/).
  The July 2003 demolition report in recent.json and the aerial change support
  the identification despite the cinema's register status. The pin follows the
  1996 building, not the larger replacement footprint.
* **Schools.** The [school garden history, p. 35](https://viruinstituut.ee/wp-content/uploads/2018/03/Uurimist%C3%B6%C3%B6de-kokkuv%C3%B5tted-2017.pdf#page=35)
  distinguishes Rahvamaja and Kasemäe streets. The 1978 school symbol, the
  parcel and the 1996 photograph identify the old complex. Its disappearance
  is bracketed by the 1996 and 2012 imagery. EHR 108004411 gives first use
  in 1962 for the newer school at Kasemäe 22.
* **Department store.** [Punane Täht, 19 June 1962, p. 3](https://www.etera.ee/api/oai2/download/104255.pdf#page=3)
  reports the opening. The Koidu 9 marker is a tentative link to the
  registered department store, not an address stated by the newspaper.
* **Jõe 3 and Ehitajate 1b.** Both roofs are visible in 2012 and absent
  in 2022. This agrees with the 2018–2022 change in classified laser returns.
  In both cases the register still described an existing structure.

The laser tables use the checked-in lidar_confirmed.json measurements.
The extraction uses a 1 m grid, class 6 returns over 1.8 m and morphological
closing. Coverage is the share of the candidate mask with a building signal.
Heights are the 90th percentile of positive cell maxima. A survey gap
is distinct from a measured zero. Changes may reflect temporary structures
or classification differences. No field inspection was performed.
