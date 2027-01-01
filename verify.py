"""Independent review of the archived browser states. Python 3.10+, stdlib."""
import json, hashlib, sys, pathlib, itertools
P=pathlib.Path(__file__).resolve().parent
read=lambda s:json.loads((P/s).read_bytes())
versions=['0.8.0','0.9.0','1.0.0','1.1.0']
routes=[[2,1,3,0,2,3,1,0],[3,0,1,2,0,3,2,1],[1,3,2,0,1,2,0,3]]
def scores(route):
    for order in itertools.product([0,1],repeat=7):
        queue=list(range(8));wait=[0]*8;levers=[0,0,0];cost=0
        for choice in (*order,0):
            if len(queue)>1:
                left=queue[1-choice];wait[left]+=1
                if wait[left]>1:cost+=40
            branch,terminal=divmod(route[queue.pop(choice)],2)
            for i,target in [(0,branch),(1+branch,terminal)]:
                if levers[i]!=target:levers[i]=target;cost+=12
        yield 800-cost
def trace(run):
    revision=shift=changes=late=errors=0
    ptr=[0,0,0];queue=list(range(8));wait=[0]*8;arrived=[];chosen=None;locked=False;votes=set()
    def view():
        return dict(rev=revision,shift=shift,count=len(arrived),ids=list(arrived),points=100*len(arrived)-12*changes-40*late-25*errors,route=ptr[0]*2+ptr[1+ptr[0]],ptr=''.join(map(str,ptr)),chosen=chosen,locked=locked,throws=changes,late=late,errors=errors)
    history=[view()]
    for e in run['events']:
        who,action,arg=e['role'],e['action'],e['arg']
        assert e['before']==dict(view(),role=who)
        if action=='choose':
            assert who=='A' and chosen is None and arg in queue[:2];chosen=arg
        elif action=='flip':
            assert who=='B' and not locked and arg in [0,1,2];ptr[arg]^=1;changes+=1
        elif action=='lock':
            assert who=='B' and not locked and chosen is not None;locked=True
        elif action=='back':
            assert who=='A' and locked;locked=False
        elif action=='go':
            assert who=='A' and locked and chosen in queue[:2];locked=False
            if view()['route']!=routes[shift][chosen]:errors+=1
            else:
                for t in queue[:2]:
                    if t!=chosen:
                        wait[t]+=1;late+=int(wait[t]>1)
                queue.remove(chosen);arrived.append(chosen);chosen=None
        else:
            assert action=='again' and not queue and who in ['A','B'] and who not in votes
            votes.add(who)
            if len(votes)==2:
                shift+=1;votes.clear();ptr=[0]*3;arrived=[];queue=list(range(8));wait=[0]*8;changes=late=errors=0
        revision+=1
        assert e['after']==dict(view(),role=who)
        history.append(view())
    assert len(run['sync'])==81 and revision==116 and shift==2 and sorted(arrived)==list(range(8))
    for v in run['sync']:
        h=history[v['a']['rev']]
        assert v['a']==dict(h,role='A') and v['b']==dict(h,role='B')
    assert len([h for h in history if h['count']==8 and h['locked'] is False])>=3
    assert [next(h['points']for h in history if h['shift']==x and h['count']==8) for x in range(3)]==[643,644,656]
    assert run['outside']==0 and not run['errors']
def check():
    assert not sys.flags.optimize,'Run without -O'
    hashes={}
    for line in (P/'SHA256.txt').read_text().splitlines():
        h,name=line.split('  ',1)
        assert name not in hashes and (P/name).resolve().is_relative_to(P) and hashlib.sha256((P/name).read_bytes()).hexdigest()==h
        hashes[name]=h
    entries=[json.loads(l) for l in (P/'issues.jsonl').read_text('utf8').splitlines()]
    assert [d['id'] for d in entries]==[f'NP-{i:02}' for i in range(1,7)]
    for row in entries:
        assert all(k in hashes for k in row['files']) and row['scenario'] and row['steps'] and row['expected'] and row['actual'] and row['retest']
    for i,v in enumerate(versions):
        doc=read('checks/'+v+'/observations.json')
        assert doc['version']==v and not doc['external'] and not doc['errors']
        c={row['id']:row for row in doc['cases']}
        assert len(c)==7 and not c['third']['seat'] and '两席' in c['third']['warning']
        p=c['during-poll'];obs=p['trials']
        assert p['delay_ms']==560 and len(obs)==p['clicks']==4
        assert p['blocked']==sum(a['before']==a['rev'] for a in obs)==(4 if i==0 else 0)
        assert p['sent']==sum(a['rev']-a['before'] for a in obs)==4-p['blocked']
        assert [a['taps']for a in obs]==[1,2,3,4] and all(a['points']==-12*a['rev'] for a in obs)
        off=c['offline'];assert off['elapsed_ms']==4370 and off['text']==bool(i) and off['enabled']==(i==0)
        assert off['restored']==[off['rev'],'B',0] and c['reload']['state'][:3]==off['restored']
        assert dict(c['handoff']['a'],role='B')==c['handoff']['b'] and c['handoff']['a']['history']==['N37']
        f=c['replace'];assert f['joined']==f['confirmation']==bool(i)
        if i:assert f['turn']==f['sourceRev'] and ('已补位' in f['log'])==(i>=2)
        views=c['layout']['views'];assert len(views)==8 and all(t['doc']==t['width'] for t in views)
        assert sum(t['labelwrap'] for t in views)==(5 if not i else 0)
        print(v,'missed',p['blocked'],'replacement',f['joined'],'wrap',sum(t['labelwrap'] for t in views))
    maxima=[max(scores(t)) for t in routes];assert maxima==[668,644,656]
    for v in versions[-2:]:
        group=read('checks/'+v+'/three-shifts.json')
        assert group['version']==v;trace(group)
        assert [x['score']for x in group['plan']]==maxima
        for i,m in enumerate(group['medals']):
            assert m['shift']==i and m['points']==[643,644,656][i]
            assert m['award']==m['awardB']==('金牌调度'if v=='1.1.0' and i in (1,2) else '平安交班')
    print('PASS 6 issues / 4 builds / 32 view checks / 384 orders / 232 actions / 162 paired states / 48 arrivals')
    log=read('mobile-run.json')
    assert not log['external'] and not log['errors']
    assert [(r['width'],r['height']) for r in log['rows']]==[(320,568),(390,844),(412,915),(844,390)]
    for r in log['rows']:
        assert r['scores']==maxima and r['taps']==121 and r['maxOverflow']==0
        assert r['first']==dict(rev=4,shift=0,chosen=None,locked=False,points=88,count=1,route=3,errors=0)
        assert r['blocked']==dict(rev=3,shift=0,chosen=0,locked=False,points=-25,count=0,route=1,errors=1)
        assert len(r['arrivals'])==24
        for k in range(3):
            group=r['arrivals'][8*k:8*k+8];assert sorted(a['train']for a in group)==list(range(8))
            ptr=[0,0,0];q=list(range(8));wait=[0]*8;score=0
            for a in group:
                i=a['train'];assert a['shift']==k and i in q[:2]
                score+=100
                if len(q)>1:
                    left=q[1-q.index(i)];wait[left]+=1
                    if wait[left]>1:score-=40
                q.remove(i)
                goal=routes[k][i];assert a['route']==goal+1
                for key,value in [(0,goal//2),(1+goal//2,goal%2)]:
                    if ptr[key]!=value:score-=12;ptr[key]=value
                assert a['score']==score
            assert score==maxima[k]
    history=[json.loads(l) for l in (P/'history.jsonl').read_text('utf8').splitlines()]
    assert [h['version']for h in history]==versions
    for h in history:
        assert all(k in hashes for k in h['evidence'])
        for src,digest in h['source_sha256'].items():assert hashes[h['version']+'/'+src]==digest
    print('PASS 4 mobile views / 96 arrivals / 3 attainable medals / 4 source snapshots')
if __name__=='__main__':check()
