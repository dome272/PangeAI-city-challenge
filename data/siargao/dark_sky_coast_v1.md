# Dark-sky, turtle-safe coast (v1)

The redesign moves every bed at least 300 m back from the sea and replants the coast belt. That frees the beaches at
night. This note makes sure the new villages and roads do not light them up again, and marks where sea turtles can
nest.

![Dark-sky coast map](../../docs/siargao_dark_sky_coast_v1.png)

Method and numbers: [`analysis/turtle_coast.py`](../../analysis/turtle_coast.py) (own estimate on open data),
[dark_sky_coast_v1.json](dark_sky_coast_v1.json), [turtle_beaches_v1.geojson](turtle_beaches_v1.geojson),
[dark_sky_in_sight_v1.geojson](dark_sky_in_sight_v1.geojson). PangeAI has no layer for turtles, sand beaches or
artificial light, so none of this is a scored PangeAI number. The one PangeAI check is `read_sites cc3c14b690163246`.

## What is known about turtles on Siargao

- The island's protected area management plan lists hawksbill (*Eretmochelys imbricata*), green (*Chelonia mydas*)
  and olive ridley (*Lepidochelys olivacea*) turtles in its waters, with leatherback and loggerhead also listed, and
  names beach forest as habitat for the green turtle (SIPLAS Management Plan CY 2021-2030, SIPLAS protected area office, pp. 28, 38, 48;
  [Ramsar copy](https://rsistest.ramsar.org/RISapp/files/57292175/documents/PH2553_mgt230606.pdf)).
- **One recorded nest**: a hawksbill laid eggs in mid-January 2023 on the islet of Sitio Paasaw, Barangay Santa Fe,
  General Luna. The eggs hatched after 72 days and 132 hatchlings were released on 29 March 2023. The municipal
  environment officer called the islet a natural nesting habitat of hawksbills
  ([Philippine News Agency, 30 March 2023](https://www.pna.gov.ph/articles/1198572)).
  The article gives no coordinates, so Paasaw is **not drawn** on the map or in the twin.
- No published map of nesting beaches on the main island was found. The national marine turtle study attached to the
  Philippines' 2024 report under the CMS marine turtle memorandum (DENR-BMB 2018, tagging and field data 1986 to 2015;
  [PDF](https://iosea-turtles.cms.int/sites/default/files/document/IOSEA_Turtles_NR_Philippines_2024_attachment_3.1.2-1.pdf))
  names no Surigao del Norte site in its text; its appendix tables could not be read.

So the plan does **not** claim nesting sites. It treats every open sand beach as a place where a turtle could nest,
and protects all of them the same way.

## Open sand beaches: the precautionary nesting zone

| | Value | Source |
|---|---|---|
| Open sand beaches on Siargao | 64 stretches, 46.3 km, 95.1 ha | own estimate: Sentinel-2 true colour, 10 August 2019 (`find_scenes 9ff371b1202970ca`, `0d8993bc7c2ebf17`), ESA WorldCover 2021 |
| Where | mostly the open Pacific shore: the east coast from the north tip to General Luna and the south coast to Dapa | own estimate |
| Elevation of the beach footprint | mean 2.3 m, 90% below 9 m | `read_sites cc3c14b690163246` |
| In PangeAI's coastal flood zone (2100, worst case) | 80% of the footprint | `read_sites cc3c14b690163246` |
| Inside a protected area | yes, distance 0 km | `read_sites cc3c14b690163246` |

How the beaches were found: a pixel is sand when it is bright and sand-coloured in the 2019 image, lies within 50 m of
open sea and 40 m of land, and is not built-up; patches closer than 150 m are joined, and stretches under 50 m and
on other islands are dropped. WorldCover alone does not work: PangeAI reads 61% of the beach footprint as water and
29% as tree cover (`read_sites cc3c14b690163246`).

Most beaches lie on the seaward edge of the 300 m coast belt, which the plan measured from PangeAI's coastline. The
belt rules (no beds, replanting) and the lighting rules below both apply to them.

## Who can see a light from the beach

The guidance this plan follows says a light is likely to affect turtles when it can be seen from the nesting beach,
and that effects have been seen from lights up to 18 km away (National Light Pollution Guidelines for Wildlife,
Commonwealth of Australia 2019, Appendix F, pp. 48 and 51, tabled under the CMS marine turtle memorandum as
[CMS/IOSEA/MOS8/Doc.11.1](https://saiga.cms.int/sites/default/files/document/cms_iosea_mos8_doc.11.1_light-pollution-guidelines_e.pdf)).
So the script tests a straight line from a turtle's eye (0.5 m above a beach point) to a light 4 m above each planned
point, on the Copernicus GLO-30 surface model, where trees block the view. Earth curvature is included.

| Village | Points a beach can see | Nearest such beach |
|---|---|---|
| V01 | 0% | none in sight |
| V02 | 14.9% | 15.5 km |
| V03 | 2.7% | 12.8 km |
| V04 | 32.0% | 2.2 km |
| V05 | 0% | none in sight |
| V06 | 0% | none in sight |
| V07 | 23.1% | 2.7 km |
| V08 | 0% | none in sight |
| V09 | 62.2% | 1.7 km |
| All village points | 6.7% | |

Island spine (primary and secondary roads, 147.2 km): **48.0 km** can be seen from a beach, almost all of it along the
coast.

## Lighting rules

1. **Coast belt and beaches: no fixed outdoor lights.** Day-use places close at dusk, boardwalks are marked with unlit reflectors, and anyone on the beach at night uses a red or amber torch. The only exception are the four solar docks for the electric bancas ([electric_bancas_v1.md](electric_bancas_v1.md)): their lights follow rule 2 and switch off when nobody is at the dock.
2. **Anything a beach can see: amber only.** Long-wavelength amber LEDs above 560 nm with nothing below 560 nm, full cutoff so no light goes above the horizontal, mounted low, the lamp itself hidden from view, and the lowest output that does the job (FWC wildlife lighting criteria: keep it low, keep it long, keep it shielded). On roads this means knee-high bollards or parapet lights on the viaducts, not poles.
3. **Everywhere else: warm, shielded, dimmed.** Light only what needs light, keep it low and shielded, use the lowest intensity, dark non-reflective surfaces, little or no blue, and motion sensors and night dimming (the six design principles of the 2019 guidelines, p. 8).
4. **Windows facing the sea in V04, V07 and V09: tinted glass or blinds after dark**, because indoor light also reaches the beach.
5. **Safety comes first.** On a normal night the walkway lights follow rules 2 and 3. In an alarm they switch to the hazard colour and full brightness as the warning system specifies, and the siren lights come on. Alarm tests run in daylight.

Sources for the fixtures: [FWC Wildlife Lighting Criteria](https://myfwc.com/conservation/you-conserve/lighting/criteria/)
(Florida Fish and Wildlife Conservation Commission, read 2026-12-06) and the 2019 guidelines above. Amber versus white:
the guidelines report that white LEDs generally contain short-wavelength blue light, to which most wildlife is sensitive
(p. 6), and that turtles nest in higher numbers in the shadowed parts of lit beaches (p. 50). The replanted beach forest
in the belt adds that shade.

## Rules for the beaches themselves

- No new hard structures on the sand. With 80% of the beach footprint in the 2100 coastal flood zone, the sand has to
  be able to move inland, and the empty 300 m belt gives it room.
- No vehicles on the sand, and no sand mining.
- The rules hold all year. The only local record is one hawksbill nest laid in January, which is not enough to set a
  season.
- Volunteer beach patrols record nests and hatchling releases with the municipal environment offices, so the
  precautionary zone can later be narrowed to real nesting beaches.

## Limits

- The beaches come from a single cloud-free image of 2019. Sand under trees or under cloud is missed, and a few bright
  roofs or boats on the shore may be counted as sand.
- Not every sand beach is a nesting beach, and nesting may also happen on beaches this method misses, such as the
  offshore islets. Paasaw is one of them.
- The sight lines use a surface model: trees block the view. If coastal trees are cut, more lights come into view. In
  today's forest the lamp is placed 4 m above the treetop, which counts more village points in sight than a cleared
  village would show.
- Sky glow (light scattered by the air) is not modelled. Rules 3 and 4 are there for it.
