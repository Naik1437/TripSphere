from fastapi.testclient import TestClient
from services.python.main import app
def test_liveness():
    assert TestClient(app).get('/health/live').json() == {'status': 'alive'}
def test_internal_auth_and_validation(monkeypatch):
    monkeypatch.setenv('SERVICE_SECRET', 'x' * 64)
    client = TestClient(app)
    assert client.post('/internal/base-quote', json={'nightly': '12.34', 'nights': 2}).status_code == 401
    response = client.post('/internal/base-quote', json={'nightly': '12.34', 'nights': 2}, headers={'x-service-secret': 'x' * 64})
    assert response.json() == {'total': '24.68'}
    assert client.post('/internal/base-quote', json={'nightly': '-1', 'nights': 2}, headers={'x-service-secret': 'x' * 64}).status_code == 422
