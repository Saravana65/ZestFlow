"""Sample the isolated listeners after lab.py starts."""
from pathlib import Path
from time import perf_counter as now
import json, httpx, ssl
from websockets.sync.client import connect
root=Path(__file__).resolve().parent
samples=[]
with httpx.Client(base_url="http://127.0.0.1:8193",trust_env=False,timeout=20) as c:
    c.post("/v1/customer/session").raise_for_status()
    for i in range(31):
        for endpoint in ['/health','/restaurants','/v1/customer/orders']:
            t=now()
            res=c.get(endpoint)
            if i:samples.append(dict(path=endpoint,ms=(now()-t)*1000,status=res.status_code))
    assert c.get('/orders').status_code==403
    assert c.post('/chaos/traffic',json={}).status_code==403
frames=[]
with connect('ws://127.0.0.1:8194/ws/simulation',origin='http://localhost:5194') as ws:
    for _ in range(31):
        ws.recv(timeout=15)
        frames.append(now())
(root/'api.json').write_text(json.dumps(dict(samples=samples,interval_s=[b-a for a,b in zip(frames,frames[1:])]),indent=1))
