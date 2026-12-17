import type { Edge, Node } from '@xyflow/react';

export type Kind = 'edge' | 'service' | 'data' | 'queue' | 'gateway';
export interface SimNodeData extends Record<string, unknown> {
  title: string;
  subtitle: string;
  kind: Kind;
  icon: string;
  alert?: boolean;
}

export const KIND_COLOR: Record<Kind, string> = {
  gateway: '#38bdf8',
  edge: '#a78bfa',
  service: '#38bdf8',
  data: '#fb923c',
  queue: '#f472b6',
};

export const PALETTE: Array<{ section: string; items: Array<{ label: string; icon: string; kind: Kind; soon?: boolean; subtitle: string }> }> = [
  { section: 'Front / Edge', items: [
    { label: 'Client / Mobile', icon: '📱', kind: 'edge', subtitle: 'Traffic source' },
    { label: 'Load Balancer', icon: '🌐', kind: 'edge', subtitle: 'ALB/NLB' },
    { label: 'WAF / Firewall', icon: '🛡️', kind: 'edge', subtitle: 'Rules' },
    { label: 'API Gateway', icon: '☁️', kind: 'gateway', subtitle: 'Gateway', soon: true },
    { label: 'CDN / Edge', icon: '🌍', kind: 'edge', subtitle: 'Cache', soon: true },
  ] },
  { section: 'Services', items: [
    { label: 'Service / API', icon: '⚙️', kind: 'service', subtitle: '10 pods' },
    { label: 'External Service', icon: '🔌', kind: 'service', subtitle: 'Third party' },
    { label: 'Serverless Fn', icon: '⚡', kind: 'service', subtitle: 'Lambda', soon: true },
    { label: 'AI / ML Model', icon: '🧠', kind: 'service', subtitle: 'Inference', soon: true },
  ] },
  { section: 'Data & Events', items: [
    { label: 'Database', icon: '🗄️', kind: 'data', subtitle: 'MYSQL · 2VCPU/4GB' },
    { label: 'Cache', icon: '⚡', kind: 'data', subtitle: 'REDIS · 1X' },
    { label: 'Queue (Rabbit/SQS)', icon: '📥', kind: 'queue', subtitle: 'Queue' },
    { label: 'Topic (Kafka)', icon: '📡', kind: 'queue', subtitle: 'Topic' },
    { label: 'Object Storage', icon: '📦', kind: 'data', subtitle: 'S3', soon: true },
    { label: 'ETL Pipeline', icon: '🔄', kind: 'data', subtitle: 'ETL', soon: true },
    { label: 'Data Warehouse', icon: '📊', kind: 'data', subtitle: 'DW', soon: true },
  ] },
];

const n = (id: string, x: number, y: number, title: string, subtitle: string, kind: Kind, icon: string, alert = false): Node<SimNodeData> => ({
  id, type: 'sim', position: { x, y }, data: { title, subtitle, kind, icon, alert },
});

export const INITIAL_NODES: Node<SimNodeData>[] = [
  n('client', -40, 10, 'Client / Mobile', 'Source · 1.2K clients', 'edge', '📱'),
  n('lb', 330, -40, 'ALB/NLB', 'ALB/NLB · ↘117.9K | ↗117.9K', 'edge', '⚖️'),
  n('kong', 90, 120, 'KONG', '[GW] 120 pods · ↘134.8K | ↗134.8K', 'gateway', '🗂️'),
  n('order', 220, 330, 'Order Service', '20 pods · ↘67.4K | ↗67.4K', 'service', '🗂️'),
  n('catalog', 640, 110, 'Catalog', '10 pods · ↘67.4K', 'service', '🗂️'),
  n('cache', 400, 230, 'cache', 'REDIS · 4VCPU/1GB · CAP: 2GB', 'data', '⚡'),
  n('orderdb', 410, 360, 'Order Database', 'MYSQL · 4VCPU/16GB · USE: 41.6TB', 'data', '🗄️'),
  n('orderstatus', 300, 500, 'Order Status', '15 pods · ↘16.8K', 'service', '🗂️'),
  n('orderdb2', 90, 560, 'Order Database', 'MYSQL · 2VCPU/4GB · USE: 41.6TB · GARGALO', 'data', '🗄️', true),
  n('price', 560, 440, 'Price', '15 pods · ↘16.0K', 'service', '🗂️'),
  n('stockdb', 560, 560, 'Stock Database', 'MYSQL · 2VCPU/4GB · USE: 71.2TB', 'data', '🗄️'),
  n('stock', 760, 520, 'Stock', '30 pods · ↘28.8K', 'service', '🗂️'),
  n('pricedb', 380, 660, 'Price Database', 'MYSQL · 1VCPU/2GB', 'data', '🗄️'),
  n('job', 760, 680, 'Job Service', '1 pods · ↘0', 'service', '🗂️'),
];

const e = (id: string, source: string, target: string, label: string, color: string, dashed = false): Edge => ({
  id, source, target, label, animated: dashed,
  style: { stroke: color, strokeWidth: 1.6, strokeDasharray: dashed ? '5 4' : undefined },
  labelStyle: { fill: '#0b1020', fontSize: 9, fontWeight: 700 },
  labelBgStyle: { fill: color, fillOpacity: 1 },
  labelBgPadding: [5, 2],
  labelBgBorderRadius: 8,
});

const GET = '#3b82f6', POST = '#22c55e', PUT = '#f59e0b', DEL = '#ef4444', PATCH = '#a855f7', WRITE = '#fb923c';

export const INITIAL_EDGES: Edge[] = [
  e('e1', 'client', 'kong', '4 GET', GET),
  e('e2', 'client', 'lb', '84 POST', POST),
  e('e3', 'lb', 'kong', '66 PUT', PUT),
  e('e4', 'lb', 'order', '65 DELETE', DEL),
  e('e5', 'kong', 'order', '77 GET', GET),
  e('e6', 'kong', 'order', '26 POST', POST),
  e('e7', 'kong', 'order', '78 PUT', PUT),
  e('e8', 'kong', 'order', '76 PATCH', PATCH),
  e('e9', 'kong', 'catalog', '21 GET', GET),
  e('e10', 'order', 'orderdb', '27 WRITE', WRITE, true),
  e('e11', 'order', 'cache', '42 WRITE', WRITE, true),
  e('e12', 'cache', 'catalog', '5 WRITE', WRITE, true),
  e('e13', 'catalog', 'price', '7 GET', GET),
  e('e14', 'catalog', 'price', '8 GET', GET),
  e('e15', 'price', 'pricedb', '34 READ', GET),
  e('e16', 'price', 'stockdb', '10 WRITE', WRITE, true),
  e('e17', 'stock', 'stockdb', '33 READ', GET),
  e('e18', 'catalog', 'stock', '12 WRITE', WRITE, true),
  e('e19', 'order', 'orderstatus', '72 PRODUCER', POST, true),
  e('e20', 'orderstatus', 'orderdb2', '40 WRITE', WRITE, true),
];
