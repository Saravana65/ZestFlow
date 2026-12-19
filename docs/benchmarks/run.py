"""Paired routing and simulation trials; imports the existing engine unchanged."""
from lab import OUT, asyncio
from datetime import datetime, timedelta
from statistics import mean, median
from time import perf_counter_ns as clock
import json, platform, random, sys, math, tracemalloc
from config import IST_TZ
from core.phase10_benchmarks import build_grid_road_graph
from core.graph_search import dijkstra, a_star, greedy_best_first_search
from core.scheduling_benchmark import ROUTE_DEFAULT
from core.cost_model import calculate_simulated_delivery_cost_inr as cost
from core.review_benchmark import _make_synthetic_review, AspectSentimentAnalyzer, calculate_live_pulse, LivePulseConfig
from core.heuristics import classify_simulation_dish_defaults
from core.catalogue import catalogue_service
from sim.state_machine import SimulationEngine

T = datetime(2026,12,12,12,0,tzinfo=IST_TZ)
sizes = [1,3,4,10,25,50,100]
seed = 1901
def save(name,data):
    (OUT/(name+'.json')).write_text(json.dumps(data,indent=1,default=str,allow_nan=False))

def routing():
    grid,src,dst=build_grid_road_graph(12)
    algs=[('Dijkstra',dijkstra),('A*',a_star),('GBFS',greedy_best_first_search)]
    rng=random.Random(seed)
    routes=[(src,dst)]+[(f'N_{rng.randrange(6)}_{rng.randrange(6)}',f'N_{rng.randrange(6,12)}_{rng.randrange(6,12)}') for _ in range(99)]
    rows=[]
    engine=SimulationEngine(time_scale=60,demo_mode=False)
    for _,fn in algs:
        for a,b in routes:fn(grid,a,b)
    for n in sizes:
        mode=engine.dispatcher.select_algorithm(n).value
        for rep in range(9):
            for name,fn in algs[rep%3:]+algs[:rep%3]:
                t=clock()
                results=[fn(grid,a,b) for a,b in routes[:n]]
                ms=(clock()-t)/1e6
                if rep==0:
                    save(f'paths_{n}_{name.replace("*","star")}',[
                        dict(src=a,goal=b,nodes=r.nodes_explored,found=r.path_found,distance_m=r.total_distance_meters,cost_min=r.total_cost_mins)
                        for (a,b),r in zip(routes,results)])
                rows.append(dict(n=n,rep=rep,algorithm=name,dispatch=mode,ms=ms,
                  nodes=sum(r.nodes_explored for r in results),success=sum(r.path_found for r in results),
                  distance_m=sum(r.total_distance_meters for r in results),cost_min=sum(r.total_cost_mins for r in results)))
    save('routing',rows)

def pulse():
    sentiment=AspectSentimentAnalyzer()
    rows=[]
    for case,old,new in [('Decline',5,1),('Recovery',1,5),('Stable',4,4)]:
        for count in [0,1,2,4,8]:
            pairs=[(h,old) for h in range(60,132,6)]+[(h,old) for h in [12,24,36,48]]+[(i/2,new) for i in range(count)]
            records=[_make_synthetic_review(i,r,'Fresh' if r>=4 else 'Cold',h,T,sentiment) for i,(h,r) in enumerate(pairs)]
            def score(window):
                return calculate_live_pulse(records=records,restaurant_id='mehfil_biryani',restaurant_name='Mehfil Biryani',
                    restaurant_branch_id='mehfil_biryani@17.516,78.627',sim_eval_time=T,food_item='Chicken Dum Biryani',
                    config=LivePulseConfig(window_hours=window,half_life_hours=6))
            r=score(48)
            rows.append(dict(case=case,new=count,synthetic=True,age_hours_rating=pairs,mean=mean(v for _,v in pairs),
                recent=r.unweighted_recent_avg,decay=score(168).live_pulse_score,pulse=r.live_pulse_score,
                eligible=r.eligible_count,confidence=r.confidence))
    # Window edge stress test: older reviews just outside the 48h cutoff.
    pairs=[(49,5)]*20+[(47,1)]*4
    records=[_make_synthetic_review(i,r,'Fresh' if r==5 else 'Cold',h,T,sentiment) for i,(h,r) in enumerate(pairs)]
    r=score(48)
    rows.append(dict(case='Boundary',new=4,synthetic=True,age_hours_rating=pairs,mean=mean(v for _,v in pairs),
        recent=r.unweighted_recent_avg,decay=score(168).live_pulse_score,pulse=r.live_pulse_score,
        eligible=r.eligible_count,confidence=r.confidence))
    save('pulse',rows)

def engine():
    e=SimulationEngine(time_scale=60,demo_mode=False)
    e.sim_clock=T
    return e

def args(dish='Chicken Dum Biryani',schedule=False):
    return dict(restaurant='Mehfil Biryani',food_item=dish,location='Hostel Gate 2',
                target_time=T+timedelta(minutes=60) if schedule else None,
                route_coords=[p[:] for p in ROUTE_DEFAULT])

def minutes(t):return (t-T).total_seconds()/60 if t else None

async def trial(case,dishes,schedule=False):
    random.seed(seed)
    e=engine()
    for dish in dishes:await e.create_order(**args(dish,schedule))
    o=next(iter(e.orders.values()))
    initial=o.live_eta_mins
    kot=o.kot_trigger_dt
    trace=[]
    waits={}
    distances={}
    hand=[x.handover_remaining_mins for x in e.orders.values()]
    event=None
    fired=None
    for _ in range(720):
        now=minutes(e.sim_clock)
        if o.kot_fired and fired is None:fired=now
        for r in e.riders.values():
            if r.pooled_order_ids:
                distances.setdefault(r.rider_id,sum(r.segment_distances_m)/1000)
                if r.state.value=='RIDER_WAITING_AT_RESTAURANT':
                    waits[r.rider_id]=waits.get(r.rider_id,0)+.25
        if event is None and o.kot_fired and now>= (fired+1):
            before=o.live_eta_mins
            if case=='Traffic':
                r=e.riders[o.rider_id]
                await e.inject_traffic_jam(r.rider_id,r.route_version,r.current_segment_idx,4.0)
            elif case=='Kitchen':
                await e.inject_kitchen_delay(o.order_id,8.0)
            elif case=='Surge':
                for i in range(9):await e.create_order(**args())
            if case!='Waiting' or o.state.value=='RIDER_WAITING_AT_RESTAURANT':
                event=dict(at=now,before=before,after=o.live_eta_mins)
        trace.append([now,o.state.value,o.live_eta_mins,e.active_algorithm.value,o.executed_algorithm])
        if all(x.delivered_dt for x in e.orders.values()):break
        await e.step(real_dt_seconds=.25)
    assert all(x.delivered_dt for x in e.orders.values()),case
    assert all(math.isfinite(t[2]) and t[2]>=0 for t in trace)
    orders=list(e.orders.values())
    trips=[]
    for rid,km in distances.items():
        group=[x for x in orders if x.rider_id==rid]
        if group:
            duration=max(minutes(x.delivered_dt) for x in group)
            trips.append(dict(km=km,duration=duration,students=len(group),wait=waits.get(rid,0),inr=cost(km,duration,1,len(group))))
    return dict(case=case,schedule=schedule,target=minutes(o.target_time),kot=minutes(kot),fired=fired,
        initial=initial,event=event,trace=trace,trips=trips,buffer=hand,wait=sum(waits.values()),
        orders=[dict(dish=x.food_item,ready=minutes(x.food_ready_dt),pickup=minutes(x.picked_up_dt),
           delivered=minutes(x.delivered_dt),limit=x.freshness_limit_mins,violation=x.freshness_violated,
           pooled=x.is_pooled,handover_left=x.handover_remaining_mins) for x in orders])

async def simulations():
    hot='Chicken Dum Biryani'
    ice='Ice Cream'
    for name,dishes in [('Pair',[hot]*2),('Triple',[hot]*3),('Mixed',[hot,ice]),('Frozen',[ice,ice])]:
        data=dict(independent=[await trial(name,[d]) for d in dishes],shared=await trial(name,dishes))
        save('pool_'+name,data)
    for c in ['Normal','Traffic','Kitchen','Waiting','Surge']:
        save('eta_'+c,await trial(c,[hot]))
    for c in ['Normal','Kitchen']:
        save('schedule_'+c,await trial(c,[hot],True))

async def performance():
    rows=[]
    for rep in range(3):
      for n in sizes:
        e=engine()
        tracemalloc.start()
        start=clock()
        done=await asyncio.gather(*(e.create_order(**args()) for _ in range(n)),return_exceptions=True)
        elapsed=(clock()-start)/1e6
        peak=tracemalloc.get_traced_memory()[1]
        tracemalloc.stop()
        ticks=[]
        for i in range(20):
            t=clock()
            await e.step(real_dt_seconds=.25)
            ticks.append((clock()-t)/1e6)
        rows.append(dict(rep=rep,n=n,ms=elapsed,peak_bytes=peak,tick_ms=ticks,mode=e.active_algorithm.value,
            errors=[type(x).__name__ for x in done if isinstance(x,Exception)]))
        save('performance',rows)
    samples=[]
    for i in range(30):
        t=clock()
        for j in range(1000):assert catalogue_service.get_restaurant('REST_MEHFIL')
        samples.append((clock()-t)/1e6)
    save('host',dict(python=sys.version,platform=platform.platform(),lookup_ms_per_1000=samples))

if __name__=='__main__':
    routing()
    pulse()
    import hashlib
    checks=[]
    for _ in range(3):
        asyncio.run(simulations())
        checks.append({p.name:hashlib.sha256(p.read_bytes()).hexdigest() for p in sorted(OUT.glob('*.json'))
                       if p.name.startswith(('eta_','pool_','schedule_'))})
    save('repeat',checks)
    asyncio.run(performance())
