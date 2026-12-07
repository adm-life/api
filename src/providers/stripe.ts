import Stripe from 'stripe'
const StripeProvider = new Stripe(process.env['SK_STRIPE'] as string)
export default StripeProvider
