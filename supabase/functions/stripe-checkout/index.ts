import 'jsr:@supabase/functions-js/edge-runtime.d.ts';
import Stripe from 'npm:stripe@17.7.0';
import { createClient } from 'npm:@supabase/supabase-js@2.49.1';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Client-Info, Apikey',
};

function corsResponse(body: string | object | null, status = 200) {
  if (status === 204) {
    return new Response(null, { status, headers: corsHeaders });
  }
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { status: 200, headers: corsHeaders });
  }

  try {
    console.log(`Request: ${req.method} ${req.url}`);

    if (req.method === 'GET') {
      return corsResponse({ message: 'Stripe checkout service is running', timestamp: new Date().toISOString() });
    }

    if (req.method !== 'POST') {
      return corsResponse({ error: 'Method not allowed' }, 405);
    }

    const stripeSecret = Deno.env.get('STRIPE_SECRET_KEY');
    const supabaseUrl = Deno.env.get('SUPABASE_URL');
    const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');

    if (!stripeSecret) {
      console.error('STRIPE_SECRET_KEY not found');
      return corsResponse({ error: 'Stripe not configured' }, 500);
    }

    if (!supabaseUrl || !supabaseServiceKey) {
      console.error('Supabase not configured');
      return corsResponse({ error: 'Database not configured' }, 500);
    }

    const stripe = new Stripe(stripeSecret, {
      appInfo: { name: 'MMB Robotics', version: '1.0.0' },
    });

    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    let requestBody;
    try {
      requestBody = await req.json();
    } catch {
      return corsResponse({ error: 'Invalid JSON' }, 400);
    }

    const { line_items, success_url, cancel_url, mode, metadata } = requestBody;

    if (!success_url || !cancel_url) {
      return corsResponse({ error: 'Missing success_url or cancel_url' }, 400);
    }

    if (!mode || !['payment', 'subscription'].includes(mode)) {
      return corsResponse({ error: 'Invalid mode' }, 400);
    }

    if (!Array.isArray(line_items) || line_items.length === 0) {
      return corsResponse({ error: 'line_items must be a non-empty array' }, 400);
    }

    for (const item of line_items) {
      if (!item.name || typeof item.amount !== 'number' || typeof item.quantity !== 'number') {
        return corsResponse({ error: 'Invalid line item' }, 400);
      }
    }

    const authHeader = req.headers.get('Authorization');
    if (!authHeader) {
      return corsResponse({ error: 'Missing authorization' }, 401);
    }

    const token = authHeader.replace('Bearer ', '');
    const { data: { user }, error: authError } = await supabase.auth.getUser(token);

    if (authError || !user) {
      console.error('Auth error:', authError);
      return corsResponse({ error: 'Authentication failed' }, 401);
    }

    console.log('User authenticated:', user.id);

    const { data: customer } = await supabase
      .from('stripe_customers')
      .select('customer_id')
      .eq('user_id', user.id)
      .is('deleted_at', null)
      .maybeSingle();

    let customerId: string;

    if (!customer?.customer_id) {
      const existingCustomers = await stripe.customers.list({ email: user.email, limit: 1 });

      if (existingCustomers.data.length > 0) {
        customerId = existingCustomers.data[0].id;
        await supabase.from('stripe_customers').delete().eq('user_id', user.id);
        await supabase.from('stripe_customers').insert({ user_id: user.id, customer_id: customerId });
      } else {
        const newCustomer = await stripe.customers.create({
          email: user.email,
          metadata: { userId: user.id },
        });
        customerId = newCustomer.id;
        await supabase.from('stripe_customers').delete().eq('user_id', user.id);
        await supabase.from('stripe_customers').insert({ user_id: user.id, customer_id: customerId });
      }
    } else {
      customerId = customer.customer_id;
      try {
        await stripe.customers.retrieve(customerId);
      } catch {
        const existingCustomers = await stripe.customers.list({ email: user.email, limit: 1 });
        if (existingCustomers.data.length > 0) {
          customerId = existingCustomers.data[0].id;
        } else {
          const newCustomer = await stripe.customers.create({
            email: user.email,
            metadata: { userId: user.id },
          });
          customerId = newCustomer.id;
        }
        await supabase.from('stripe_customers').update({ customer_id: customerId }).eq('user_id', user.id);
      }
    }

    console.log('Using customer:', customerId);

    const stripeLineItems = line_items.map((item: any) => ({
      price_data: {
        currency: 'gbp',
        product_data: { name: item.name },
        unit_amount: Math.round(item.amount * 100),
      },
      quantity: item.quantity,
    }));

    const session = await stripe.checkout.sessions.create({
      customer: customerId,
      payment_method_types: ['card'],
      line_items: stripeLineItems,
      mode,
      success_url,
      cancel_url,
      metadata: metadata || {},
    });

    console.log('Session created:', session.id);
    return corsResponse({ sessionId: session.id, url: session.url });

  } catch (error: any) {
    console.error('Error:', error.message);
    
    if (error.type === 'StripeAuthenticationError' || error.message?.includes('Expired API Key')) {
      return corsResponse({ error: 'Stripe API key expired or invalid', details: error.message }, 500);
    }
    
    return corsResponse({ error: error.message || 'Internal error' }, 500);
  }
});
