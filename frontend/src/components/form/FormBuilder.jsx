import { useState } from 'react';
import {
  Plus,
  GripVertical,
  ArrowUp,
  ArrowDown,
  Copy,
  Trash2,
  Eye,
  SlidersHorizontal,
  Sparkles,
} from 'lucide-react';
import { FIELD_TYPES, createFieldInstance, generateFieldId } from './fieldTypes';
import FormRenderer from './FormRenderer';
import Badge from '../common/Badge';

function FieldCardAppearance({ field }) {
  return (
    <div className="space-y-1.5 pointer-events-none">
      <div className="flex items-center justify-between gap-2">
        <span className="text-sm font-medium text-white">
          {field.label || 'Untitled Field'}
          {field.required && <span className="ml-1 font-bold text-[#f5a623]">*</span>}
        </span>
        <span className="text-[10px] font-mono uppercase px-1.5 py-0.5 bg-[#1c1c21] border border-white/10 rounded text-zinc-400">
          {field.type}
        </span>
      </div>

      {['text', 'email', 'phone', 'number', 'date'].includes(field.type) && (
        <div className="w-full px-3 py-2 text-xs border border-white/12 rounded-lg bg-[#1c1c21] text-zinc-500">
          {field.placeholder || (field.type === 'date' ? 'YYYY-MM-DD' : 'Input field')}
        </div>
      )}

      {field.type === 'textarea' && (
        <div className="w-full px-3 py-2 h-14 text-xs border border-white/12 rounded-lg bg-[#1c1c21] text-zinc-500">
          {field.placeholder || 'Multi-line text area'}
        </div>
      )}

      {field.type === 'dropdown' && (
        <div className="w-full px-3 py-2 text-xs border border-white/12 rounded-lg bg-[#1c1c21] text-zinc-400 flex items-center justify-between">
          <span>{field.placeholder || 'Select an option'}</span>
          <span className="text-[10px]">({(field.options || []).length} options)</span>
        </div>
      )}

      {field.type === 'radio' && (
        <div className="space-y-1.5">
          {(field.options || []).map((opt, idx) => (
            <div
              key={`${opt}-${idx}`}
              className="flex items-center gap-2 px-3 py-1.5 border border-white/10 rounded-lg text-xs text-zinc-300 bg-[#1c1c21]"
            >
              <span className="h-3.5 w-3.5 rounded-full border border-zinc-500 inline-block" />
              <span>{opt}</span>
            </div>
          ))}
        </div>
      )}

      {field.type === 'checkbox' && (
        <div className="space-y-1.5">
          {(field.options || []).length > 0 ? (
            field.options.map((opt, idx) => (
              <div
                key={`${opt}-${idx}`}
                className="flex items-center gap-2 px-3 py-1.5 border border-white/10 rounded-lg text-xs text-zinc-300 bg-[#1c1c21]"
              >
                <span className="h-3.5 w-3.5 rounded-xs border border-zinc-500 inline-block" />
                <span>{opt}</span>
              </div>
            ))
          ) : (
            <div className="flex items-center gap-2 px-3 py-1.5 border border-white/10 rounded-lg text-xs text-zinc-300 bg-[#1c1c21]">
              <span className="h-3.5 w-3.5 rounded-xs border border-zinc-500 inline-block" />
              <span>{field.placeholder || 'Confirmation checkbox'}</span>
            </div>
          )}
        </div>
      )}

      {field.type === 'file' && (
        <div className="px-3 py-3 border border-dashed border-white/15 rounded-lg bg-[#1c1c21]/70 text-center text-[11px] text-zinc-400">
          File Upload ({(field.allowedFileTypes || []).join(', ') || '.pdf'}) • Max{' '}
          {field.maxFileSizeMB || 5} MB
        </div>
      )}

      {field.helpText && <p className="text-[11px] text-zinc-400">{field.helpText}</p>}
    </div>
  );
}

export default function FormBuilder({ fields = [], onChange, onSaveForm = null, savingForm = false }) {
  const [selectedFieldId, setSelectedFieldId] = useState(() => fields[0]?.fieldId || null);
  const [centerMode, setCenterMode] = useState('design'); // 'design' | 'interactive'
  const [draggedNewType, setDraggedNewType] = useState(null);
  const [draggedFieldIndex, setDraggedFieldIndex] = useState(null);
  const [newOptionText, setNewOptionText] = useState('');

  const selectedField = fields.find((f) => f.fieldId === selectedFieldId) || null;

  const addField = (type, insertAtIndex = null) => {
    const newField = createFieldInstance(type, fields);
    const next = [...fields];
    if (insertAtIndex !== null && insertAtIndex >= 0 && insertAtIndex <= next.length) {
      next.splice(insertAtIndex, 0, newField);
    } else {
      next.push(newField);
    }
    onChange(next);
    setSelectedFieldId(newField.fieldId);
    setCenterMode('design');
  };

  const addStarterTemplate = () => {
    let working = [...fields];
    const starterSpecs = [
      { type: 'text', label: 'Full Name', placeholder: 'Enter your full name', required: true, minLength: 2 },
      { type: 'number', label: 'PRN', placeholder: 'Enter your PRN', required: true },
      { type: 'number', label: 'Mobile Number', placeholder: 'Enter your 10-digit mobile number', required: true },
      {
        type: 'dropdown',
        label: 'Department',
        required: true,
        options: [
          'Computer Science',
          'Information Technology',
          'Electronics and Telecommunication',
          'Robotics and Automation',
          'Mechatronics',
          'Mechanical',
          'Civil',
          'other',
        ],
      },
    ];

    for (const spec of starterSpecs) {
      const base = createFieldInstance(spec.type, working);
      working.push({ ...base, ...spec });
    }
    onChange(working);
    setSelectedFieldId(working[working.length - 1]?.fieldId || null);
    setCenterMode('design');
  };

  const updateSelectedField = (patch) => {
    if (!selectedField) return;
    const next = fields.map((f) => (f.fieldId === selectedField.fieldId ? { ...f, ...patch } : f));
    onChange(next);
  };

  const deleteField = (fieldId) => {
    const idx = fields.findIndex((f) => f.fieldId === fieldId);
    const next = fields.filter((f) => f.fieldId !== fieldId);
    onChange(next);
    if (selectedFieldId === fieldId) {
      const fallback = next[idx] || next[idx - 1] || null;
      setSelectedFieldId(fallback ? fallback.fieldId : null);
    }
  };

  const duplicateField = (fieldId) => {
    const idx = fields.findIndex((f) => f.fieldId === fieldId);
    if (idx === -1) return;
    const source = fields[idx];
    const copy = {
      ...structuredClone(source),
      fieldId: generateFieldId(fields),
      label: `${source.label} (Copy)`,
    };
    const next = [...fields];
    next.splice(idx + 1, 0, copy);
    onChange(next);
    setSelectedFieldId(copy.fieldId);
  };

  const moveField = (index, direction) => {
    const targetIndex = index + direction;
    if (targetIndex < 0 || targetIndex >= fields.length) return;
    const next = [...fields];
    const [moved] = next.splice(index, 1);
    next.splice(targetIndex, 0, moved);
    onChange(next);
  };

  const handleCanvasDrop = (e, targetIndex = null) => {
    e.preventDefault();
    if (draggedNewType) {
      addField(draggedNewType, targetIndex);
      setDraggedNewType(null);
      return;
    }
    if (draggedFieldIndex !== null && targetIndex !== null && draggedFieldIndex !== targetIndex) {
      const next = [...fields];
      const [moved] = next.splice(draggedFieldIndex, 1);
      next.splice(targetIndex, 0, moved);
      onChange(next);
    }
    setDraggedFieldIndex(null);
  };

  const handleAddOption = () => {
    if (!selectedField || !newOptionText.trim()) return;
    const current = selectedField.options || [];
    if (current.includes(newOptionText.trim())) {
      setNewOptionText('');
      return;
    }
    updateSelectedField({ options: [...current, newOptionText.trim()] });
    setNewOptionText('');
  };

  const handleUpdateOption = (index, value) => {
    const next = [...(selectedField?.options || [])];
    next[index] = value;
    updateSelectedField({ options: next });
  };

  const handleRemoveOption = (index) => {
    const next = (selectedField?.options || []).filter((_, i) => i !== index);
    updateSelectedField({ options: next });
  };

  const showPlaceholderProp = ['text', 'textarea', 'email', 'phone', 'number', 'dropdown', 'checkbox'].includes(
    selectedField?.type
  );
  const showOptionsProp = ['dropdown', 'radio', 'checkbox'].includes(selectedField?.type);
  const showLengthProps = ['text', 'textarea', 'email'].includes(selectedField?.type);
  const showNumberProps = selectedField?.type === 'number';
  const showFileProps = selectedField?.type === 'file';

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 bg-[#141417] border border-white/10 rounded-xl px-4 py-3">
        <div>
          <h3 className="text-sm font-semibold text-white">Visual Registration Form Builder</h3>
          <p className="text-xs text-zinc-400">
            Add fields from the left palette, reorder in the center canvas, and configure rules on the right.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={addStarterTemplate}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-white/15 rounded-lg bg-[#1c1c21] text-white hover:border-[#f5a623] cursor-pointer"
          >
            <Sparkles className="h-3.5 w-3.5 text-[#f5a623]" />
            Add Student Essentials
          </button>

          <div className="inline-flex rounded-lg border border-white/15 overflow-hidden bg-[#1c1c21]">
            <button
              type="button"
              onClick={() => setCenterMode('design')}
              className={`px-3 py-1.5 text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer ${
                centerMode === 'design'
                  ? 'bg-gradient-to-r from-[#f5a623] via-[#f0603a] to-[#e91e8c] text-white'
                  : 'text-zinc-300 hover:bg-white/5 hover:text-white'
              }`}
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
              Builder
            </button>
            <button
              type="button"
              onClick={() => setCenterMode('interactive')}
              className={`px-3 py-1.5 text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer ${
                centerMode === 'interactive'
                  ? 'bg-gradient-to-r from-[#f5a623] via-[#f0603a] to-[#e91e8c] text-white'
                  : 'text-zinc-300 hover:bg-white/5 hover:text-white'
              }`}
            >
              <Eye className="h-3.5 w-3.5" />
              Live Preview
            </button>
          </div>

          {onSaveForm && (
            <button
              type="button"
              onClick={onSaveForm}
              disabled={savingForm}
              className="px-3.5 py-1.5 text-xs font-semibold text-white rounded-lg hover:opacity-90 disabled:opacity-45 cursor-pointer"
              style={{
                background: 'linear-gradient(135deg, #f5a623 0%, #f0603a 50%, #e91e8c 100%)',
              }}
            >
              {savingForm ? 'Saving...' : 'Save Form'}
            </button>
          )}
        </div>
      </div>

      {/* Three-panel layout */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
        {/* LEFT PANEL: Available Fields */}
        <div className="xl:col-span-3 bg-[#141417] border border-white/10 rounded-xl p-4">
          <div className="flex items-center justify-between mb-3">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-zinc-300">
              Available Fields
            </h4>
            <span className="text-[11px] text-zinc-500">Click or drag</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-1 gap-2">
            {FIELD_TYPES.map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.type}
                  type="button"
                  draggable
                  onDragStart={() => {
                    setDraggedNewType(item.type);
                    setDraggedFieldIndex(null);
                  }}
                  onDragEnd={() => setDraggedNewType(null)}
                  onClick={() => addField(item.type)}
                  className="w-full text-left px-3 py-2.5 border border-white/10 rounded-lg bg-[#1c1c21] hover:border-[#f5a623]/60 hover:bg-[#1c1c21]/80 transition-colors flex items-center justify-between gap-2 group cursor-pointer"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="h-7 w-7 rounded bg-black border border-white/10 flex items-center justify-center shrink-0 text-zinc-300 group-hover:text-[#f5a623] group-hover:border-[#f5a623]/40 transition-colors">
                      <Icon className="h-3.5 w-3.5" />
                    </div>
                    <div className="min-w-0">
                      <span className="block text-xs font-medium text-white truncate">
                        {item.label}
                      </span>
                      <span className="block text-[10px] text-zinc-400 truncate">
                        {item.description}
                      </span>
                    </div>
                  </div>
                  <Plus className="h-3.5 w-3.5 text-zinc-500 group-hover:text-[#f5a623] shrink-0" />
                </button>
              );
            })}
          </div>
        </div>

        {/* CENTER PANEL: Form Preview / Design Canvas */}
        <div
          className="xl:col-span-5 bg-[#141417] border border-white/10 rounded-xl p-4 min-h-[540px]"
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => handleCanvasDrop(e, fields.length)}
        >
          <div className="flex items-center justify-between mb-4 pb-3 border-b border-white/10">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-zinc-300">
              {centerMode === 'design' ? 'Form Preview Canvas' : 'Interactive Form Preview'}
            </h4>
            <Badge variant="subtle">{fields.length} Field{fields.length === 1 ? '' : 's'}</Badge>
          </div>

          {centerMode === 'interactive' ? (
            <div className="p-2">
              <FormRenderer fields={fields} previewMode theme="dark" />
            </div>
          ) : fields.length === 0 ? (
            <div className="border border-dashed border-white/15 bg-black/40 rounded-xl py-16 px-6 text-center">
              <p className="text-sm font-medium text-white">Your registration form is empty</p>
              <p className="text-xs text-zinc-400 mt-1 max-w-xs mx-auto">
                Click or drag any field type from the left panel to begin building this event’s custom form.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {fields.map((field, index) => {
                const isSelected = field.fieldId === selectedFieldId;
                return (
                  <div
                    key={field.fieldId}
                    draggable
                    onDragStart={() => {
                      setDraggedFieldIndex(index);
                      setDraggedNewType(null);
                    }}
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={(e) => {
                      e.stopPropagation();
                      handleCanvasDrop(e, index);
                    }}
                    onClick={() => setSelectedFieldId(field.fieldId)}
                    className={`group rounded-xl border p-3.5 transition-all cursor-pointer ${
                      isSelected
                        ? 'border-[#f5a623] bg-black/70 ring-1 ring-[#f5a623]/40'
                        : 'border-white/10 bg-black/40 hover:border-white/25'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 pb-2 mb-2 border-b border-white/10">
                      <div className="flex items-center gap-1.5 text-[11px] text-zinc-500">
                        <GripVertical className="h-3.5 w-3.5 cursor-grab" />
                        <span className="font-mono">{field.fieldId}</span>
                      </div>

                      <div
                        className="flex items-center gap-1"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <button
                          type="button"
                          onClick={() => moveField(index, -1)}
                          disabled={index === 0}
                          title="Move up"
                          className="p-1 rounded text-zinc-400 hover:text-white hover:bg-white/10 disabled:opacity-30 cursor-pointer"
                        >
                          <ArrowUp className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => moveField(index, 1)}
                          disabled={index === fields.length - 1}
                          title="Move down"
                          className="p-1 rounded text-zinc-400 hover:text-white hover:bg-white/10 disabled:opacity-30 cursor-pointer"
                        >
                          <ArrowDown className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => duplicateField(field.fieldId)}
                          title="Duplicate field"
                          className="p-1 rounded text-zinc-400 hover:text-white hover:bg-white/10 cursor-pointer"
                        >
                          <Copy className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => deleteField(field.fieldId)}
                          title="Delete field"
                          className="p-1 rounded text-zinc-400 hover:text-rose-300 hover:bg-white/10 cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>

                    <FieldCardAppearance field={field} />
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* RIGHT PANEL: Field Properties */}
        <div className="xl:col-span-4 bg-[#141417] border border-white/10 rounded-xl p-4">
          <div className="flex items-center justify-between mb-4 pb-3 border-b border-white/10">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-zinc-300">
              Field Properties
            </h4>
            {selectedField && (
              <span className="text-[11px] font-mono text-[#f5a623]">
                {selectedField.fieldId}
              </span>
            )}
          </div>

          {!selectedField ? (
            <div className="py-12 text-center text-xs text-zinc-500">
              Select any field in the center preview to configure its label, validation, and options.
            </div>
          ) : (
            <div className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-zinc-300 mb-1">
                  Field Label
                </label>
                <input
                  type="text"
                  value={selectedField.label || ''}
                  onChange={(e) => updateSelectedField({ label: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-white/12 bg-[#1c1c21] text-white rounded-lg focus:outline-none focus:border-[#f5a623]"
                />
              </div>

              {showPlaceholderProp && (
                <div>
                  <label className="block text-xs font-medium text-zinc-300 mb-1">
                    {selectedField.type === 'checkbox' && !(selectedField.options || []).length
                      ? 'Checkbox Text'
                      : 'Placeholder'}
                  </label>
                  <input
                    type="text"
                    value={selectedField.placeholder || ''}
                    onChange={(e) => updateSelectedField({ placeholder: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-white/12 bg-[#1c1c21] text-white rounded-lg focus:outline-none focus:border-[#f5a623]"
                  />
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-zinc-300 mb-1">
                  Help Text
                </label>
                <input
                  type="text"
                  value={selectedField.helpText || ''}
                  placeholder="Optional guidance shown below the input"
                  onChange={(e) => updateSelectedField({ helpText: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-white/12 bg-[#1c1c21] text-white placeholder:text-zinc-500 rounded-lg focus:outline-none focus:border-[#f5a623]"
                />
              </div>

              {selectedField.type !== 'file' && selectedField.type !== 'checkbox' && (
                <div>
                  <label className="block text-xs font-medium text-zinc-300 mb-1">
                    Default Value
                  </label>
                  <input
                    type={selectedField.type === 'number' ? 'number' : 'text'}
                    value={selectedField.defaultValue ?? ''}
                    onChange={(e) => updateSelectedField({ defaultValue: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-white/12 bg-[#1c1c21] text-white rounded-lg focus:outline-none focus:border-[#f5a623]"
                  />
                </div>
              )}

              <label className="flex items-center justify-between px-3 py-2.5 border border-white/10 rounded-lg bg-[#1c1c21] cursor-pointer">
                <div>
                  <span className="block text-xs font-semibold text-white">Required Field</span>
                  <span className="block text-[11px] text-zinc-400">
                    Students must complete this before submitting
                  </span>
                </div>
                <input
                  type="checkbox"
                  checked={Boolean(selectedField.required)}
                  onChange={(e) => updateSelectedField({ required: e.target.checked })}
                  className="accent-[#f5a623] h-4 w-4"
                />
              </label>

              {showOptionsProp && (
                <div className="pt-2 border-t border-white/10 space-y-2.5">
                  <label className="block text-xs font-semibold text-white">
                    Options
                  </label>
                  <div className="space-y-1.5">
                    {(selectedField.options || []).map((opt, idx) => (
                      <div key={idx} className="flex items-center gap-1.5">
                        <input
                          type="text"
                          value={opt}
                          onChange={(e) => handleUpdateOption(idx, e.target.value)}
                          className="flex-1 px-2.5 py-1.5 text-xs border border-white/12 bg-[#1c1c21] text-white rounded focus:outline-none focus:border-[#f5a623]"
                        />
                        <button
                          type="button"
                          onClick={() => handleRemoveOption(idx)}
                          className="p-1.5 border border-white/12 rounded text-zinc-400 hover:text-rose-300 hover:border-rose-400 cursor-pointer"
                          title="Remove option"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                  <div className="flex items-center gap-1.5">
                    <input
                      type="text"
                      value={newOptionText}
                      onChange={(e) => setNewOptionText(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          handleAddOption();
                        }
                      }}
                      placeholder="Add new option..."
                      className="flex-1 px-2.5 py-1.5 text-xs border border-white/12 bg-[#1c1c21] text-white placeholder:text-zinc-500 rounded focus:outline-none focus:border-[#f5a623]"
                    />
                    <button
                      type="button"
                      onClick={handleAddOption}
                      className="px-3 py-1.5 text-xs font-semibold text-white rounded cursor-pointer hover:opacity-90"
                      style={{
                        background: 'linear-gradient(135deg, #f5a623 0%, #f0603a 50%, #e91e8c 100%)',
                      }}
                    >
                      Add
                    </button>
                  </div>
                </div>
              )}

              {showLengthProps && (
                <div className="pt-2 border-t border-white/10 grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-zinc-300 mb-1">
                      Min Length
                    </label>
                    <input
                      type="number"
                      min="0"
                      value={selectedField.minLength ?? ''}
                      onChange={(e) =>
                        updateSelectedField({
                          minLength: e.target.value === '' ? null : Number(e.target.value),
                        })
                      }
                      className="w-full px-3 py-1.5 text-sm border border-white/12 bg-[#1c1c21] text-white rounded-lg focus:outline-none focus:border-[#f5a623]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-zinc-300 mb-1">
                      Max Length
                    </label>
                    <input
                      type="number"
                      min="1"
                      value={selectedField.maxLength ?? ''}
                      onChange={(e) =>
                        updateSelectedField({
                          maxLength: e.target.value === '' ? null : Number(e.target.value),
                        })
                      }
                      className="w-full px-3 py-1.5 text-sm border border-white/12 bg-[#1c1c21] text-white rounded-lg focus:outline-none focus:border-[#f5a623]"
                    />
                  </div>
                </div>
              )}

              {showNumberProps && (
                <div className="pt-2 border-t border-white/10 grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-zinc-300 mb-1">
                      Minimum Value
                    </label>
                    <input
                      type="number"
                      value={selectedField.min ?? ''}
                      onChange={(e) =>
                        updateSelectedField({
                          min: e.target.value === '' ? null : Number(e.target.value),
                        })
                      }
                      className="w-full px-3 py-1.5 text-sm border border-white/12 bg-[#1c1c21] text-white rounded-lg focus:outline-none focus:border-[#f5a623]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-zinc-300 mb-1">
                      Maximum Value
                    </label>
                    <input
                      type="number"
                      value={selectedField.max ?? ''}
                      onChange={(e) =>
                        updateSelectedField({
                          max: e.target.value === '' ? null : Number(e.target.value),
                        })
                      }
                      className="w-full px-3 py-1.5 text-sm border border-white/12 bg-[#1c1c21] text-white rounded-lg focus:outline-none focus:border-[#f5a623]"
                    />
                  </div>
                </div>
              )}

              {showFileProps && (
                <div className="pt-2 border-t border-white/10 space-y-3">
                  <div>
                    <label className="block text-xs font-medium text-zinc-300 mb-1">
                      Allowed Extensions (comma-separated)
                    </label>
                    <input
                      type="text"
                      value={(selectedField.allowedFileTypes || []).join(', ')}
                      placeholder=".pdf, .png, .jpg"
                      onChange={(e) =>
                        updateSelectedField({
                          allowedFileTypes: e.target.value
                            .split(',')
                            .map((s) => s.trim())
                            .filter(Boolean),
                        })
                      }
                      className="w-full px-3 py-1.5 text-sm border border-white/12 bg-[#1c1c21] text-white placeholder:text-zinc-500 rounded-lg focus:outline-none focus:border-[#f5a623]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-zinc-300 mb-1">
                      Max File Size (MB)
                    </label>
                    <input
                      type="number"
                      min="0.5"
                      max="25"
                      step="0.5"
                      value={selectedField.maxFileSizeMB ?? 5}
                      onChange={(e) =>
                        updateSelectedField({
                          maxFileSizeMB: Number(e.target.value) || 5,
                        })
                      }
                      className="w-full px-3 py-1.5 text-sm border border-white/12 bg-[#1c1c21] text-white rounded-lg focus:outline-none focus:border-[#f5a623]"
                    />
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
