# Fire design for villages that keep their forest (v1)

**Status: own design proposal, with cited outside sources. Nothing here is a PangeAI output. It has not been checked
by a fire engineer and nothing is sized yet.**

## Why this note exists

On PangeAI's numbers the villages are clear of wildfire: every one of the nine village sites has a wildfire zone share
of 0 (read_sites ec96b4cb49fe466a), so residents in the wildfire zone go from 77,927 today (check_city
a6a427881d498520) to 0. That is the number the judges re-run, and it comes from where the villages sit.

It does not prove the villages are fire-safe. The organizers told us the wildfire zone is fixed: the settlement edge of
2020 plus the burns of 2017 to 2024. A fixed zone drawn around the buildings of 2020 cannot see the forest edge that
the plan itself creates. The plan keeps at least 70% of every village site as forest
([replanting_plan.md](replanting_plan.md)), and the homes are light timber and bamboo
([quake_liquefaction_design_v1.md](quake_liquefaction_design_v1.md)). Homes that can burn, standing next to forest, are
a fire question whatever the zone map says. This note is the design answer. It changes no hazard count.

What outside sources say about fire in Philippine forests: people cause most reported forest fires, on purpose
(kaingin, charcoal making) or through carelessness; grasslands, plantations and farmland burn easily and carry fire
into the forest next to them; and in a long drought most forest types can burn, except mangrove and beach forest
(Pogeyed 2001, FAO). So the plan treats fire as something that starts with people and at the grass edge in a dry
spell, not as a crown fire racing through wet lowland forest.

## The rule: harden the home, clean the ground, keep the trees

The clearing a village would need to stand well back from its own forest would break the 70% canopy rule and cost
carbon and Sustainable points. The plan does not do that. It follows the "home ignition zone" idea instead: what
decides whether a home burns is the home itself and the first few metres around it.

| Layer | What the plan asks for | Fits the drawn layout? | Basis |
|---|---|---|---|
| Roof | Metal roof on every home, which is a Class A fire-rated covering. Already the plan's roof for quake and typhoon reasons | Yes, no change | IBHS Wildfire Prepared Home |
| Openings | Roof, eave and under-floor vents covered with 1/8 inch (about 3 mm) metal mesh so embers stay out. Metal gutters and downpipes, kept free of leaves | Yes, detail only | IBHS; Wisconsin DNR |
| Walls | The lowest 6 inches (about 15 cm) of every outer wall is non-combustible. The raft foundation already gives a concrete edge. Above it, timber and bamboo get a non-combustible outer skin (for example fibre-cement board or cement plaster on the bamboo); which one is open | Yes, detail only | IBHS for the 6 inches; the skin is our own proposal |
| 0 to 5 ft (1.5 m) around the home | Nothing that burns: gravel or paving, no mulch, no firewood, no wooden fence touching the house | Yes. The drawn rear yard is 2.0 m deep, so the strip fits inside the lot with no extra clearing | IBHS; Wisconsin DNR |
| 5 to 30 ft (1.5 to 9 m) | "Clean and green": ground litter raked, low branches pruned, no branches within 10 ft (3 m) of a roof. The trees stay, so the canopy count does not change | Yes. Behind the homes this reaches about 7 m into the forest block as a tended strip under standing trees | Wisconsin DNR |
| Beyond 30 ft | The middle of each forest block is left alone, apart from taking out dead wood along the tended strip | Yes | Wisconsin DNR |
| Lanes | Every lane is a 4.5 m wide break in the fuel with homes on it, and the way in for a pump or a tanker. The edge lane just inside each site boundary separates the village from the land outside | Yes, as drawn | Own |
| Terraced rows | Homes in a row stand almost wall to wall, so a house fire can walk along the row. Each party wall needs to be a fire wall, and long rows need a gap. Not designed yet | **Open** | Own |
| Water | The hub cistern of the water loop ([water_loop_v1.md](water_loop_v1.md)) is the obvious fire reserve, but no share of it is set aside for fire and no hydrants are placed | **Open** | Own |

Distances are given in feet because that is how the sources state them; the metric values are our conversion.

## Seeing a fire early

This part is already in the plan ([warning_system_v1.md](warning_system_v1.md)): five smoke cameras on ridge tops,
seven weather stations, and three alert levels for wildfire (yellow after 14 dry days with under 5 mm of rain, orange
when a camera flags smoke, red when a fire is confirmed within 2 km of a village). The sirens have their own wildfire
tone and the walkway lights lead people upwind. Those thresholds are our own and need an expert check, as that note
says.

## Fire outside the villages

- The four day-use coast towers and Sayak Airport stand in PangeAI's wildfire zone (read_sites b9cda6697c1ddf39,
  efdedfc3cbf67cab). Nobody sleeps there. See [README.md](README.md).
- Most of the bamboo grove land is in the wildfire zone and needs its own firebreak plan
  ([building_yards_v1.md](building_yards_v1.md)).
- Open burning (kaingin, charcoal, burning rubbish and crop waste) is the most likely way a fire starts. The plan
  should ban it in and around the villages in the dry alert levels. That is a rule for the municipalities, not
  something we can design.

## What this note does not claim

- It gives no fire-risk number. PangeAI has a wildfire zone, not a fire-behaviour model, and we did not run one.
- It does not change the wildfire count of 0, and it does not argue for firebreaks to change that count.
- The home ignition zone guidance comes from the United States and was written for other forests and other houses.
  It is used here as a starting point, not as proof that it is enough on Siargao.
- No areas, costs or water volumes are sized.

## Sources

- IBHS, "Wildfire Prepared Home: Base vs. Plus Requirements" (checklist, 2026):
  https://wildfireprepared.org/wp-content/uploads/2026-WFPH_OneSheet_Abbreviated_Checklist.pdf
- Wisconsin Department of Natural Resources, "Structure ignition zone":
  https://dnr.wisconsin.gov/topic/forestfire/siz
- Pogeyed, M. L. (2001), "Fire situation in the Philippines", section 3.2.8 in Global Forest Fire Assessment
  1990-2000, FAO Forest Resources Assessment Working Paper 55: https://www.fao.org/4/AD653E/ad653e47.htm
- Lot dimensions as drawn (rear yard 2.0 m, lane 4.5 m): [analysis/twin/s04_villages.py](../../analysis/twin/s04_villages.py).
  The layout is an illustration of the plan, so these are drawing choices, not plan numbers.

All three outside sources were read by machine once; see [source_checks.md](source_checks.md).
