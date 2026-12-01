// Stripe's official claimable sandbox uses rkcs_test_; reject every live-mode key.
export const isStripeTestKey=value=>typeof value==='string'&&/^(?:sk|rk|rkcs)_test_[A-Za-z0-9_]+$/.test(value);
