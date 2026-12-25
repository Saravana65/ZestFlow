"""Render the seven figures and editable summary tables from the recorded JSON."""
from pathlib import Path
from statistics import mean, median
import csv, json
import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt

base=Path(__file__).resolve().parent
dest=base/'charts'
dest.mkdir(exist_ok=True)
def read(name):
    return json.loads((base/(name+'.json')).read_text())
def table(name,rows):
    with (base/(name+'.csv')).open('w',newline='') as f:
        writer=csv.DictWriter(f,fieldnames=list(rows[0]))
        writer.writeheader()
        writer.writerows(rows)

navy,green,orange,gray='#142D45','#007E74','#CE4C19','#516478'
plt.rcParams.update({'font.size':14,'text.color':navy,'xtick.color':navy,'ytick.color':gray,
    'axes.spines.top':False,'axes.spines.right':False,'axes.spines.left':False,
    'axes.edgecolor':'#CAD5DD','axes.titleweight':'bold'})
def start(title,sub,n=1):
    fig,axes=plt.subplots(1,n,figsize=(14,7.875))
    fig.subplots_adjust(left=.085,right=.965,bottom=.18,top=.66 if n>1 else .71,wspace=.32)
    fig.text(.06,.92,'ZESTFLOW    /    CAMPUS DELIVERY LAB                                       PHASE 19A     +     SIMULATION',color=green,weight='bold',size=13)
    fig.text(.06,.82,title,size=25,weight='bold')
    fig.text(.06,.76,sub,size=15,color=gray)
    for ax in fig.axes:
        ax.grid(axis='y',color='#DBE3E7',lw=.8)
        ax.set_axisbelow(True)
        ax.tick_params(length=0,pad=9)
    return axes
def end(name,note):
    plt.gcf().text(.06,.055,note,size=12,color=gray)
    plt.savefig(dest/(name+'.png'),dpi=200)
    plt.close()
def bars(ax,labels,series,colors,fmt='%.2f',ceiling=None):
    width=.72/len(series)
    for i,(name,data) in enumerate(series):
        pos=[k+width*(i-(len(series)-1)/2) for k in range(len(data))]
        b=ax.bar(pos,data,width*.92,color=colors[i],label=name)
        ax.bar_label(b,fmt=fmt,padding=4,fontsize=12,color=navy,weight='bold')
    ax.set_xticks(range(len(labels)),labels)
    ax.set_ylim(0,ceiling or max(max(v) for _,v in series)*1.34)
    if len(series)>1:ax.legend(ncol=len(series),frameon=False,loc='upper left',fontsize=12)

algs=['Dijkstra','A*','GBFS']
routes=read('routing')
summary=[]
for n in [1,3,4,10,25,50,100]:
    for alg in algs:
        rows=[x for x in routes if x['algorithm']==alg and x['n']==n]
        r=rows[0]
        assert len(rows)==9 and r['success']==n
        assert all(all(x[k]==r[k] for k in ('nodes','cost_min','distance_m','success')) for x in rows)
        paths=read('paths_'+str(n)+'_'+alg.replace('*','star'))
        assert len(paths)==n and sum(x['nodes'] for x in paths)==r['nodes']
        summary.append(dict(over_8min=sum(x['cost_min']>8 for x in paths),
            over_30min=sum(x['cost_min']>30 for x in paths),n=n,algorithm=alg,median_ms=round(median(x['ms'] for x in rows),3),
            nodes=r['nodes'],km=round(r['distance_m']/1000,3),mean_min=round(r['cost_min']/n,3),
            total_min=round(r['cost_min'],3),found=r['success'],mode=r['dispatch']))
table('algorithm',summary)
axes=start('Greedy search explores fewer nodes but takes longer routes',
    '100 paired queries on a directed 144-node grid. Search time and travel time measure different things.',3)
for ax,key,label,fmt in zip(axes,['median_ms','nodes','mean_min'],['Batch time (ms)','Nodes explored','Travel per route (min)'],['%.1f','%.0f','%.2f']):
    ax.set_title(label,pad=10,size=15)
    bars(ax,algs,[('',[x[key] for x in summary[-3:]])],[ [navy,green,orange] ],fmt)
    ax.tick_params(axis='x',labelsize=12)
end('01-routing','Nine timed runs per batch. All 100 routes succeeded with each algorithm. Host timings include interpreter overhead.')

pools=[]
for name in ['Pair','Triple','Mixed','Frozen']:
    d=read('pool_'+name)
    for mode,group in [('Independent',d['independent']),('Automatic pooling',[d['shared']])]:
        trips=[t for run in group for t in run['trips']]
        orders=[o for run in group for o in run['orders']]
        n=len(orders)
        assert sum(t['students'] for t in trips)==n
        pools.append(dict(scenario=name,mode=mode,n=n,riders=len(trips),km=sum(t['km'] for t in trips),
            inr=sum(t['inr'] for t in trips)/n,minutes=mean(o['delivered'] for o in orders),
            handover=sum(sum(run['buffer']) for run in group)-sum(o['handover_left'] for o in orders),
            students_per_rider=n/len(trips),busy_pct=100*sum(t['duration'] for t in trips)/(len(trips)*max(t['duration'] for t in trips)),
            violations=sum(o['violation'] for o in orders)))
table('pooling',pools)
for name,key,title,sub in [
 ('02-cost','inr','Three shared meals cost less per student','Illustrative delivery cost in INR per student, including the model\'s extra-stop fee.'),
 ('03-utilization','students_per_rider','One rider serves three students on the matched trip','Students per dispatched rider. This measures trip productivity, not a full shift.'),
 ('04-distance','km','A shared gate avoids duplicate travel','Total modeled route kilometres across dispatched riders, excluding approach to pickup.')]:
    ax=start(title,sub)
    bars(ax,['2 biryanis','3 biryanis','Mixed pair*','2 ice creams'],[(pools[i]['mode'],[p[key] for p in pools[i::2]]) for i in range(2)],[navy,green])
    end(name,'* Mixed pair = biryani and ice cream. The pooled ice cream exceeded its freshness limit. This pairing is unsuitable.')
schedules=[read('schedule_'+c) for c in ['Normal','Kitchen']]
ax=start('A kitchen delay pushes the order past the target','Minutes after the requested 13:00 handover. Negative values indicate early delivery.')
ax.axvline(0,color=navy,lw=2)
for y,s in enumerate(schedules[::-1]):
    v=s['orders'][0]['delivered']-s['target']
    ax.barh(y,v,color=orange if v>0 else green,height=.46)
    ax.text(v/2,y,f'{v:+.2f} min',color='white',ha='center',va='center',weight='bold')
ax.set_yticks([0,1],['+8 min','Normal'])
ax.set_xlim(-5,7)
ax.set_ylim(-.65,1.65)
ax.grid(False)
end('05-punctuality','Requested at noon for 13:00. Same order and route in both trials. Timing resolution is 15 simulated seconds.')
ax=start('The ETA changes immediately after a disruption','Remaining minutes for the first order. Events occur one simulated minute after placement.')
for name,color in [('Kitchen',orange),('Traffic',green),('Surge','#7253B5'),('Normal',navy)]:
    x=read('eta_'+name)
    tr=[v for v in x['trace'] if v[0]<=x['orders'][0]['delivered']]
    ax.plot([v[0] for v in tr],[v[2] for v in tr],label=name,lw=3,color=color)
ax.axvline(1,color=gray,ls=':')
ax.set(xlim=(0,20),ylim=(0,22),xlabel='Elapsed simulation minutes')
ax.legend(frameon=False,ncol=2,loc='upper right')
end('06-eta','Kitchen adds 8 minutes. Traffic multiplies the current segment by four. Surge adds nine simultaneous orders.')
ax=start('Live-Pulse reacts to a change in recent reviews','Synthetic ratings out of five. Each case includes four new reviews. The last tests the 48-hour cutoff.')
cases=[r for r in read('pulse') if r['new']==4]
bars(ax,[r['case'] for r in cases],[(label,[r[k] for r in cases]) for k,label in [('mean','Arithmetic'),('decay','Decay over 168 h'),('pulse','48 h Live-Pulse')]],[navy,orange,green],ceiling=6.4)
ax.set_yticks(range(1,6))
end('07-ratings','Both decay series use the existing six-hour half-life. Synthetic demonstration only. No customer feedback was collected.')
