import os
from fastapi import FastAPI, Header, HTTPException
from pydantic import BaseModel, Field
from decimal import Decimal, ROUND_HALF_UP
import secrets
from .engine import price, cancellation, aggregate
app = FastAPI(title="TripSphere processing", docs_url=None, redoc_url=None)
@app.get('/health/live')
def live():
    return {'status': 'alive'}
@app.get('/health/ready')
def ready():
    if len(os.environ.get('SERVICE_SECRET', '')) < 32:
        raise HTTPException(503, 'Service not configured')
    return {'status': 'ready'}
class Quote(BaseModel):
    nightly: Decimal = Field(ge=0, max_digits=12, decimal_places=2)
    nights: int = Field(ge=1, le=365)
@app.post('/internal/base-quote')
def quote(body: Quote, x_service_secret: str = Header(default='')):
    expected = os.environ.get('SERVICE_SECRET', '')
    if len(expected) < 32 or not secrets.compare_digest(expected, x_service_secret):
        raise HTTPException(401, 'Unauthorized')
    return {'total': str((body.nightly * body.nights).quantize(Decimal('0.01'), rounding=ROUND_HALF_UP))}

def authorize(value):
    expected = os.environ.get('SERVICE_SECRET', '')
    if len(expected) < 32 or not secrets.compare_digest(expected, value):
        raise HTTPException(401, 'Unauthorized')

class Pricing(BaseModel):
    check_in: str = Field(max_length=10)
    check_out: str = Field(max_length=10)
    base: Decimal = Field(ge=0, max_digits=12, decimal_places=2)
    guests: int = Field(ge=1, le=20)
    rules: list[dict] = Field(default_factory=list, max_length=100)

@app.post('/internal/pricing')
def pricing(body: Pricing, x_service_secret: str = Header(default='')):
    authorize(x_service_secret)
    try: return price(body.check_in, body.check_out, body.base, body.guests, body.rules)
    except (ValueError, KeyError, ArithmeticError, TypeError): raise HTTPException(422, 'Invalid pricing rules')

class Cancellation(BaseModel):
    total: Decimal = Field(ge=0, max_digits=12, decimal_places=2)
    check_in_instant: str = Field(max_length=64)
    now: str = Field(max_length=64)
    policy: dict

@app.post('/internal/cancellation')
def cancel_price(body: Cancellation, x_service_secret: str = Header(default='')):
    authorize(x_service_secret)
    try: return cancellation(body.total, body.check_in_instant, body.now, body.policy)
    except (ValueError, KeyError, ArithmeticError, TypeError): raise HTTPException(422, 'Invalid cancellation rules')

class Search(BaseModel):
    properties: list[dict] = Field(max_length=100)

@app.post('/internal/search')
def search(body: Search, x_service_secret: str = Header(default='')):
    authorize(x_service_secret)
    try: return aggregate(body.properties)
    except (ValueError, KeyError, ArithmeticError, TypeError): raise HTTPException(422, 'Invalid search data')
