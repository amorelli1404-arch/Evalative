"""Builds public/zip-centers/<first digit>.json from the Census Bureau's ZCTA gazetteer.

The gazetteer is public domain: https://www.census.gov/geographies/reference-files/time-series/geo/gazetteer-files.html
Usage: python3 scripts/build-zip-centers.py <2025_Gaz_zcta_national.zip>
Each file is {"78701": [30.2713, -97.7426], ...}: the internal point the Bureau gives for the area.
"""
import json
import pathlib
import sys
import zipfile

OUT = pathlib.Path(__file__).resolve().parent.parent / "public" / "zip-centers"


def main(path: str) -> None:
    with zipfile.ZipFile(path) as archive:
        lines = archive.read(archive.namelist()[0]).decode("utf-8").splitlines()
    names = [name.strip() for name in lines[0].split("|")]
    zip_at, lat_at, lng_at = names.index("GEOID"), names.index("INTPTLAT"), names.index("INTPTLONG")
    centers: dict[str, dict[str, list[float]]] = {str(digit): {} for digit in range(10)}
    for line in lines[1:]:
        cells = [cell.strip() for cell in line.split("|")]
        centers[cells[zip_at][0]][cells[zip_at]] = [round(float(cells[lat_at]), 4), round(float(cells[lng_at]), 4)]
    OUT.mkdir(parents=True, exist_ok=True)
    for digit, areas in centers.items():
        (OUT / f"{digit}.json").write_text(json.dumps(areas, separators=(",", ":")) + "\n")


main(sys.argv[1])
