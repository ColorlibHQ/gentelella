import { all, choice, label, money, number, peak, persist, read, record, total } from './report-tools.js';

const dataKey = 'gentelella.dashboard.v1';
const filterKey = 'gentelella.order-status.v1';
const samples = [
  ['7841', 'John Doe', 'AdminLTE Pro', 245, 'Paid'],
  ['7840', 'Anna Smith', 'Gentelella Theme', 89, 'Processing'],
  ['7839', 'Robert Jones', 'Dashboard Pack', 490, 'Paid'],
  ['7838', 'Emily Wang', 'ArchitectUI', 125, 'Pending'],
  ['7837', 'Mark Kim', 'Bootstrap Bundle', 67, 'Cancelled'],
].map(([id, customer, product, amount, status]) => ({ id, customer, product, amount, status }));
export const title = () => label('Enterprise orders', 'Pedidos empresariales', 'طلبات الشركات');
export const question = () => label('What is the total for the visible orders?', '¿Cuál es el total de los pedidos visibles?', 'كم تبلغ قيمة الطلبات الظاهرة؟');
export const matches = text => /^(?:show |summarize |total (?:for )?|what is the total for (?:the )?)?(?:visible|recent|dashboard|filtered) orders[?.!]*$/i.test(text.trim());

export function changeFilter(value) {
  return persist(filterKey, value);
}

export function report(filter) {
  const options = [['', all()], ['Paid', label('Paid', 'Pagado', 'مدفوع')],
    ['Processing', label('Processing', 'Procesando', 'قيد المعالجة')],
    ['Pending', label('Pending', 'Pendiente', 'معلق')],
    ['Cancelled', label('Cancelled', 'Cancelado', 'ملغي')]];
  const snapshot = record(dataKey, {});
  const selected = choice(filter ?? (read(filterKey) ?? snapshot.filter), options);
  const states = {};
  const valid = row => row && /^\d{1,12}$/.test(row.id) && typeof row.product === 'string' &&
    typeof row.customer === 'string' && Number.isFinite(row.amount) && row.amount >= 0 &&
    options.some(([id]) => id && id === row.status);
  const orders = Array.isArray(snapshot.rows) && snapshot.rows.length && snapshot.rows.every(valid) ? snapshot.rows : samples;
  const items = orders.map(row => ({ ...row, status: choice(states[row.id], options) || row.status }))
    .filter(row => !selected || row.status === selected);
  const sum = total(items, 'amount');
  const largest = peak(items, 'amount');
  const status = options.find(([id]) => id === selected)[1];
  const summary = label(
    `${status} · ${items.length} orders worth ${money(sum)}. ${largest ? `#${largest.id} is the largest at ${money(largest.amount)}.` : ''}`,
    `${status} · ${items.length} pedidos por ${money(sum)}. ${largest ? `El mayor es #${largest.id} por ${money(largest.amount)}.` : ''}`,
    `${status} · عدد الطلبات ${number(items.length)} بإجمالي ${money(sum)}. ${largest ? `أكبر طلب هو #${largest.id} بقيمة ${money(largest.amount)}.` : ''}`
  );
  return {
    options, selected, summary,
    stats: [
      [label('Order value', 'Valor de pedidos', 'قيمة الطلبات'), money(sum), status],
      [label('Orders', 'Pedidos', 'الطلبات'), number(items.length), label('In this view', 'En esta vista', 'في هذا العرض')],
      [label('Average', 'Promedio', 'المتوسط'), items.length ? money(sum / items.length) : '—', label('Per order', 'Por pedido', 'لكل طلب')],
      [label('Largest order', 'Mayor pedido', 'أكبر طلب'), largest ? money(largest.amount) : '—', largest ? `#${largest.id}` : '—'],
    ],
    columns: [label('Order', 'Pedido', 'الطلب'), label('Customer', 'Cliente', 'العميل'), label('Product', 'Producto', 'المنتج'), label('Status', 'Estado', 'الحالة'), label('Amount', 'Importe', 'المبلغ')],
    rows: items.map(row => ({
      cells: [`#${row.id}`, row.customer, row.product, options.find(([id]) => id === row.status)[1], money(row.amount)],
      weight: row.amount,
    })),
  };
}
