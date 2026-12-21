"""Build a compact, versioned base-odds manifest from verified official egg configurations.
Only exact matched market eggs and finite, strictly positive percentage lists summing to 100.
Excludes raw game configuration, artwork, unknown weights, modifiers and luck boosts.
"""
from __future__ import annotations
import argparse,datetime,json
from collections import Counter
from decimal import Decimal
from pathlib import Path
from .publish_item_images import collect,clean
from .image_candidates import read_json

def build(eggs,market):
    matched=collect({'Egg':eggs}, market)
    index={r['configName']:r for r in eggs['data'] if isinstance(r,dict) and 'configName' in r}
    result=[]
    for r in matched:
        config=index[market[r['key']]['config_id']]['configData']
        pets=config.get('pets')
        if not isinstance(pets,list) or not 1<=len(pets)<=50:continue
        rewards=[]
        for pet in pets:
            if not isinstance(pet,list) or len(pet)!=2 or not clean(pet[0]) or isinstance(pet[1],bool) or not isinstance(pet[1],(int,float,Decimal)):
                rewards=[];break
            d=Decimal(str(pet[1]))
            if not d.is_finite() or d<=0 or d>100:rewards=[];break
            rewards.append({'name':pet[0],'percent':format(d,'f')})
        if not rewards or len({r['name'] for r in rewards})!=len(rewards) or sum(Decimal(x['percent']) for x in rewards)!=100:continue
        result.append({'key':r['key'],'name':r['name'],'rewards':rewards})
    return sorted(result,key=lambda x:(x['name'],x['key']))
def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('--eggs',required=True);p.add_argument('--market',required=True);p.add_argument('--date',required=True);p.add_argument('--out',required=True)
    args=p.parse_args();datetime.date.fromisoformat(args.date)
    raw=Path(args.eggs).read_bytes()
    if len(raw)>25*1024*1024:raise ValueError('Collection too big')
    eggs=json.loads(raw,parse_float=Decimal)
    rows=build(eggs,read_json(args.market))
    if not rows:raise ValueError('No eligible eggs')
    Path(args.out).write_text(json.dumps({'asOf':args.date,'eggs':rows},ensure_ascii=True,separators=(',',':'))+'\n')
    print(len(rows),'eggs')
if __name__=='__main__':main()
