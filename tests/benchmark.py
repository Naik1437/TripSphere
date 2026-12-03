import sys
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
from services.python.engine import price,aggregate
from time import perf_counter
start=perf_counter()
for _ in range(100):
    result=price('2026-01-01','2027-01-01','123.45',2,[])
assert result['total']=='45059.25'
price_elapsed=perf_counter()-start
rows=[{'id':str(i),'destination':'Synthetic','available':i%5,'price':str(100+i)} for i in range(100)]
start=perf_counter()
for _ in range(1000): result=aggregate(rows)
assert len(result['properties'])==100
print({'pricing_100x365_nights_seconds':round(price_elapsed,4),'ranking_1000x100_properties_seconds':round(perf_counter()-start,4),'correctness':'PASS','note':'Measured CI hardware; no universal latency promise'})
