from datetime import date, timedelta, datetime, timezone
from decimal import Decimal, ROUND_HALF_UP
from collections import defaultdict

def money(value):
    return Decimal(str(value)).quantize(Decimal('0.01'), rounding=ROUND_HALF_UP)

def price(check_in, check_out, base, guests, rules):
    start, end = date.fromisoformat(check_in), date.fromisoformat(check_out)
    if not 0 < (end-start).days <= 365 or not 0 < guests <= 20:
        raise ValueError('Invalid stay')
    total = Decimal(0)
    lines = []
    for n in range((end-start).days):
        night = start + timedelta(days=n)
        amount = Decimal(str(base))
        for rule in rules:
            kind, config = rule['kind'], rule['configuration']
            if kind == 'season' and date.fromisoformat(config['start']) <= night < date.fromisoformat(config['end']):
                if Decimal(str(config['multiplier'])) < 0: raise ValueError('Invalid season multiplier')
                amount *= Decimal(str(config['multiplier']))
            if kind == 'occupancy':
                amount += max(0, guests-int(config.get('included', 2))) * Decimal(str(config.get('extra', 0)))
        for rule in rules:
            if rule['kind'] == 'discount':
                percent = Decimal(str(rule['configuration'].get('percent', 0)))
                if not 0 <= percent <= 100: raise ValueError('Invalid discount')
                amount *= 1-percent/100
        amount = money(amount)
        if amount < 0: raise ValueError('Negative price')
        total += amount
        lines.append({'night': str(night), 'amount': str(amount)})
    tax = money(sum((total*Decimal(str(r['configuration'].get('percent', 0)))/100 for r in rules if r['kind']=='tax'), Decimal(0)))
    if tax < 0: raise ValueError('Negative tax')
    return {'subtotal': str(money(total)), 'tax': str(tax), 'total': str(money(total+tax)), 'lines': lines}

def cancellation(total, check_in_instant, now, policy):
    arrival = datetime.fromisoformat(check_in_instant)
    current = datetime.fromisoformat(now)
    if arrival.tzinfo is None or current.tzinfo is None: raise ValueError('Timezone required')
    hours = (arrival-current).total_seconds()/3600
    percentage = Decimal(str(policy.get('fee_percent', 100))) if hours < int(policy.get('free_until_hours', 48)) else Decimal(0)
    if not 0 <= percentage <= 100: raise ValueError('Invalid fee')
    fee = money(Decimal(str(total))*percentage/100)
    return {'fee': str(fee), 'refund': str(money(Decimal(str(total))-fee))}

def aggregate(properties):
    # Deterministic score: available rooms descending, then price ascending and ID.
    grouped = {}
    seen = set()
    for p in properties:
        key = str(p['id'])
        if key not in grouped: grouped[key] = {**p, 'available': 0}
        room_key = (key, p.get('room_type_id', key))
        if room_key not in seen:
            grouped[key]['available'] += int(p['available'])
            seen.add(room_key)
        if Decimal(str(p['price'])) < Decimal(str(grouped[key]['price'])):
            grouped[key]['price'] = p['price']
    properties = list(grouped.values())
    ranked = sorted(properties, key=lambda p: (-p['available'], Decimal(str(p['price'])), str(p['id'])))
    destinations = defaultdict(lambda: {'properties': 0, 'available': 0})
    for p in ranked:
        destinations[p['destination']]['properties'] += 1
        destinations[p['destination']]['available'] += p['available']
    return {'properties': ranked, 'destinations': dict(destinations), 'ranking': 'availability_desc,price_asc,id_asc'}
