#!/usr/bin/env bash
set -euo pipefail

echo "[ZestFlow 3.0] Installing postgresql-client..."
sudo apt-get update -qq
sudo apt-get install -y --no-install-recommends postgresql-client
sudo rm -rf /var/lib/apt/lists/*

echo "[ZestFlow 3.0] Creating backend virtual environment..."
python3 -m venv backend/.venv
backend/.venv/bin/python -m pip install --upgrade pip
backend/.venv/bin/pip install -r backend/requirements.txt

echo "[ZestFlow 3.0] Codespaces setup complete."
