import 'jsr:@supabase/functions-js/edge-runtime.d.ts';
import { createClient } from 'npm:@supabase/supabase-js@2.49.1';
import jsPDF from 'npm:jspdf@2.5.2';

const supabase = createClient(
  Deno.env.get('SUPABASE_URL') ?? '',
  Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
);

const RESEND_API_KEY = Deno.env.get('RESEND_API_KEY');
const ADMIN_EMAIL = Deno.env.get('ADMIN_NOTIFICATION_EMAIL') || 'hello@megamerchbranding.co.uk';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Client-Info, Apikey',
};

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, {
      status: 200,
      headers: corsHeaders,
    });
  }

  try {
    const { orderId, test, checkSecrets } = await req.json();

    if (test && checkSecrets) {
      console.log('[SECRET CHECK] Testing edge function secrets');
      const siteUrl = Deno.env.get('SITE_URL');
      const resendApiKey = Deno.env.get('RESEND_API_KEY');
      const adminEmail = Deno.env.get('ADMIN_NOTIFICATION_EMAIL');

      console.log('[SECRET CHECK] SITE_URL:', siteUrl ? 'configured' : 'missing');
      console.log('[SECRET CHECK] RESEND_API_KEY:', resendApiKey ? 'configured' : 'missing');
      console.log('[SECRET CHECK] ADMIN_NOTIFICATION_EMAIL:', adminEmail ? 'configured' : 'missing');

      return new Response(
        JSON.stringify({
          success: true,
          siteUrl: siteUrl || null,
          resendApiKey: resendApiKey ? 're_...' : null,
          adminEmail: adminEmail || null,
          message: 'Secret check completed'
        }),
        {
          status: 200,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      );
    }

    if (!orderId) {
      return new Response(
        JSON.stringify({ error: 'Order ID is required' }),
        {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      );
    }

    console.log(`📧 [ORDER EMAIL] Processing order confirmation for: ${orderId}`);

    const { data: order, error: orderError } = await supabase
      .from('orders')
      .select(`
        *,
        order_items (*),
        profiles (email, phone, customer_name, company_name)
      `)
      .eq('id', orderId)
      .single();

    if (orderError || !order) {
      console.error('❌ [ORDER EMAIL] Failed to fetch order:', orderError);
      return new Response(
        JSON.stringify({ error: 'Order not found' }),
        {
          status: 404,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      );
    }

    const customerEmail = order.profiles.email;
    if (!customerEmail) {
      console.error('❌ [ORDER EMAIL] No customer email found');
      return new Response(
        JSON.stringify({ error: 'Customer email not found' }),
        {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      );
    }

    console.log(`📧 [ORDER EMAIL] Generating PDF invoice for order ${order.order_number}`);

    const pdfBase64 = await generateInvoicePDFBase64(order);

    const customerEmailResult = await sendCustomerConfirmationEmail(
      customerEmail,
      order,
      pdfBase64
    );

    const adminEmailResult = await sendAdminNotificationEmail(ADMIN_EMAIL, order);

    const { error: updateError } = await supabase
      .from('orders')
      .update({
        confirmation_email_sent: customerEmailResult.success,
        confirmation_email_sent_at: customerEmailResult.success ? new Date().toISOString() : null,
        admin_notification_sent: adminEmailResult.success,
        admin_notification_sent_at: adminEmailResult.success ? new Date().toISOString() : null,
      })
      .eq('id', orderId);

    if (updateError) {
      console.error('❌ [ORDER EMAIL] Failed to update order email status:', updateError);
    }

    return new Response(
      JSON.stringify({
        success: true,
        customerEmailSent: customerEmailResult.success,
        adminEmailSent: adminEmailResult.success,
        message: 'Order emails processed',
      }),
      {
        status: 200,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  } catch (error: any) {
    console.error('❌ [ORDER EMAIL] Error:', error);
    return new Response(
      JSON.stringify({ error: error.message }),
      {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  }
});

async function generateInvoicePDFBase64(order: any): Promise<string> {
  const doc = new jsPDF();
  const pageWidth = doc.internal.pageSize.width;
  const darkGray = [0, 0, 0];

  doc.setFontSize(20);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(0, 128, 128);
  doc.text('MEGA MERCH BRANDING', 15, 20);

  doc.setFontSize(10);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(...darkGray);
  doc.text(`GB481799338 / Tax Invoice #${order.order_number || 'PENDING'}`, pageWidth - 15, 15, { align: 'right' });
  doc.text(new Date(order.created_at).toLocaleDateString('en-GB', { year: 'numeric', month: 'short', day: 'numeric' }), pageWidth - 15, 22, { align: 'right' });

  doc.setDrawColor(0, 0, 0);
  doc.setLineWidth(0.5);
  doc.line(15, 35, pageWidth - 15, 35);

  let yPos = 45;
  const colWidth = (pageWidth - 30) / 3;

  const deliveryAddress = JSON.parse(order.delivery_address);
  const billingAddress = JSON.parse(order.billing_address);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.text('SHIPPING ADDRESS', 15, yPos);
  doc.text('CUSTOMER', 15 + colWidth, yPos);
  doc.text('PAYMENT METHOD', 15 + colWidth * 2, yPos);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  yPos += 7;

  doc.text(deliveryAddress.name, 15, yPos);
  if (deliveryAddress.company) doc.text(deliveryAddress.company, 15, yPos + 5);
  doc.text(deliveryAddress.address_line_1, 15, yPos + 10);
  if (deliveryAddress.address_line_2) doc.text(deliveryAddress.address_line_2, 15, yPos + 15);
  doc.text(`${deliveryAddress.city}, ${deliveryAddress.postal_code}`, 15, yPos + 20);
  doc.text('United Kingdom', 15, yPos + 25);

  doc.text(order.customer_name || order.profiles.customer_name, 15 + colWidth, yPos);
  doc.text(order.company_name || order.profiles.company_name, 15 + colWidth, yPos + 5);
  doc.text(billingAddress.address_line_1, 15 + colWidth, yPos + 10);
  doc.text(`${billingAddress.city}, ${billingAddress.postal_code}`, 15 + colWidth, yPos + 15);

  doc.text('Card Payment', 15 + colWidth * 2, yPos);
  doc.text('Paid via Stripe', 15 + colWidth * 2, yPos + 5);

  yPos = 110;
  doc.setDrawColor(0, 0, 0);
  doc.line(15, yPos, pageWidth - 15, yPos);
  yPos += 10;

  doc.setFont('helvetica', 'bold');
  doc.text('ITEMS', 15, yPos);
  doc.text('PRICE', 130, yPos, { align: 'right' });
  doc.text('QTY', 150, yPos, { align: 'right' });
  doc.text('TOTAL', pageWidth - 15, yPos, { align: 'right' });
  yPos += 5;

  doc.setFont('helvetica', 'normal');
  order.order_items.forEach((item: any) => {
    const itemName = item.sheet_name || item.artwork_file_name;
    doc.text('DTF Transfer Sheet 560mm x 1000mm', 15, yPos);
    yPos += 5;
    doc.setFontSize(8);
    doc.text(itemName, 15, yPos);
    doc.setFontSize(9);
    doc.text(`£${item.price_per_sheet.toFixed(2)}`, 130, yPos - 5, { align: 'right' });
    doc.text(`${item.number_of_sheets}`, 150, yPos - 5, { align: 'right' });
    doc.text(`£${item.total_price.toFixed(2)}`, pageWidth - 15, yPos - 5, { align: 'right' });
    yPos += 10;
  });

  doc.line(15, yPos, pageWidth - 15, yPos);
  yPos += 10;

  const subtotal = order.total_amount - order.vat_amount - order.shipping_amount;
  doc.text('Subtotal', pageWidth - 60, yPos);
  doc.text(`£${subtotal.toFixed(2)}`, pageWidth - 15, yPos, { align: 'right' });
  yPos += 7;

  doc.text('Shipping', pageWidth - 60, yPos);
  doc.text(`£${order.shipping_amount.toFixed(2)}`, pageWidth - 15, yPos, { align: 'right' });
  yPos += 7;

  doc.text('VAT (20%)', pageWidth - 60, yPos);
  doc.text(`£${order.vat_amount.toFixed(2)}`, pageWidth - 15, yPos, { align: 'right' });
  yPos += 10;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text('TOTAL (GBP)', pageWidth - 60, yPos);
  doc.text(`£${order.total_amount.toFixed(2)}`, pageWidth - 15, yPos, { align: 'right' });

  yPos += 20;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.text('Thank you for your order!', pageWidth / 2, yPos, { align: 'center' });
  yPos += 10;
  doc.text('Mega Merch Branding Ltd', pageWidth / 2, yPos, { align: 'center' });
  yPos += 5;
  doc.setFontSize(8);
  doc.text('Unit 9, Space Business Centre, Olympus Park, Quedgeley, Gloucester, GL2 4AL, UK', pageWidth / 2, yPos, { align: 'center' });
  yPos += 5;
  doc.text('hello@megamerchbranding.co.uk | megamerchbranding.co.uk', pageWidth / 2, yPos, { align: 'center' });

  const pdfOutput = doc.output('arraybuffer');
  const base64 = btoa(String.fromCharCode(...new Uint8Array(pdfOutput)));
  return base64;
}

async function sendCustomerConfirmationEmail(
  email: string,
  order: any,
  pdfBase64: string
): Promise<{ success: boolean; error?: string }> {
  if (!RESEND_API_KEY) {
    console.error('❌ [ORDER EMAIL] RESEND_API_KEY not configured');
    return { success: false, error: 'Email service not configured' };
  }

  try {
    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${RESEND_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: 'Mega Merch Branding <orders@megamerchbranding.co.uk>',
        to: [email],
        subject: `Order Confirmation #${order.order_number || 'PENDING'} - Mega Merch Branding`,
        html: generateCustomerEmailHTML(order),
        attachments: [
          {
            filename: `Invoice_${order.order_number}_${order.company_name.replace(/[^a-zA-Z0-9]/g, '_')}.pdf`,
            content: pdfBase64,
          },
        ],
      }),
    });

    if (!response.ok) {
      const errorData = await response.text();
      console.error('❌ [ORDER EMAIL] Resend API error:', errorData);
      await logEmail('order_confirmation', email, order.id, false, `Resend API error: ${errorData}`);
      return { success: false, error: errorData };
    }

    console.log('✅ [ORDER EMAIL] Customer confirmation email sent');
    await logEmail('order_confirmation', email, order.id, true, null);
    return { success: true };
  } catch (error: any) {
    console.error('❌ [ORDER EMAIL] Error sending customer email:', error);
    await logEmail('order_confirmation', email, order.id, false, error.message);
    return { success: false, error: error.message };
  }
}

async function sendAdminNotificationEmail(
  email: string,
  order: any
): Promise<{ success: boolean; error?: string }> {
  if (!RESEND_API_KEY) {
    console.error('❌ [ORDER EMAIL] RESEND_API_KEY not configured');
    return { success: false, error: 'Email service not configured' };
  }

  try {
    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${RESEND_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: 'Order System <orders@megamerchbranding.co.uk>',
        to: [email],
        subject: `🔔 New Order #${order.order_number} - ${order.company_name}`,
        html: generateAdminEmailHTML(order),
      }),
    });

    if (!response.ok) {
      const errorData = await response.text();
      console.error('❌ [ORDER EMAIL] Resend API error (admin):', errorData);
      await logEmail('admin_notification', email, order.id, false, `Resend API error: ${errorData}`);
      return { success: false, error: errorData };
    }

    console.log('✅ [ORDER EMAIL] Admin notification email sent');
    await logEmail('admin_notification', email, order.id, true, null);
    return { success: true };
  } catch (error: any) {
    console.error('❌ [ORDER EMAIL] Error sending admin email:', error);
    await logEmail('admin_notification', email, order.id, false, error.message);
    return { success: false, error: error.message };
  }
}

function generateCustomerEmailHTML(order: any): string {
  const deliveryAddress = JSON.parse(order.delivery_address);
  const itemsHTML = order.order_items
    .map(
      (item: any) => `
      <tr>
        <td style="padding: 12px; border-bottom: 1px solid #e5e7eb;">
          <div style="font-weight: 600; margin-bottom: 4px;">DTF Transfer Sheet 560mm x 1000mm</div>
          <div style="font-size: 14px; color: #6b7280;">${item.sheet_name || item.artwork_file_name}</div>
        </td>
        <td style="padding: 12px; border-bottom: 1px solid #e5e7eb; text-align: center;">£${item.price_per_sheet.toFixed(2)}</td>
        <td style="padding: 12px; border-bottom: 1px solid #e5e7eb; text-align: center;">${item.number_of_sheets}</td>
        <td style="padding: 12px; border-bottom: 1px solid #e5e7eb; text-align: right; font-weight: 600;">£${item.total_price.toFixed(2)}</td>
      </tr>
    `
    )
    .join('');

  const subtotal = order.total_amount - order.vat_amount - order.shipping_amount;

  return `
    <!DOCTYPE html>
    <html>
      <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1">
      </head>
      <body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif; line-height: 1.6; color: #1f2937; max-width: 600px; margin: 0 auto; padding: 20px;">
        <div style="background: linear-gradient(135deg, #0ea5e9 0%, #06b6d4 100%); padding: 30px; text-align: center; border-radius: 8px 8px 0 0;">
          <h1 style="color: white; margin: 0; font-size: 28px;">Order Confirmed!</h1>
          <p style="color: rgba(255,255,255,0.9); margin: 10px 0 0 0; font-size: 16px;">Thank you for your order</p>
        </div>
        
        <div style="background: white; padding: 30px; border: 1px solid #e5e7eb; border-top: none; border-radius: 0 0 8px 8px;">
          <div style="background: #f3f4f6; padding: 20px; border-radius: 6px; margin-bottom: 25px;">
            <h2 style="margin: 0 0 15px 0; font-size: 18px; color: #111827;">Order Details</h2>
            <div style="display: flex; justify-content: space-between; margin-bottom: 8px;">
              <span style="color: #6b7280;">Order Number:</span>
              <strong style="color: #111827;">#${order.order_number || 'PENDING'}</strong>
            </div>
            <div style="display: flex; justify-content: space-between; margin-bottom: 8px;">
              <span style="color: #6b7280;">Order Date:</span>
              <strong style="color: #111827;">${new Date(order.created_at).toLocaleDateString('en-GB', { year: 'numeric', month: 'long', day: 'numeric' })}</strong>
            </div>
            <div style="display: flex; justify-content: space-between;">
              <span style="color: #6b7280;">Total Amount:</span>
              <strong style="color: #0ea5e9; font-size: 18px;">£${order.total_amount.toFixed(2)}</strong>
            </div>
          </div>

          <h3 style="font-size: 16px; color: #111827; margin-bottom: 15px;">Order Items</h3>
          <table style="width: 100%; border-collapse: collapse; margin-bottom: 25px;">
            <thead>
              <tr style="background: #f9fafb;">
                <th style="padding: 12px; text-align: left; font-size: 14px; color: #6b7280; border-bottom: 2px solid #e5e7eb;">Item</th>
                <th style="padding: 12px; text-align: center; font-size: 14px; color: #6b7280; border-bottom: 2px solid #e5e7eb;">Price</th>
                <th style="padding: 12px; text-align: center; font-size: 14px; color: #6b7280; border-bottom: 2px solid #e5e7eb;">Qty</th>
                <th style="padding: 12px; text-align: right; font-size: 14px; color: #6b7280; border-bottom: 2px solid #e5e7eb;">Total</th>
              </tr>
            </thead>
            <tbody>
              ${itemsHTML}
            </tbody>
          </table>

          <div style="background: #f9fafb; padding: 20px; border-radius: 6px; margin-bottom: 25px;">
            <div style="display: flex; justify-content: space-between; margin-bottom: 8px;">
              <span>Subtotal:</span>
              <span>£${subtotal.toFixed(2)}</span>
            </div>
            <div style="display: flex; justify-content: space-between; margin-bottom: 8px;">
              <span>Shipping:</span>
              <span>£${order.shipping_amount.toFixed(2)}</span>
            </div>
            <div style="display: flex; justify-content: space-between; margin-bottom: 12px; padding-bottom: 12px; border-bottom: 1px solid #e5e7eb;">
              <span>VAT (20%):</span>
              <span>£${order.vat_amount.toFixed(2)}</span>
            </div>
            <div style="display: flex; justify-content: space-between; font-size: 18px; font-weight: 600;">
              <span>Total:</span>
              <span style="color: #0ea5e9;">£${order.total_amount.toFixed(2)}</span>
            </div>
          </div>

          <div style="background: #ecfdf5; border: 1px solid #a7f3d0; padding: 16px; border-radius: 6px; margin-bottom: 25px;">
            <h3 style="margin: 0 0 10px 0; font-size: 16px; color: #065f46;">📦 Delivery Address</h3>
            <p style="margin: 0; color: #047857; line-height: 1.6;">
              ${deliveryAddress.name}<br>
              ${deliveryAddress.company ? `${deliveryAddress.company}<br>` : ''}
              ${deliveryAddress.address_line_1}<br>
              ${deliveryAddress.address_line_2 ? `${deliveryAddress.address_line_2}<br>` : ''}
              ${deliveryAddress.city}, ${deliveryAddress.postal_code}<br>
              United Kingdom
            </p>
          </div>

          <p style="color: #6b7280; font-size: 14px; margin-bottom: 20px;">
            Your order is being processed and we'll send you updates on its progress. Please find your invoice attached to this email.
          </p>

          <p style="color: #6b7280; font-size: 14px; margin-bottom: 5px;">
            If you have any questions, please contact us at:
          </p>
          <p style="color: #0ea5e9; font-size: 14px; margin: 0;">
            hello@megamerchbranding.co.uk
          </p>
        </div>

        <div style="text-align: center; padding: 20px; color: #9ca3af; font-size: 12px;">
          <p style="margin: 0 0 5px 0;">Mega Merch Branding Ltd</p>
          <p style="margin: 0 0 5px 0;">Unit 9, Space Business Centre, Olympus Park, Quedgeley, Gloucester, GL2 4AL, UK</p>
          <p style="margin: 0;">megamerchbranding.co.uk</p>
        </div>
      </body>
    </html>
  `;
}

function generateAdminEmailHTML(order: any): string {
  const itemsList = order.order_items
    .map(
      (item: any, index: number) => `
        <li style="margin-bottom: 8px;">
          <strong>${index + 1}.</strong> ${item.sheet_name || item.artwork_file_name} - 
          ${item.number_of_sheets} sheets × £${item.price_per_sheet.toFixed(2)} = <strong>£${item.total_price.toFixed(2)}</strong>
        </li>
      `
    )
    .join('');

  const deliveryAddress = JSON.parse(order.delivery_address);

  return `
    <!DOCTYPE html>
    <html>
      <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1">
      </head>
      <body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif; line-height: 1.6; color: #1f2937; max-width: 600px; margin: 0 auto; padding: 20px;">
        <div style="background: linear-gradient(135deg, #f59e0b 0%, #d97706 100%); padding: 25px; text-align: center; border-radius: 8px 8px 0 0;">
          <h1 style="color: white; margin: 0; font-size: 24px;">🔔 New Order Received</h1>
          <p style="color: rgba(255,255,255,0.9); margin: 10px 0 0 0;">Order #${order.order_number || 'PENDING'}</p>
        </div>
        
        <div style="background: white; padding: 25px; border: 1px solid #e5e7eb; border-top: none; border-radius: 0 0 8px 8px;">
          <div style="background: #fef3c7; padding: 15px; border-radius: 6px; border-left: 4px solid #f59e0b; margin-bottom: 20px;">
            <strong style="color: #92400e;">Quick Summary</strong>
            <div style="margin-top: 8px; color: #78350f; font-size: 14px;">
              <div>Customer: <strong>${order.customer_name}</strong></div>
              <div>Company: <strong>${order.company_name}</strong></div>
              <div>Total: <strong style="color: #d97706; font-size: 18px;">£${order.total_amount.toFixed(2)}</strong></div>
            </div>
          </div>

          <h3 style="font-size: 16px; margin-bottom: 10px; color: #111827;">Order Items (${order.order_items.length})</h3>
          <ul style="list-style: none; padding: 0; margin: 0 0 20px 0; background: #f9fafb; padding: 15px; border-radius: 6px;">
            ${itemsList}
          </ul>

          <h3 style="font-size: 16px; margin-bottom: 10px; color: #111827;">Delivery Information</h3>
          <div style="background: #f9fafb; padding: 15px; border-radius: 6px; margin-bottom: 20px;">
            ${deliveryAddress.name}<br>
            ${deliveryAddress.company ? `${deliveryAddress.company}<br>` : ''}
            ${deliveryAddress.address_line_1}<br>
            ${deliveryAddress.address_line_2 ? `${deliveryAddress.address_line_2}<br>` : ''}
            ${deliveryAddress.city}, ${deliveryAddress.postal_code}<br>
            United Kingdom
          </div>

          <h3 style="font-size: 16px; margin-bottom: 10px; color: #111827;">Customer Contact</h3>
          <div style="background: #f9fafb; padding: 15px; border-radius: 6px; margin-bottom: 20px;">
            <div>📧 Email: <a href="mailto:${order.profiles.email}" style="color: #0ea5e9;">${order.profiles.email}</a></div>
            <div>📞 Phone: ${order.profiles.phone || 'Not provided'}</div>
          </div>

          <div style="text-align: center; margin-top: 25px;">
            <a href="${Deno.env.get('SITE_URL') || 'https://trade.megamerchbranding.co.uk'}/admin/orders"
               style="display: inline-block; background: #0ea5e9; color: white; padding: 12px 30px; text-decoration: none; border-radius: 6px; font-weight: 600;">
              View Order in Admin Panel
            </a>
          </div>
        </div>

        <div style="text-align: center; padding: 15px; color: #9ca3af; font-size: 12px;">
          <p style="margin: 0;">This is an automated notification from your order management system</p>
        </div>
      </body>
    </html>
  `;
}

async function logEmail(
  emailType: string,
  recipientEmail: string,
  orderId: string,
  success: boolean,
  errorMessage: string | null
): Promise<void> {
  try {
    await supabase.from('email_logs').insert({
      email_type: emailType,
      recipient_email: recipientEmail,
      order_id: orderId,
      success,
      error_message: errorMessage,
      sent_at: new Date().toISOString(),
    });
  } catch (error) {
    console.error('❌ Failed to log email:', error);
  }
}
