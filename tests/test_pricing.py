from services.python.engine import price, cancellation, aggregate
from decimal import Decimal
import pytest

def test_season_occupancy_discount_tax_exact_decimal():
    rules = [
        {'kind': 'season', 'configuration': {'start':'2026-12-01','end':'2027-01-01','multiplier':'1.5'}},
        {'kind': 'occupancy', 'configuration': {'included':2,'extra':'10.00'}},
        {'kind': 'discount', 'configuration': {'percent':'10'}},
        {'kind': 'tax', 'configuration': {'percent':'18'}}]
    result = price('2026-12-01','2026-12-03','100.00',3,rules)
    assert result['subtotal'] == '288.00'
    assert result['tax'] == '51.84'
    assert result['total'] == '339.84'

def test_calendar_nights_not_utc_duration():
    assert len(price('2026-03-07','2026-03-09','10.01',1,[])['lines']) == 2
    assert price('2028-02-28','2028-03-01','0.05',1,[])['total'] == '0.10'

def test_invalid_dates_discount_and_negative_rates():
    with pytest.raises(ValueError): price('2026-02-30','2026-03-02','1',1,[])
    with pytest.raises(ValueError): price('2026-01-01','2026-01-01','1',1,[])
    with pytest.raises(ValueError): price('2026-01-01','2026-01-02','1',1,[{'kind':'discount','configuration':{'percent':101}}])

def test_cancellation_timezone_boundary_and_precision():
    policy={'free_until_hours':48,'fee_percent':'25'}
    assert cancellation('100.01','2026-12-03T12:00:00+05:30','2026-12-01T06:30:00Z',policy)['fee']=='0.00'
    assert cancellation('100.01','2026-12-03T12:00:00+05:30','2026-12-01T06:30:01Z',policy)['fee']=='25.00'
    with pytest.raises(ValueError): cancellation('10','2026-12-03T12:00:00','2026-12-01T00:00:00Z',policy)

def test_ranking_and_destination_aggregation_deterministic():
    data=[{'id':'b','destination':'Udaipur','available':1,'price':'100'}, {'id':'a','destination':'Udaipur','available':2,'price':'120'}]
    result=aggregate(data)
    assert result['properties'][0]['id']=='a'
    assert result['destinations']['Udaipur']=={'properties':2,'available':3}

def test_correctness_benchmark_365_nights():
    result=price('2026-01-01','2027-01-01','123.45',2,[])
    assert len(result['lines'])==365
    assert Decimal(result['total'])==Decimal('123.45')*365
