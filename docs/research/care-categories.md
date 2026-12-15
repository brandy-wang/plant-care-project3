# Care categories: Water, Light, Repot, Fertilize

Research for issue #7 (part of #3). Fetched 2026-12-11. Sources are cited by key, e.g. [S4]. The full list is at the end.

## Recommendation

Use **six care categories**. Each one sets a default for the model's existing `WateringPreference`
(`moist` 0.3 / `average` 0.5 / `dry` 0.8 allowable depletion, `src/lib/model/pot.ts`). Each also suggests a
default `SoilType`, a DLI band, a repot interval and a fertilize interval. Soil stays an owner input.

| # | Category | Watering pref. (depletion) | Default soil | Light: min / target DLI | Repot | Fertilize (active growth) |
|---|---|---|---|---|---|---|
| C1 | Cacti & sun-loving succulents | `dry` (0.8) [S4, S8] | `cactus` [S8] | 1.7 / 4.3–8.6+ [S3, S6] | 3 yr (2–3) [S2] | 12 wk (8–30) [S8] |
| C2 | Drought-tolerant low-light foliage | `dry` (0.8) [S11, S16, S15] | `standard` [S11] | 0.6 / 1.7–4.3 [S1, S3, S11] | 3 yr (2–5) [S2, S15] | 12 wk (4–15) [S11, S15] |
| C3 | Tropical foliage (aroids & co.) | `average` (0.5) [S4, S17, S19] | `standard` | 0.6 / 1.7–4.3 [S1, S3] | 2 yr (1–3) [S2, S7] | 8 wk (4–13) [S5, S19, S1, S6] |
| C4 | Ficus & bright-light trees | `average` (0.5) [S4] | `standard` | 1.7 / 4.3–8.6 [S4, S18, S6] | 2 yr (1–3) [S2, S7] | 6 wk (4–13) [S6, S5, S1] |
| C5 | Ferns | `moist` (0.3) [S4, S9] | `peat` [S9, S10] | 0.9 / 1.7–4.3, no direct sun [S9, S10, S1] | 2 yr (1–3) [S10, S2] | 8 wk, half strength (4–"little") [S6, S10] |
| C6 | Prayer plants & moisture lovers | `moist` (0.3) [S4, S21, S22, S12] | `peat` [S21, S12] | 0.9 / 1.7–4.3, no direct sun [S22, S12, S6] | 2 yr (1–3) [S2] | 6 wk (4–10) [S21, S6, S12] |

How solid is each column:
- **Watering category:** well sourced. One extension table (UNL G837) codes every species M/I/D, and later
  sources agree for most species.
- **DLI:** converted from extension foot-candle bands. No source gives houseplant DLI directly.
- **Repot and fertilize:** extension sources mostly give general rules, not per-category ones, and they
  disagree by about 2–4×. The pick in each cell is a judgement call, explained below.

## 1. Watering: mapping sources onto the model's depletion fraction

UNL G837 [S4] codes every species with one of three watering classes. These map one-to-one onto the model's
three preferences:

| G837 code (verbatim meaning) | Model preference | Plain-language rule for the UI |
|---|---|---|
| **M**: "keep uniformly moist", moist to the touch, not saturated | `moist` → 0.3 | Water as soon as the surface starts to feel dry [S4, S9] |
| **I**: intermediate, let the soil feel dry to the touch before watering | `average` → 0.5 | Water when the top ~2.5 cm (1 in.) is dry; ~1 cm in small pots [S4, S3] |
| **D**: dry out between waterings, soak then let the soil dry completely | `dry` → 0.8 | Let the mix dry completely, then soak; much less in winter [S4, S8] |

**Caveat.** The sources justify *which bucket* each species goes in. They do **not** validate the numbers
0.3 / 0.5 / 0.8, which come from the FAO-56 "p" concept already cited in `docs/model-science.md`. The only
quantitative depth rule found is NCSU's for monstera: let the top ¼–⅓ of the soil dry [S17]. A pot dries
from the top, so ¼–⅓ of the depth dry probably means less than half the available water is used. That
suggests 0.5 may be slightly generous for aroids. Calibrate it with the accuracy logs rather than guess.

## 2. Light: foot-candles → DLI

Extension sources give interior light in foot-candles (ft-c). The conversion below uses the model's own
constant: 1 ft-c = 10.764 lux, so PPFD = ft-c × 10.764 / 54 ≈ **ft-c × 0.20**. Purdue HO-238 gives the same
0.20 factor for sunlight [S14]. Foot-candles are an instantaneous reading, so a **12 h photoperiod** is
assumed: DLI ≈ ft-c × 0.0086.

| Class | Min ft-c [S6] | Preferred ft-c [S6, S1] | → DLI min | → DLI preferred |
|---|---|---|---|---|
| Low | 25 | 75–200 | 0.2 | 0.6–1.7 |
| Medium | 75–100 | 200–500 | 0.6–0.9 | 1.7–4.3 |
| High | 200 | 500–1000 | 1.7 | 4.3–8.6 |
| Very high | 1000 | > 1000 | 8.6 | > 8.6 |

Arizona AZ1025 [S3] uses lower bands: low 25–75, medium 75–150, high 150–1000 ft-c. Read those as
survival/maintenance levels, not "preferred" levels. MSU P1012 [S13] repeats the Arizona table, and its text
contradicts that table. Category targets use the UAEX/Clemson "preferred" band, and the category minimum is
the lower class's preferred floor.

## 3. Repot and fertilize

**Repot.** Clemson HGIC 1458 [S2] gives the rule used here: fast growers "may need repotting annually",
slow growers "every two to three years". UAEX White County [S7] says most houseplants need it only every 3–5
years. For snake plant, a Penn State Master Gardener [S15] says about 5 years ('Hahnii' 3 years). For ferns,
UConn [S10] says "every few years". Repotting is triggered by roots filling the pot [S2, S13], so the interval
should drive a *check* reminder, not a forced repot.

**Fertilize.** Sources agree on feeding only during active growth (spring–summer) and none in winter or low
light [S3, S5, S13]. Some sources give feeds per year. Those are converted to intervals over G2205's
March–September season (~30 weeks) [S5]:

| Source | Rule | ≈ interval in season |
|---|---|---|
| UAEX table [S6] | "Medium": monthly in spring/summer; "High": twice a month; "Low": no winter feeding (no season rate given) | 4 wk / 2 wk / n.a. |
| UNL G2205 [S5] | every two months, March–September | 8–9 wk |
| Clemson 1450 [S1], MSU P1012 [S13] | label rate every 2–3 months | 8–13 wk |
| NCSU pothos [S19] / calathea [S21] | every other month / monthly | 8–9 wk / 4 wk |
| UF ZZ [S11] / peace lily [S12] | low dose 2× / 3× per year | ~15 wk / ~10 wk |
| UMN cacti / other succulents [S8] | 1–2× / 3–4× in late spring–summer, half rate | ~15–30 wk / ~8–10 wk |
| PSU snake plant [S15], UAEX White County [S7] | monthly (half strength) / "monthly feeding is usually adequate" | 4 wk |

## 4. Species → category (30 species)

Each species uses its category's defaults unless the Override column says otherwise. Names follow current
botanical usage, with the synonym printed on most plant labels.

| Common name | Botanical name | Cat. | Override | Evidence |
|---|---|---|---|---|
| Aloe vera | *Aloe vera* (syn. *A. barbadensis*) | C1 | | G837 D, high light [S4]; high [S3]; very high, dry [S6] |
| Jade plant | *Crassula ovata* (syn. *C. argentea*) | C1 | | G837 D [S4]; dry, bright light [S24]; very high, dry [S6] |
| Burro's tail | *Sedum morganianum* | C1 | | G837 D, high light [S4]; high [S3, S1] |
| Pincushion cactus | *Mammillaria* spp. | C1 | | G837 D, high light [S4]; cacti very high, dry [S6] |
| Wax plant | *Hoya carnosa* | C1 | | let the soil dry out [S20]; dry [S6]; high light, can be conditioned to medium [S3] |
| Snake plant | *Dracaena trifasciata* (syn. *Sansevieria trifasciata*) | C2 | soil `cactus` | dry between waterings [S16, S15]; low light [S1, S3]; G837 I–M and UAEX "moist" disagree |
| ZZ plant | *Zamioculcas zamiifolia* | C2 | | dry between waterings, low light, fertilize 2×/yr [S11] |
| Baby rubber plant | *Peperomia obtusifolia* | C2 | | genus dry, low light [S6]; G837 I [S4]; medium [S3] |
| Golden pothos | *Epipremnum aureum* | C3 | | G837 I [S4]; dry between waterings [S19]; low light [S1, S3] |
| Heartleaf philodendron | *Philodendron hederaceum* (syn. *P. scandens*) | C3 | | dry, low light [S6]; genus M [S4]; medium [S3] |
| Monstera | *Monstera deliciosa* | C3 | | top ¼–⅓ dry [S17]; low light [S1]; moist [S6] |
| Arrowhead vine | *Syngonium podophyllum* | C3 | | moist, low light [S6]; medium [S3] |
| Dumb cane | *Dieffenbachia* spp. | C3 | | G837 I [S4]; dry [S6]; medium [S3] |
| Chinese evergreen | *Aglaonema* spp. | C3 | | G837 I, low light [S4]; low [S1, S3] |
| Spider plant | *Chlorophytum comosum* | C3 | | G837 I [S4]; moist but drought tolerant [S23]; medium [S1, S3] |
| Corn plant | *Dracaena fragrans* | C3 | | moist, low light [S6]; medium [S1, S3] |
| Parlor palm | *Chamaedorea elegans* | C3 | | moist, low light [S6]; low [S1, S3] |
| Fiddle-leaf fig | *Ficus lyrata* | C4 | | G837 I, medium–high light [S4]; sensitive to overwatering [S18] |
| Rubber plant | *Ficus elastica* | C4 | | G837 I, high light [S4]; medium [S3] |
| Weeping fig | *Ficus benjamina* | C4 | | G837 D [S4] vs moist [S6]; medium–high light [S4] |
| Umbrella tree | *Schefflera arboricola* / *S. actinophylla* (syn. *Brassaia*) | C4 | water `dry` | G837 D [S4]; dry [S6]; medium [S3] |
| Croton | *Codiaeum variegatum* | C4 | | G837 I, high light [S4]; very high, dry [S6] |
| Boston fern | *Nephrolepis exaltata* 'Bostoniensis' | C5 | | *Nephrolepis* M [S4]; [S9]; moist, medium [S6] |
| Bird's nest fern | *Asplenium nidus* | C5 | | G837 M, low–medium light [S4]; low [S5] |
| Maidenhair fern | *Adiantum* spp. | C5 | | listed as a tropical fern [S9]; G837 M (see errata) [S4] |
| Asparagus fern | *Asparagus setaceus* | C5 | | G837 M [S4]; not a true fern, grown like one [S9]; medium [S3] |
| Calathea / peacock plant | *Goeppertia* spp. (syn. *Calathea*) | C6 | | G837 M [S4]; keep damp, RH > 60 %, monthly feed [S21]; moist [S6] |
| Prayer plant | *Maranta leuconeura* | C6 | | G837 M [S4]; evenly moist, no direct sun [S22] |
| Nerve plant | *Fittonia albivenis* (syn. *F. verschaffeltii*) | C6 | | G837 M, high humidity [S4] |
| Peace lily | *Spathiphyllum* spp. | C6 | | keep moist, bright indirect, 3×/yr feed [S12]; G837 M [S4]; UAEX "dry" is an outlier [S6] |

Check against `src/lib/plants/sample-plants.ts`: pothos (`standard`/`average`), calathea (`peat`/`moist`)
and snake plant (`cactus`/`dry`) all match these categories.

## 5. Gaps and judgement calls

- **Snake plant → `dry`.** G837 says I–M and UAEX says "moist". NCSU, UF (for the similar ZZ plant) and Penn
  State all say to let it dry, and NCSU says to water only every 1–2 months in winter [S16]. Three sources
  against two older tables, so `dry` wins.
- **Peperomia and hoya → `dry`.** The sources split between I and dry. Both have semi-succulent leaves.
  Hoya's high-light listing puts it in C1 rather than C2.
- **Weeping fig and croton stay `average`.** The sources disagree (D vs moist, I vs dry), so the middle
  value is used. Schefflera is the only species override, because both tables say dry.
- **Fertilize picks are the weakest numbers.** Sources span 2–4× for the same plant type. I took the middle
  of each range, leaning longer for slow growers (C1, C2). I chose 6 weeks for C4 rather than C3's 8
  because these plants sit in brighter light and UAEX gives monthly. That reasoning is mine, not a source's.
- **Converted DLI vs `docs/model-science.md`'s indoor guide.** The guide says < 2 low, 2–6 medium, 6–12
  bright indirect. Converted extension bands say < 1.7 low, 1.7–4.3 medium, 4.3–8.6 high, > 8.6 very high.
  The low end roughly agrees, but the guide's "medium" reaches higher. The 12 h photoperiod is an
  assumption, and real windows vary. I did not edit that doc; this is for the team to reconcile.
- **Not houseplant targets.** Purdue's DLI classes (low 3–6, medium 6–12, high 12–18) [S14] are greenhouse
  *production* targets. They are well above the interior maintenance levels above.
- **Season.** Fertilize only in active growth (G2205 uses March–September [S5]). The model's VPD/DLI terms
  slow the predicted drying in winter, but nothing models dormancy.
- **Not modelled.** Humidity: ferns and C6 want > 50–60 % RH [S4, S21], and indoor humidity is hard to raise
  [S9]. Water quality: fluoride burn on calathea, maranta and spider plant [S21, S22, S23].
- **Left out.** Christmas/Thanksgiving cactus (*Schlumbergera*) is a forest cactus: G837 codes it M, and
  UAEX says moist/dry. It fits no category; if added, it would need C6 watering with C4 light. Flowering
  plants (African violet, orchids) are out of scope.
- **Source age and errata.**
  - Clemson 1450/1458 date from 1999, Arizona AZ1025 from 1998, G837 was last revised 2007, and the UAEX
    table is undated (PDF metadata 2013).
  - G837 labels "Boston fern" as *Adiantum* and spells several names oddly. UAEX lists pothos as
    *Rhaphidophora*.
  - [S15] is a Master Gardener article, which is lower trust.
- **Seen only in search snippets, not cited.** MSU Runkle's "foliage plants 6–10 mol/m²/d" and Conover &
  Poole (UF RH-91-7) on light-dependent fertilizer rates. Neither page could be fetched.

## Sources (all fetched 2026-12-11)

- [S1] Clemson HGIC 1450, *Indoor Plants – Cleaning, Fertilizing, Containers & Light Requirements* (1999). https://hgic.clemson.edu/factsheet/indoor-plants
- [S2] Clemson HGIC 1458, *Indoor Plants – Transplanting & Repotting* (1999). https://hgic.clemson.edu/factsheet/indoor-plants-transplanting/
- [S3] Davison, *Indoor Plant Selection and Care*, Univ. of Arizona AZ1025 (1998). https://extension.arizona.edu/publication/indoor-plant-selection-and-care
- [S4] Streich, *Guide to Selecting Houseplants*, UNL NebGuide G837 (rev. 2007). https://extensionpubs.unl.edu/publication/g837/na/html/view
- [S5] Baxendale et al., *Guide to Growing Houseplants*, UNL NebGuide G2205 (2013). https://extensionpubs.unl.edu/publication/g2205/html/view
- [S6] UAEX, *Light and Moisture Requirements for Selected Indoor Plants* (undated). https://www.uaex.uada.edu/yard-garden/home-landscape/docs/Light%20and%20Moisture%20Requirements.pdf
- [S7] Sanders, *Repotting & Fertilizing Houseplants*, UAEX White County (2021, from URL). https://www.uaex.uada.edu/counties/white/news/horticulture/20210428RepottingHouseplants.aspx
- [S8] Brown, *Cacti and succulents*, Univ. of Minnesota Extension (reviewed 2026). https://extension.umn.edu/houseplants/cacti-and-succulents
- [S9] Brown, *Growing tropical ferns indoors*, Univ. of Minnesota Extension (reviewed 2026). https://extension.umn.edu/houseplants/tropical-ferns
- [S10] *Ferns: Indoor Growing*, UConn Home & Garden Education Center (2017). https://homegarden.cahnr.uconn.edu/factsheets/growing-indoor-ferns
- [S11] Henny & Chen, *Florida Foliage House Plant Care: ZZ Plant*, UF/IFAS ENH1219 (2013). https://ask.ifas.ufl.edu/publication/EP480/pdf
- [S12] Henny & Chen, *Florida Foliage House Plant Care: Spathiphyllum*, UF/IFAS ENH1216 (2013, rev. 2019). https://ask.ifas.ufl.edu/publication/EP477/pdf
- [S13] DelPrince (rev.), *Care & Selection of Indoor Plants*, Mississippi State P1012 (~2021). https://extension.msstate.edu/publications/care-selection-indoor-plants
- [S14] Torres & Lopez, *Measuring Daily Light Integral in a Greenhouse*, Purdue HO-238. https://ag.purdue.edu/department/hla/extension/extension-publications-library/ext-pubs/ho-238-w.html
- [S15] Marquesen, *Snake Plant: A Forgiving, Low-Maintenance Houseplant*, Penn State Extension Master Gardener (2026). https://extension.psu.edu/snake-plant-a-forgiving-low-maintenance-houseplant
- [S16] NC State Extension Plant Toolbox, *Dracaena trifasciata*. https://plants.ces.ncsu.edu/plants/all/dracaena-trifasciata/
- [S17] NC State Extension Plant Toolbox, *Monstera deliciosa*. https://plants.ces.ncsu.edu/plants/monstera-deliciosa/
- [S18] NC State Extension Plant Toolbox, *Ficus lyrata*. https://plants.ces.ncsu.edu/plants/ficus-lyrata/
- [S19] NC State Extension Plant Toolbox, *Epipremnum aureum*. https://plants.ces.ncsu.edu/plants/epipremnum-aureum/
- [S20] NC State Extension Plant Toolbox, *Hoya carnosa*. https://plants.ces.ncsu.edu/plants/hoya-carnosa/
- [S21] NC State Extension Plant Toolbox, *Goeppertia roseopicta*. https://plants.ces.ncsu.edu/plants/goeppertia-roseopicta
- [S22] NC State Extension Plant Toolbox, *Maranta leuconeura*. https://plants.ces.ncsu.edu/plants/maranta-leuconeura/
- [S23] NC State Extension Plant Toolbox, *Chlorophytum comosum*. https://plants.ces.ncsu.edu/plants/chlorophytum-comosum/
- [S24] NC State Extension Plant Toolbox, *Crassula ovata*. https://plants.ces.ncsu.edu/plants/crassula-ovata/
