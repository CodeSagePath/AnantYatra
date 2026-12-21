#!/bin/bash
# docker-valhalla.sh - Helper script for Valhalla Routing Engine

CONTAINER_NAME="valhalla_routing"
VALHALLA_DATA="${VALHALLA_DATA:-$HOME/valhalla-data/current}"
[ -e "$VALHALLA_DATA" ] || VALHALLA_DATA="$(pwd)/custom_files"

echo "======================================"
echo "Valhalla Docker Manager"
echo "======================================"
echo "1) Start Valhalla (Port 5005)"
echo "2) Stop Valhalla"
echo "3) View Valhalla Logs"
echo "4) Recreate Container (Apply new limits)"
echo "5) Exit"
echo "======================================"
read -p "Select an option [1-5]: " option

patch_valhalla_json() {
  echo "Patching valhalla.json service limits..."
  python3 - <<'PY'
import glob, json

# Metres. Long enough for any real road trip in South Asia, short enough to protect a 2-core server.
LIMITS = {
    'auto':          {'max_distance': 5_000_000, 'max_locations': 25},
    'truck':         {'max_distance': 5_000_000, 'max_locations': 25},
    'motorcycle':    {'max_distance': 5_000_000, 'max_locations': 25},
    'motor_scooter': {'max_distance': 1_500_000, 'max_locations': 25},
    'bicycle':       {'max_distance':   500_000, 'max_locations': 25},
    'pedestrian':    {'max_distance':   100_000, 'max_locations': 25},
}

for path in glob.glob('**/valhalla.json', recursive=True):
    with open(path) as f:
        config = json.load(f)
    limits = config.setdefault('service_limits', {})
    for mode, values in LIMITS.items():
        limits.setdefault(mode, {}).update(values)
    if isinstance(limits.get('centroid'), dict):
        limits['centroid']['max_locations'] = 25
    with open(path, 'w') as f:
        json.dump(config, f, indent=2)
    print('Patched', path)
PY
}

case $option in
  1)
    patch_valhalla_json
    echo "Checking for existing container..."
    if [ "$(docker ps -aq -f name=$CONTAINER_NAME)" ]; then
        echo "Starting existing container..."
        docker start $CONTAINER_NAME
    else
        echo "Spinning up new Valhalla container..."
        docker run -d --name $CONTAINER_NAME \
            -p 127.0.0.1:5005:8002 \
            --cpus=1 --memory=3g --memory-swap=3g \
            --restart unless-stopped \
            -e server_threads=1 \
            -v "$VALHALLA_DATA:/custom_files" \
            ghcr.io/gis-ops/docker-valhalla/valhalla:latest
    fi
    echo "Valhalla should now be accessible on http://localhost:5005"
    ;;
  2)
    echo "Stopping Valhalla..."
    docker stop $CONTAINER_NAME
    ;;
  3)
    echo "Following logs... (Press Ctrl+C to exit)"
    docker logs -f $CONTAINER_NAME
    ;;
  4)
    patch_valhalla_json
    echo "Recreating Valhalla container to apply new limits..."
    docker rm -f $CONTAINER_NAME 2>/dev/null || true
    echo "Spinning up new Valhalla container..."
    docker run -d --name $CONTAINER_NAME \
        -p 127.0.0.1:5005:8002 \
        --cpus=1 --memory=3g --memory-swap=3g \
        --restart unless-stopped \
        -e server_threads=1 \
        -v "$VALHALLA_DATA:/custom_files" \
        ghcr.io/gis-ops/docker-valhalla/valhalla:latest
    echo "Valhalla should now be accessible on http://localhost:5005"
    ;;
  5)
    exit 0
    ;;
  *)
    echo "Invalid option."
    exit 1
    ;;
esac
