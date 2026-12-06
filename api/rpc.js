import { createRateLimiter } from '../server/rate-limit.js'
import { allow, supabaseFor } from '../server/supabase.js'

// Hanya fungsi SQL yang dipakai aplikasi; hak akses tetap diputuskan RLS/fungsi di database.
const ALLOWED = new Set([
  'create_order', 'quote_order', 'pay_order', 'sync_offline_order', 'advance_order', 'update_order_lines', 'apply_order_extras', 'expire_stale_orders',
  'split_order', 'merge_orders', 'reverse_order',
  'open_shift', 'close_shift', 'force_close_shift', 'shift_summary', 'shift_status', 'shift_detail', 'review_shift', 'shift_stats', 'cash_movement', 'save_message', 'save_store_locale',
  'upsert_member', 'adjust_points', 'create_voucher', 'delete_voucher', 'stock_adjust',
  'save_store_settings', 'save_receipt_info', 'set_supervisor_pin', 'register_store', 'set_store_plan', 'sales_report',
  'set_product_availability', 'list_stores_with_sales', 'save_store', 'assign_owner', 'add_staff', 'set_staff_role',
  'save_kitchen_settings', 'public_order_status', 'public_cancel_order', 'receive_purchase', 'record_waste', 'stock_count', 'import_inventory', 'save_store_branding', 'set_item_done', 'save_permission', 'save_shift_names', 'shift_stock', 'profit_report', 'save_supplier', 'save_purchase_order', 'receive_purchase_order', 'pay_purchase', 'cancel_purchase', 'save_buyer_template', 'save_store_identity',
  'set_staff_name', 'set_my_pin', 'has_my_pin', 'verify_my_pin',
  'save_store_midtrans_settings', 'get_store_midtrans_client_config', 'pay_order_midtrans',
  'get_order_for_midtrans', 'update_order_midtrans_session',
  'get_store_financial_summary', 'request_withdrawal', 'get_withdrawals', 'save_store_bank_account',
  'create_member_link', 'claim_member_link', 'my_member_cards', 'leave_member',
  'bind_device', 'unbind_device', 'set_staff_pin', 'staff_pin_status', 'set_landing_theme',
  'list_pending_withdrawals', 'confirm_withdrawal', 'reject_withdrawal',
])

// Pembatas laju O(1) LRU untuk pesanan publik (tanpa login). Batas keras tetap di fungsi SQL create_order.
export const rpcPublicLimiter = createRateLimiter({ windowMs: 60_000, maxKeys: 5000 })
const MAX_PUBLIC_ORDERS = 6

// POST /api/rpc  { name, args }  -> { success, data } | { success:false, error }
export default async function handler(req, res) {
  if (!allow(req, res, 'POST')) return
  const { name, args } = req.body || {}
  if (typeof name !== 'string' || !ALLOWED.has(name)) return res.status(400).json({ success: false, error: 'Fungsi tidak dikenal' })
  if (args !== undefined && (typeof args !== 'object' || args === null || Array.isArray(args))) {
    return res.status(400).json({ success: false, error: 'Argumen tidak valid' })
  }

  if (name === 'create_order' && !req.headers?.authorization) {
    const ip = String(req.headers['x-forwarded-for'] || req.socket?.remoteAddress || 'unknown').split(',')[0].trim()
    if (rpcPublicLimiter(ip, MAX_PUBLIC_ORDERS)) {
      return res.status(429).json({ success: false, error: 'Terlalu banyak pesanan, coba lagi sebentar' })
    }
  }

  const { data, error } = await supabaseFor(req).rpc(name, args || {})
  if (error) return res.status(400).json({ success: false, error: error.message })
  res.status(200).json({ success: true, data })
}
