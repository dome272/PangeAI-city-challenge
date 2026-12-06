# Rock under the villages and shelters

![Geology map](../../docs/siargao_geology_v1.png)

## Source and steps

- Geologic map: Figure 1 in Pacle, Arizala, Salisid and Cauba Jr. (2026), "Geologic Influences on Sinkhole Morphometry in
  Siargao Island, Surigao del Norte, Philippines", ISPRS Annals X-5/W4-2025, 353-359,
  [doi:10.5194/isprs-annals-X-5-W4-2025-353-2026](https://doi.org/10.5194/isprs-annals-X-5-W4-2025-353-2026), CC BY 4.0.
- This is **not PangeAI data**. Dominic traced the figure by hand (screen capture at 300%, georeferenced on the figure
  graticule). Files: [geology/siargao_geology_traced.tif](geology/siargao_geology_traced.tif) and
  [.geojson](geology/siargao_geology_traced.geojson). The file notes say: positional error roughly 300 to 500 m, about 83%
  coastline overlap with the PangeAI grid, small Sapao patches inside limestone removed as hatching artefacts, surface
  geology only.
- Overlay: [analysis/geology_overlay.py](../../analysis/geology_overlay.py) resamples the trace (nearest neighbour) onto
  the PangeAI 100 m grid (export_grid 57c7b1a4a9f46a7e). Results: [geology_overlay_v1.json](geology_overlay_v1.json).
  99.3% of grid cells get a unit; 2,147 of today's residents live on cells without one.

All numbers below are own measurements from that overlay. With a 300 to 500 m positional error, treat them as rough.

## The island by rock unit

| Unit | Area | Residents today | In landslide zone | In liquefaction zone | Mean slope |
|---|---|---|---|---|---|
| Siargao Limestone | 193 km2 (52%) | 35,343 | 69% | 98% | 13.8 deg |
| Quaternary Alluvium | 139 km2 (37%) | 56,930 | 25% | 95% | 5.1 deg |
| Dinagat Ophiolite | 40 km2 (11%) | 13,407 | 70% | 94% | 10.7 deg |
| Sapao Formation | 3 km2 (1%) | 356 | 18% | 68% | 9.5 deg |

Two things stand out:

1. **The PangeAI liquefaction map does not follow the rock.** It puts 94 to 98% of the limestone and ophiolite in the
   liquefaction zone, although solid rock does not liquefy. The map is a global 1 km product. Our scored numbers still use
   it, because it is the judges' yardstick, but the real liquefaction risk is likely concentrated on the alluvium.
2. **The safe flat land is the soft land.** Alluvium is flat and mostly outside the landslide zone. Limestone and ophiolite
   are firmer but about 70% landslide zone.

## The plan by rock unit

| Village | Residents | Alluvium | Limestone | Ophiolite |
|---|---|---|---|---|
| V01 | 62,345 | 85% | 15% | 0% |
| V02 | 13,559 | 97% | 3% | |
| V03 | 7,321 | 83% | 17% | |
| V04 | 6,448 | 92% | 8% | |
| V05 | 5,049 | 10% | 85% | 6% |
| V06 | 3,670 | 55% | 45% | |
| V07 | 4,094 | 81% | 19% | |
| V08 | 3,085 | 100% | | |
| V09 | 2,612 | 64% | 36% | |

Assuming people are spread evenly inside each village, about 88,750 of the 108,183 residents (82%) would live on alluvium
and about 19,200 on limestone. So the liquefaction design in
[quake_liquefaction_design_v1.md](quake_liquefaction_design_v1.md) is needed for most homes, and only V05 is mainly on rock.

## Shelters

| Shelter | Unit at the point | Limestone share within 400 m |
|---|---|---|
| R1 (V05) | Siargao Limestone | 100% |
| R2 (V01 north-west) | Siargao Limestone | 62% |
| R3 (V01 west arm) | Siargao Limestone | 100% |
| R4 (V06) | Siargao Limestone | 88% |
| P1 | Siargao Limestone | 84% |
| P2 | Siargao Limestone | 95% |
| P3 | Siargao Limestone | 54% |
| P4 | Siargao Limestone | 55% |

R1 and R3 are robust to the tracing error. R2, P3 and P4 are near a contact with alluvium and could fall on soft ground.
Every raised hub shelter (V01, V02, V03, V04, V07, V08, V09) sits on alluvium, as expected.

## Is there safe rock to build on instead?

Land outside the landslide, wildfire and coastal flood zones and outside the 300 m coast belt:
limestone about 38 km2, alluvium about 46 km2, ophiolite about 6.6 km2. The villages need 14.5 km2.
So a limestone-first village layout looks possible on area alone. It has not been tested for slope, patch size, forest
loss or sinkholes, and it would not change the PangeAI liquefaction count. Open decision.
