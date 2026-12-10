import { X } from 'lucide-react';
import { COPY_FIELDS, COPY_PRESETS, DEFAULT_TEMPLATE, formatPart, type CopyablePart } from '../Utils/partCopy';

interface Props {
  template: string;
  onChange: (template: string) => void;
  sample: CopyablePart | null;
  onClose: () => void;
}

// Editor del formato con que se copia cada pieza, con vista previa
export default function CopyFormatPanel({ template, onChange, sample, onClose }: Props) {
  const insert = (key: string) => onChange(template.endsWith('\n') || !template ? `${template}${key}` : `${template} ${key}`);

  return (
    <div className="bg-[#1a1a1a] border border-gray-700 rounded-lg p-4 space-y-3">
      <div className="flex items-center justify-between">
        <p className="text-sm font-semibold text-white">Formato para copiar</p>
        <button onClick={onClose} className="text-gray-400 hover:text-white"><X size={16} /></button>
      </div>

      <div className="flex flex-wrap gap-2">
        {COPY_PRESETS.map(p => (
          <button
            key={p.label}
            onClick={() => onChange(p.template)}
            className={`px-2.5 py-1 rounded-full text-xs border ${template === p.template ? 'border-kawa-green bg-kawa-green/15 text-kawa-green' : 'border-gray-700 text-gray-300 hover:border-gray-500'}`}
          >
            {p.label}
          </button>
        ))}
      </div>

      <div className="grid md:grid-cols-2 gap-3">
        <div className="space-y-2">
          <textarea
            value={template}
            onChange={e => onChange(e.target.value)}
            rows={5}
            className="w-full bg-[#111] border border-gray-700 text-white text-sm rounded-lg px-3 py-2 font-mono focus:border-kawa-green outline-none"
          />
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] text-gray-500">Agregar:</span>
            {COPY_FIELDS.map(f => (
              <button key={f.key} onClick={() => insert(f.key)} className="px-2 py-0.5 rounded bg-gray-800 text-gray-200 text-[11px] font-mono hover:bg-gray-700">
                {f.key}
              </button>
            ))}
            <button onClick={() => onChange(DEFAULT_TEMPLATE)} className="ml-auto text-[11px] text-gray-500 hover:text-white">Volver al de siempre</button>
          </div>
        </div>
        <div>
          <p className="text-[11px] uppercase tracking-wider text-gray-500 mb-1">Así se copia</p>
          <pre className="bg-[#111] border border-gray-800 rounded-lg px-3 py-2 text-sm text-gray-200 whitespace-pre-wrap font-sans min-h-[120px]">
            {sample ? formatPart(template, sample) : 'Marca o busca una pieza para ver el ejemplo'}
          </pre>
          <p className="text-[11px] text-gray-500 mt-1">Queda guardado en este navegador. Los *asteriscos* salen en negrita en WhatsApp.</p>
        </div>
      </div>
    </div>
  );
}
