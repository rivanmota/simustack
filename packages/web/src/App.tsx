import { useCallback, useState } from 'react';
import {
  Background, BackgroundVariant, Controls, Handle, MiniMap, Position, ReactFlow, ReactFlowProvider,
  addEdge, useEdgesState, useNodesState, useReactFlow,
  type Connection, type Node, type NodeProps,
} from '@xyflow/react';
import { INITIAL_EDGES, INITIAL_NODES, KIND_COLOR, PALETTE, type SimNodeData } from './data';

function SimNode({ data, selected }: NodeProps<Node<SimNodeData>>) {
  const color = data.alert ? '#f97316' : KIND_COLOR[data.kind];
  return (
    <div
      className="rounded-lg px-3 py-2 min-w-[150px] max-w-[210px]"
      style={{ background: '#111831', border: `1.5px solid ${color}`, boxShadow: selected ? `0 0 0 2px ${color}55` : '0 4px 14px #0008' }}
    >
      <Handle type="target" position={Position.Left} style={{ background: color }} />
      <div className="flex items-center gap-2 font-semibold text-slate-100">
        <span>{data.icon}</span>
        <span>{data.title}</span>
      </div>
      <div className="mt-1 text-[10px] leading-tight text-slate-400">
        {data.alert && <span className="text-red-400">⚠ </span>}
        {data.subtitle}
      </div>
      <Handle type="source" position={Position.Right} style={{ background: color }} />
    </div>
  );
}

const nodeTypes = { sim: SimNode };

function Toolbar() {
  const { zoomIn, zoomOut, fitView, getZoom } = useReactFlow();
  const [zoom, setZoom] = useState(100);
  const sync = () => setZoom(Math.round(getZoom() * 100));
  const buttons = ['Import', 'Sync Local', 'Save JSON', 'Terraform', 'OpenAPI', 'PNG'];
  return (
    <header className="flex flex-wrap items-center gap-x-3 gap-y-2 border-b border-[#1d2745] bg-[#0d1328] px-4 py-2">
      <div className="mr-3">
        <div className="text-lg font-bold leading-none">SimuStack <span className="ml-1 rounded bg-violet-600 px-1.5 py-0.5 text-[9px] align-middle">BETA</span></div>
        <div className="text-[10px] text-slate-400">Simulation Workspace</div>
      </div>
      <div className="flex items-center gap-1">
        <button className="btn" onClick={() => { zoomOut(); setTimeout(sync, 50); }}>−</button>
        <span className="w-10 text-center text-[11px] text-slate-400">{zoom}%</span>
        <button className="btn" onClick={() => { zoomIn(); setTimeout(sync, 50); }}>+</button>
        <button className="btn" title="Fit view" onClick={() => { fitView({ duration: 200 }); setTimeout(sync, 250); }}>◎</button>
      </div>
      {buttons.map((b) => <button key={b} className="btn">{b}</button>)}
      <button className="btn !border-red-900 !text-red-300">Record</button>
      <button className="btn">Admin</button>
      <div className="ml-2 flex items-center gap-2 text-[11px] text-slate-400">
        Cloud:
        <select className="btn" defaultValue="AWS"><option>AWS</option><option>GCP</option><option>Azure</option><option>Local</option></select>
        Style:
        <select className="btn" defaultValue="Default"><option>Default</option><option>Compact</option></select>
      </div>
      <div className="ml-auto flex gap-2">
        <button className="btn">Docs AI</button>
        <button className="btn !border-sky-500 !text-sky-300">Analyze</button>
        <button className="btn !border-sky-500 !text-sky-300">▶ Play</button>
        <button className="btn !border-yellow-500 !text-yellow-300">Clean Flow</button>
        <button className="btn !border-red-500 !text-red-300">Clear</button>
      </div>
    </header>
  );
}

function Palette({ onAdd }: { onAdd: (item: (typeof PALETTE)[number]['items'][number]) => void }) {
  return (
    <aside className="w-[200px] shrink-0 overflow-y-auto border-r border-[#1d2745] bg-[#0d1328] p-3">
      <div className="mb-3 text-[11px] font-bold tracking-wider text-slate-300">COMPONENTS</div>
      {PALETTE.map((s) => (
        <div key={s.section} className="mb-4">
          <div className="mb-1 text-[10px] font-bold uppercase tracking-wider text-slate-500">{s.section}</div>
          <div className="space-y-1.5">
            {s.items.map((i) => (
              <button
                key={i.label}
                disabled={i.soon}
                onClick={() => onAdd(i)}
                className={`flex w-full items-center gap-2 rounded border px-2 py-1.5 text-left text-[11px] ${i.soon ? 'cursor-not-allowed border-dashed border-[#2a3459] text-slate-500' : 'border-[#27304f] bg-[#141b33] text-slate-200 hover:bg-[#1b2447]'}`}
              >
                <span>{i.icon}</span>
                <span className="flex-1">{i.label}</span>
                {i.soon && <span className="rounded bg-violet-700 px-1 text-[8px] font-bold text-white">SOON</span>}
              </button>
            ))}
          </div>
        </div>
      ))}
    </aside>
  );
}

function Properties({ node }: { node?: Node<SimNodeData> }) {
  return (
    <aside className="w-[280px] shrink-0 border-l border-[#1d2745] bg-[#0d1328] p-4">
      <div className="mb-4 text-[11px] font-bold tracking-wider text-slate-300">PROPERTIES</div>
      {!node ? (
        <p className="mt-8 text-center text-slate-500">No element selected.</p>
      ) : (
        <div className="space-y-3">
          <label className="block text-[10px] uppercase text-slate-500">Name
            <input className="btn mt-1 block w-full" value={node.data.title} readOnly />
          </label>
          <label className="block text-[10px] uppercase text-slate-500">Kind
            <input className="btn mt-1 block w-full" value={node.data.kind} readOnly />
          </label>
          <label className="block text-[10px] uppercase text-slate-500">Summary
            <textarea className="btn mt-1 block w-full" rows={3} value={node.data.subtitle} readOnly />
          </label>
          <p className="text-[10px] text-slate-500">Editing is not wired up yet.</p>
        </div>
      )}
    </aside>
  );
}

let counter = 0;

function Canvas() {
  const [nodes, setNodes, onNodesChange] = useNodesState(INITIAL_NODES);
  const [edges, setEdges, onEdgesChange] = useEdgesState(INITIAL_EDGES);
  const [selectedId, setSelectedId] = useState<string>();
  const onConnect = useCallback((c: Connection) => setEdges((es) => addEdge({ ...c, label: 'GET', style: { stroke: '#3b82f6' } }, es)), [setEdges]);
  const selected = nodes.find((x) => x.id === selectedId);

  const add = (item: (typeof PALETTE)[number]['items'][number]) => {
    counter += 1;
    setNodes((ns) => [...ns, { id: `new-${counter}`, type: 'sim', position: { x: 80 + counter * 24, y: 80 + counter * 24 }, data: { title: item.label, subtitle: item.subtitle, kind: item.kind, icon: item.icon } }]);
  };

  return (
    <div className="flex h-full flex-col">
      <Toolbar />
      <div className="flex min-h-0 flex-1">
        <Palette onAdd={add} />
        <main className="min-w-0 flex-1">
          <ReactFlow
            nodes={nodes} edges={edges} nodeTypes={nodeTypes}
            onNodesChange={onNodesChange} onEdgesChange={onEdgesChange} onConnect={onConnect}
            onNodeClick={(_, n) => setSelectedId(n.id)} onPaneClick={() => setSelectedId(undefined)}
            fitView colorMode="dark" minZoom={0.2}
          >
            <Background variant={BackgroundVariant.Dots} gap={22} color="#26304f" />
            <Controls showInteractive={false} />
            <MiniMap pannable zoomable nodeColor={(n) => KIND_COLOR[(n.data as SimNodeData).kind]} maskColor="#0b102099" />
          </ReactFlow>
        </main>
        <Properties node={selected} />
      </div>
    </div>
  );
}

export function App() {
  return (
    <ReactFlowProvider>
      <Canvas />
    </ReactFlowProvider>
  );
}
