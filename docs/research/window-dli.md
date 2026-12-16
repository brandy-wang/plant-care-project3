# Window direction and distance to daily light (DLI)

Research for issue #8. Question: how should the app estimate a plant's DLI (mol·m⁻²·d⁻¹) from window
direction (8 points), distance from the window, and latitude? Fetched 2026-12-11.

## Recommendation

Estimate a **typical daytime illuminance in foot-candles (fc)** from a direction × distance lookup,
convert it to lux, and pass it with the **day length for the home's latitude and date** to the
existing `dliFromLux`. The only new constant is 1 fc = 10.764 lux (a unit definition); lux → PPFD
stays Thimijan & Heins' ÷54, as already used in `src/lib/model/light.ts`.

    lux       = FC_TABLE[direction][band] × 10.764
    hours     = dayLength(latitude, dayOfYear)          // FAO-56, below
    DLI       = dliFromLux(lux, hours)

**FC_TABLE** (northern hemisphere; `*` = extrapolated or interpolated, not stated by any source):

| Direction | On the sill (< 0.3 m) | ~1 m | ~2–3 m | > 3 m / across the room |
|---|---|---|---|---|
| S | 1500 | 300 | 150 | 75 |
| SE, SW | 670* | 210* | 105* | 55* |
| E, W | 300 | 150 | 75 | 40* |
| NE, NW | 210* | 105* | 55* | 25* |
| N | 150 | 75 | 40* | 20* |

- Un-starred cells are the University of Illinois Extension tiers (low 75, medium 150, bright 300,
  direct 1500 fc), placed by its wording: "directly in front" → sill; "a few feet away" and "up to 5
  feet" → ~1 m; "3–10 feet" → ~2–3 m; south "15–20 feet" → across the room.
- Starred N/E/W cells continue Illinois' own pattern of **halving per distance band** (south goes
  300 → 150 → 75 across its bands). Judgement call.
- Diagonals (SE/SW, NE/NW) are the **geometric mean** of the two neighbouring rows. Neither source
  gives diagonals; this is a judgement call that keeps them strictly between their neighbours.
- **Southern hemisphere** (latitude < 0): swap N↔S, NE↔SE, NW↔SW before the lookup.

**Day length** from FAO-56 (Allen et al. 1998, ch. 3), J = day of year, φ = latitude in radians:

    δ  = 0.409 · sin(2πJ/365 − 1.39)           (eq. 24)
    ωs = arccos(−tan φ · tan δ)                 (eq. 25; clamp the argument to [−1, 1])
    N  = 24/π · ωs                              (eq. 34)

The repo already cites FAO-56 for VPD, so this adds no new source family.

**Worked values** (DLI, mol·m⁻²·d⁻¹), Boston 42.4° N: 8.9 h on 21 Dec, 12 h at equinox, 15.1 h on 21 Jun.

| Direction | Sill (Dec / Eq / Jun) | ~1 m | ~2–3 m | > 3 m |
|---|---|---|---|---|
| S | 9.8 / 12.9 / 16.4 | 2.0 / 2.6 / 3.3 | 1.0 / 1.3 / 1.6 | 0.5 / 0.6 / 0.8 |
| E, W | 2.0 / 2.6 / 3.3 | 1.0 / 1.3 / 1.6 | 0.5 / 0.6 / 0.8 | 0.2 / 0.3 / 0.4 |
| N | 1.0 / 1.3 / 1.6 | 0.5 / 0.6 / 0.8 | 0.2 / 0.3 / 0.4 | 0.1 / 0.2 / 0.2 |

**Phone lux override: yes, and prefer it.** When the user enters a lux reading, skip the table and call
`dliFromLux(reading, hours)`. Ask for a reading around midday on a typical day with the meter facing
the window at leaf height. Note that `dliFromLux` expects the *average* lux over `hours`. If a single
midday reading is used as that average, DLI is overstated. For a sinusoidal day the mean is 2/π ≈ 0.64
of the peak. That is our own derivation, not a cited constant, so treat it as an optional correction.

## Evidence

- **Direction × distance (primary basis).** Illinois Extension is the only source found that gives
  absolute light levels for each window direction at named distances. It ranks S > E/W > N and
  shows light halving with each distance band.
- **Orientation ratios (supporting, conflicting).** Nebraska Extension (Browning 2020) says: "If
  light intensity in a south window is 100%, east and west exposure is about 60% and north exposure
  20%." That ordering matches Illinois, but the ratio is much flatter than Illinois' sill values
  (E/W = 20% of S). Illinois' south "direct" tier includes direct sun, which likely explains the
  gap. We use Nebraska only for the ordering, not for the numbers.
- **Orientation, qualitative.** UMN Extension says an "unobstructed south-facing window will provide
  the highest level of natural light". It pairs high-light plants with S/SW, medium with E/W and
  low with N or a dark corner, and notes overhanging roofs block light. This is consistent with
  the table.
- **Distance falloff.** Nebraska: moving away from the window "cuts light intensity very quickly".
  Daylighting texts agree that daylight factor falls most steeply in the first few metres, but we
  found no openly readable residential profile with clean 1/2/3 m values. The halving-per-band rule
  is therefore taken from the Illinois tiers, not from building-science data.
- **Outdoor context and latitude.** VT Extension (Stallknecht 2025, citing the Faust & Logan 2018
  USDA DLI maps) gives Virginia outdoor DLI of 40–45 in July and 15–20 in December, and says DLI
  "in a residential space could be far lower in most cases". Our window estimates (0.1–16) are
  consistent with that.
- **Anecdotal sanity check (not a source for constants).** Hobbyist meter logs report < 2 in front of
  a west window in early December and 0.69 near a small north window. Both fall within the table's
  range for those positions.

## Assumptions and limits

- **Illinois fc values are read as typical daytime averages.** The page does not say whether they
  are midday or average readings. If they are midday peaks, the table overstates DLI by up to ~1.6×.
- **Latitude and season enter only through day length.** Seasonal changes in sun intensity, and
  winter sun reaching deeper into south rooms (which Illinois notes), are not modelled. Neither are
  cloud cover, trees, eaves, curtains, window size, or glass type. Each can change indoor light by a
  factor of 2 or more.
- **Most cells rest on one extension page plus judgement.** 11 of 20 cells are starred. The table
  is defensible as a citable heuristic, not as a measurement model.
- **Mismatch with `docs/model-science.md`.** Its guide ("< 2 low, 2–6 medium, 6–12 bright indirect,
  > 12 direct sun") has no cited source. Illinois "medium" (150 fc) converts to ~1.3 at 12 h, which
  lands in our "low". Purdue's greenhouse bands (3–6 low, 6–12 medium; seen only in search results,
  not read) sit higher still. Whoever owns the plant-need thresholds should pick and cite one scheme
  that matches this estimator. Do not quietly rescale the table to fit the existing labels.

## Presenting uncertainty to users

- Show a **band, not a number**: for example "Low light (about 0.5–1.5 mol/m²/day)", derived as
  estimate ÷2 to ×2. Keep the point value internal for the watering model.
- State the basis in one line: "Estimated from window direction, distance and day length. A phone
  light reading is more accurate."
- When the band straddles a plant's need, prompt for a lux reading instead of giving a confident
  verdict.

## Sources

- University of Illinois Extension, "Lighting" (Houseplants). https://extension.illinois.edu/houseplants/lighting (fetched 2026-12-11)
- Browning, S. (2020-01-12). "Let There Be Light… for Your Houseplants." Nebraska Extension in
  Lancaster County. https://lancaster.unl.edu/let-there-be-light-your-houseplants (fetched 2026-12-11)
- Weisenhorn, J. & Hoidal, N. "Lighting for indoor plants and starting seeds." University of
  Minnesota Extension. https://extension.umn.edu/planting-and-growing-guides/lighting-indoor-plants (fetched 2026-12-11)
- Stallknecht, E. (2025). "Calculating and Using Daily Light Integral (DLI): An Introductory Guide."
  Virginia Cooperative Extension SPES-720NP. https://www.pubs.ext.vt.edu/content/dam/pubs_ext_vt_edu/spes/spes-720/SPES-720.pdf (fetched 2026-12-11)
- Faust, J.E. & Logan, J. (2018). "Daily Light Integral: A Research Review and High-resolution Maps of
  the United States." HortScience 53(9):1250–1257. *As cited in Stallknecht 2025; not read directly
  (publisher returned 403).*
- Allen, R.G. et al. (1998). FAO Irrigation and Drainage Paper 56, ch. 3 (eqs. 22–25, 34).
  https://www.fao.org/4/x0490e/x0490e07.htm (fetched 2026-12-11)
- Thimijan, R.W. & Heins, R.D. (1983), lux → PPFD factor. Already cited in `docs/model-science.md`.
- Anecdotal only: https://laidbackgardener.blog/2023/12/03/lighting-a-helping-hand-for-our-houseplants-in-winter/ ,
  https://www.houseplantjournal.com/dli-part-2-measuring-dli-at-home/ (fetched 2026-12-11)
