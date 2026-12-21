#!/bin/bash

# Exit immediately if a command exits with a non-zero status
set -e

echo "Deploying AnantYatra Frontend to VPS..."

if [ -z "${SKIP_PULL:-}" ]; then
  echo "Pulling latest changes from Git..."
  git pull origin master
fi

echo "Installing client dependencies..."
cd client
npm install --legacy-peer-deps

echo "Building the frontend..."
npm run build

echo "Copying built files to Nginx web directory..."
sudo rsync -a --delete ./dist/ /var/www/anantyatra.codesagepath.dev/html/

echo "Frontend deployment complete! The live website has been updated."
