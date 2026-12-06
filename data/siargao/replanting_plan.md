# Siargao replanting plan (v1)

Rules decided for the redesign: every resident moves inland to the 9 village sites, nobody lives or stays overnight within 300 m of the coast, and vacated land is replanted.

## Numbers from PangeAI
| Fact | Value | Receipt |
|---|---|---|
| Island area | 36,455 ha | read_sites 2e1d3b3831cd9a65 |
| Green land today | 35,861 ha | check_city a6a427881d498520 |
| Biomass carbon today | 1,678,989 Mg C | check_city a6a427881d498520 |
| Built-up land today (1.17%) | 425 ha | read_sites 2e1d3b3831cd9a65 |
| Bare land today (0.07%) | 24 ha | read_sites 2e1d3b3831cd9a65 |
| Grassland today (2.62%) | 956 ha | read_sites 2e1d3b3831cd9a65 |
| Cropland today (2.00%) | 728 ha | read_sites 2e1d3b3831cd9a65 |
| Village sites v1 | 1,447 ha holding 60,311 Mg C (41.7 Mg C/ha), about 2 ha of it built-up | read_sites e32fc3739effef99, dbbd32207c6b18b8, ec9576c8ba9e6172 |
| Coastal belt (300 m) | 8,533 ha, 53,334 residents and 1,025,014 m2 of building today | read_sites 71e491c14a2ed9b0, 919713829cafba08 |
| Coastal belt land cover | built-up 276 ha, grassland 164 ha, bare 17 ha, mangroves 3,038 ha | read_sites 71e491c14a2ed9b0, 919713829cafba08 |

## The plan
1. **Villages keep 70% of their canopy.** At most 30% of each site is cleared for homes, streets and squares: 434 ha. The planned building footprint is 167 ha (1,674,311 m2, the same as today), so this is generous.
2. **Coast becomes a living buffer.** The 53,334 people in the 300 m belt move inland. Its 276 ha of built-up land, 17 ha of bare land and 164 ha of grassland (457 ha) are replanted as mangrove and beach forest, joining the 3,038 ha of mangrove already there. Surf breaks, boardwalks and day-use stay; beds do not.
3. **Old settlements inland are replanted.** The rest of today's built-up land outside the villages is returned to forest and food forest (coconut, mango, bamboo for building). With step 2, that is 423 ha of built-up land plus 24 ha of bare land: 447 ha.
4. **Cropland (728 ha) stays** for food. Grassland outside the coast belt is left as is in this version.

## Does it beat today's baseline?
| | Loss | Gain | Net |
|---|---|---|---|
| Green land | 434 ha cleared in villages | 447 ha replanted | +13 ha (35,861 to 35,874 ha) |
| Biomass carbon | up to 18,093 Mg C (30% of 60,311) | 18,640 Mg C once 447 ha reaches 41.7 Mg C/ha | about +547 Mg C at maturity |

Steps and assumptions, stated plainly:
- Clearing is assumed to be spread evenly across each site, so 30% of the area removes 30% of its carbon.
- Replanted land is assumed to reach the carbon density that the village sites hold today (41.7 Mg C/ha, from PangeAI biomass). That takes decades, so **carbon is below baseline in the early years** and only breaks even at maturity.
- Cleared village land is counted as not green at all, although gardens and street trees will be. That makes the green figure conservative.
- The coast belt was measured again on 2026-12-06 from the real shoreline (file: coastal_belt_300m_v2.geojson, shapes ref 420a221c37c499c5, built by analysis/twin/s15_coast_belt.py, sums in coastal_belt_300m_v2.json). The shoreline is the landward edge of tidal mangrove, so the belt holds all tidal mangrove inside the boundary plus the land within 300 m of it. The first outline (coastal_belt_300m.geojson, read_sites 4cc0f548470769ef: 5,049 ha, 36,164 residents, 770,376 m2 of building) was a simplified ring that cut across headlands, General Luna among them, and so counted too few people. The belt totals are our own sums of PangeAI readings over 10 tiles. The green and carbon balance does not change, because the 447 ha is island-wide built-up and bare land.
- The farm, building yard, wetland and coast lighting layers were sited against the first outline and have not been checked against the new one.
- Margins are thin. Converting part of the 956 ha of grassland to forest would widen them; it is not counted here.

## Cross-check against the 3D twin (added 2026-12-06)
The 447 ha above counts vacated built-up and bare land only. The twin draws the plan on the 10 m land cover
([analysis/twin/s05_plan_basemap.py](../../analysis/twin/s05_plan_basemap.py), see [analysis/twin/README.md](../../analysis/twin/README.md)):
205.5 ha back to forest inland and 282.0 ha replanted in the 300 m coast belt. The coast figure is larger because it also
includes belt grassland, which this plan left out as uncounted upside. The twin keeps 72 to 78 percent canopy in each village
as drawn, against the 70 percent rule here. The green and carbon balance in this document still uses the 447 ha.
