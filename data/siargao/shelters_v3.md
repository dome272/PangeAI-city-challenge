# Emergency shelters v3: full coverage and sizes

![Master plan v3](../../docs/siargao_master_plan_v3.png)

v2 ([shelters_v2.md](shelters_v2.md)) left about a third of residents more than 1 km from a shelter, mostly in V01.
v3 adds shelters until the gap closes and gives every shelter a size.

## Result

- **25 shelters**: 4 underground in limestone, 3 underground candidate sites, 7 raised at village hubs, 11 raised
  neighbourhood shelters.
- **99.3% of residents within 1 km** of a shelter. Mean distance 0.49 km, farthest 1.15 km.
- **Space for all 108,183 residents**: about 201,010 m2 of usable floor in total (about 20 ha).
- About 27,754 residents are assigned to underground shelters, if all seven rock sites pass their survey.

## How it was done

Script: [analysis/shelters_v3.py](../../analysis/shelters_v3.py). Data: [shelters_v3.json](shelters_v3.json),
[shelters_v3.geojson](shelters_v3.geojson). These are own estimates, not PangeAI numbers.

1. Residents are spread evenly over the 100 m cells of each v1 village (assumption; sites checked by read_sites ec96b4cb49fe466a).
2. Start from the v2 shelters: R1 to R4 and the seven hub shelters. The "possible" spots P1 to P4 are dropped as fixed
   points; two of the new candidate sites land close to P1 and P2 anyway.
3. Add one shelter at a time inside a village, wherever it brings the most uncovered village land within 1 km. Stop when a
   new shelter would add less than 8 ha.
4. Where a near-best spot has only Siargao Limestone within 400 m on the traced geology ([geology_v1.md](geology_v1.md)),
   it is marked as an underground candidate. Otherwise it is a raised shelter.
5. Each resident goes to the nearest shelter. Floor area = residents x 1.86 m2.

Space standard: 20 square feet (1.86 m2) of usable floor per standing or seated person in a hurricane community safe room,
FEMA P-361, 3rd edition (2015), Table B5-2. The figure was confirmed from a secondary source, not from the table itself;
check the table before the film. It allows nothing extra for beds or wheelchairs (the same table asks for more), and
visitors are not counted.

## Shelter list

| Shelter | Kind | Serves | Residents | Usable floor m2 | Farthest resident km |
|---|---|---|---|---|---|
| R1 | underground in limestone | V05 | 5,049 | 9,380 | 0.96 |
| R2 | underground in limestone | V01 | 4,625 | 8,590 | 0.76 |
| R3 | underground in limestone | V01 | 10,571 | 19,640 | 1.05 |
| R4 | underground in limestone | V01, V06 | 2,563 | 4,760 | 1.06 |
| H-V01 | raised at hub | V01 | 9,730 | 18,080 | 1.0 |
| H-V02 | raised at hub | V02 | 6,033 | 11,210 | 0.88 |
| H-V03 | raised at hub | V03 | 5,205 | 9,670 | 0.92 |
| H-V04 | raised at hub | V04 | 3,847 | 7,150 | 0.9 |
| H-V07 | raised at hub | V03, V07 | 1,546 | 2,870 | 0.93 |
| H-V08 | raised at hub | V08 | 3,085 | 5,730 | 0.82 |
| H-V09 | raised at hub | V09 | 2,612 | 4,850 | 0.99 |
| N01 | raised neighbourhood shelter | V01 | 6,607 | 12,280 | 0.84 |
| N02 | raised neighbourhood shelter | V01 | 7,508 | 13,950 | 1.05 |
| N03 | raised neighbourhood shelter | V01, V06 | 3,649 | 6,780 | 1.13 |
| N04 | raised neighbourhood shelter | V03, V07 | 3,063 | 5,690 | 0.97 |
| N05 | raised neighbourhood shelter | V01 | 4,565 | 8,480 | 0.98 |
| N06 | raised neighbourhood shelter | V01 | 5,766 | 10,710 | 0.99 |
| N07 | raised neighbourhood shelter | V01 | 2,463 | 4,580 | 0.85 |
| N08 | raised neighbourhood shelter | V01 | 4,625 | 8,590 | 0.99 |
| N09 | underground in limestone (candidate) | V01 | 1,802 | 3,350 | 1.09 |
| N10 | raised neighbourhood shelter | V04 | 2,601 | 4,830 | 0.99 |
| N11 | underground in limestone (candidate) | V03 | 1,601 | 2,980 | 0.71 |
| N12 | raised neighbourhood shelter | V02 | 4,121 | 7,660 | 0.91 |
| N13 | underground in limestone (candidate) | V06 | 1,543 | 2,870 | 0.89 |
| N14 | raised neighbourhood shelter | V02 | 3,405 | 6,330 | 1.15 |

## Limits

- All new sites are inside the v1 village polygons, which are outside the landslide, wildfire and coastal flood zones at
  village level. The new points have not been read one by one with PangeAI.
- The largest shelters hold around 10,000 people (about 2 ha of floor). They would be multi-storey halls or several
  linked chambers, and could be split further.
- Underground sites stay a hypothesis until boreholes and a void survey confirm sound rock (sinkhole risk, see v2 note).
- People would not really spread evenly; real house layouts will shift the numbers.
