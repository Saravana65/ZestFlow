"""Read-only check of the original USB HTTPS staging listener."""
from pathlib import Path
import ssl,httpx,json,time
d=Path(__file__).resolve().parent
ctx=ssl.create_default_context(cafile=str(d.parents[1]/'frontend-mobile/plugins/usb_ca.pem'))
rows=[]
with httpx.Client(base_url='https://localhost:8443',verify=ctx,trust_env=False) as client:
    for path in ['/health','/restaurants','/orders','/v1/customer/orders']:
        start=time.perf_counter()
        r=client.get(path)
        rows.append(dict(path=path,status=r.status_code,ms=1000*(time.perf_counter()-start)))
print(rows)
assert [r['status'] for r in rows]==[200,200,403,401]
(d/'staging.json').write_text(json.dumps(rows,indent=1))
