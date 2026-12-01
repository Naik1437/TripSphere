from services.python.engine import aggregate
from fastapi.testclient import TestClient
from services.python.main import app

def test_multiple_rate_plans_do_not_double_count_rooms():
    result = aggregate([
        {'id':'p','room_type_id':'r','destination':'Test','available':2,'price':'200'},
        {'id':'p','room_type_id':'r','destination':'Test','available':2,'price':'100'}])
    assert result['properties'][0]['available']==2
    assert result['properties'][0]['price']=='100'
    assert result['destinations']['Test']['properties']==1

def test_express_python_contracts(monkeypatch):
    monkeypatch.setenv('SERVICE_SECRET','x'*64)
    client=TestClient(app)
    headers={'x-service-secret':'x'*64}
    assert client.post('/internal/pricing',headers=headers,json={'check_in':'2026-12-01','check_out':'2026-12-03','base':'100.00','guests':2,'rules':[]}).json()['total']=='200.00'
    assert client.post('/internal/search',headers=headers,json={'properties':[]}).json()['destinations']=={}
    assert client.post('/internal/search',json={'properties':[]}).status_code==401
