"""Validate the recorded run without contacting services."""
from pathlib import Path
import json, hashlib, struct

base=Path(__file__).resolve().parent
def read(n):
    return json.loads((base/(n+'.json')).read_text())
checks=read('repeat')
assert len(checks)==3 and checks[0]==checks[1]==checks[2]
for name,digest in checks[0].items():
    data=(base/name).read_bytes().replace(b'\r\n',b'\n')
    assert digest in {hashlib.sha256(b).hexdigest() for b in (data,data.replace(b'\n',b'\r\n'))},name
assert len(read('routing'))==7*9*3
for row in read('routing'):
    assert row['success']==row['n']
for name in ('Normal','Waiting','Traffic','Kitchen','Surge'):
    data=read('eta_'+name)
    trace=data['trace']
    assert all(x[2]>=0 for x in trace) and trace[-1][2]==0
    assert all(a[2]!=b[2] or a[2]==0 for a,b in zip(trace,trace[1:]))
    assert data['orders'][0]['delivered'] is not None
for row in read('performance'):
    assert all(e=='CapacityConflictError' for e in row['errors'])
    assert row['n']-len(row['errors'])==min(row['n'],12)
assert all(r['status']==200 for r in read('api')['samples'])
assert [r['status'] for r in read('staging')]==[200,200,403,401]
w=read('web')
assert 'error' not in w and w['schedule'] and w['delivered']
assert len(w['orders'])==3 and all(x[1]==200 for x in w['requests'])
for o in w['orders']:
    events=[x for x in w['events'] if x['order_id']==o['id']]
    if o['scheduled']:
        assert any(x['state']=='SCHEDULED_HOLD' for x in events)
    else:
        assert o['id'] in w['dashboard']
        assert any(x['position'] and x['is_pooled'] for x in events)
for change in w['dashboard'][2:]:
    assert change['status']==200 and change['message'] in change['lines']
figures=list((base/'charts').glob('*.png'))
assert len(figures)==7
for f in figures:
    assert struct.unpack('>II',f.read_bytes()[16:24])==(2800,1575)
print('Recorded evidence passed all checks.')
