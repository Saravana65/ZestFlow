from __future__ import annotations

import sys
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

BACKEND_DIR = Path(__file__).resolve().parent.parent
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from main import app  # noqa: E402


@pytest.fixture()
def client():
    with TestClient(app) as test_client:
        reset_resp = test_client.post("/simulation/reset")
        assert reset_resp.status_code == 200
        start_resp = test_client.post("/simulation/start")
        assert start_resp.status_code == 200
        yield test_client
        test_client.post("/simulation/reset")
