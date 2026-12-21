import json
import sys
from pathlib import Path

LIMITS = {
    'auto':          {'max_distance': 5_000_000, 'max_locations': 25},
    'truck':         {'max_distance': 5_000_000, 'max_locations': 25},
    'motorcycle':    {'max_distance': 5_000_000, 'max_locations': 25},
    'motor_scooter': {'max_distance': 1_500_000, 'max_locations': 25},
    'bicycle':       {'max_distance':   500_000, 'max_locations': 25},
    'pedestrian':    {'max_distance':   100_000, 'max_locations': 25},
}


def patch(config: dict) -> dict:
    limits = config.setdefault('service_limits', {})
    for mode, values in LIMITS.items():
        limits.setdefault(mode, {}).update(values)
    if isinstance(limits.get('centroid'), dict):
        limits['centroid']['max_locations'] = 25
    config.setdefault('mjolnir', {})['concurrency'] = 1
    return config


def main(folder: str) -> None:
    path = Path(folder).expanduser() / 'valhalla.json'
    path.write_text(json.dumps(patch(json.loads(path.read_text())), indent=2))
    print('Patched', path)


if __name__ == '__main__':
    main(sys.argv[1] if len(sys.argv) > 1 else '.')

