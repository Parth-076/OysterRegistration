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
        <span className="text-sm font-medium text-black">
          {field.label || 'Untitled Field'}
          {field.required && <span className="ml-1 font-bold">*</span>}
        </span>
        <span className="text-[10px] font-mono uppercase px-1.5 py-0.5 bg-neutral-100 border border-neutral-200 rounded text-neutral-600">
          {field.type}
        </span>
      </div>

      {['text', 'email', 'phone', 'number', 'date'].includes(field.type) && (
        <div className="w-full px-3 py-2 text-xs border border-neutral-300 rounded-md bg-white text-neutral-400">
          {field.placeholder || (field.type === 'date' ? 'YYYY-MM-DD' : 'Input field')}
        </div>
      )}

      {field.type === 'textarea' && (
        <div className="w-full px-3 py-2 h-14 text-xs border border-neutral-300 rounded-md bg-white text-neutral-400">
          {field.placeholder || 'Multi-line text area'}
        </div>
      )}

      {field.type === 'dropdown' && (
        <div className="w-full px-3 py-2 text-xs border border-neutral-300 rounded-md bg-white text-neutral-500 flex items-center justify-between">
          <span>{field.placeholder || 'Select an option'}</span>
          <span className="text-[10px]">({(field.options || []).length} options)</span>
        </div>
      )}

      {field.type === 'radio' && (
        <div className="space-y-1.5">
          {(field.options || []).map((opt, idx) => (
            <div
              key={`${opt}-${idx}`}
              className="flex items-center gap-2 px-3 py-1.5 border border-neutral-200 rounded text-xs text-neutral-700 bg-white"
            >
              <span className="h-3.5 w-3.5 rounded-full border border-neutral-400 inline-block" />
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
                className="flex items-center gap-2 px-3 py-1.5 border border-neutral-200 rounded text-xs text-neutral-700 bg-white"
              >
                <span className="h-3.5 w-3.5 rounded-xs border border-neutral-400 inline-block" />
                <span>{opt}</span>
              </div>
            ))
          ) : (
            <div className="flex items-center gap-2 px-3 py-1.5 border border-neutral-200 rounded text-xs text-neutral-700 bg-white">
              <span className="h-3.5 w-3.5 rounded-xs border border-neutral-400 inline-block" />
              <span>{field.placeholder || 'Confirmation checkbox'}</span>
            </div>
          )}
        </div>
      )}

      {field.type === 'file' && (
        <div className="px-3 py-3 border border-dashed border-neutral-300 rounded-md bg-neutral-50 text-center text-[11px] text-neutral-500">
          File Upload ({(field.allowedFileTypes || []).join(', ') || '.pdf'}) • Max{' '}
          {field.maxFileSizeMB || 5} MB
        </div>
      )}

      {field.helpText && <p className="text-[11px] text-neutral-500">{field.helpText}</p>}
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
      { type: 'email', label: 'Email Address', placeholder: 'student@college.edu', required: true },
      { type: 'phone', label: 'Phone Number', placeholder: '+91 98765 43210', required: true },
      {
        type: 'dropdown',
        label: 'Department',
        required: true,
        options: ['Computer Science', 'Information Technology', 'Electronics', 'Mechanical', 'Civil'],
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
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 bg-white border border-neutral-200 rounded-md px-4 py-3">
        <div>
          <h3 className="text-sm font-semibold text-black">Visual Registration Form Builder</h3>
          <p className="text-xs text-neutral-500">
            Add fields from the left palette, reorder in the center canvas, and configure rules on the right.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={addStarterTemplate}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-neutral-300 rounded-md bg-white text-black hover:border-black cursor-pointer"
          >
            <Sparkles className="h-3.5 w-3.5" />
            Add Student Essentials
          </button>

          <div className="inline-flex rounded-md border border-neutral-300 overflow-hidden">
            <button
              type="button"
              onClick={() => setCenterMode('design')}
              className={`px-3 py-1.5 text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer ${
                centerMode === 'design' ? 'bg-black text-white' : 'bg-white text-neutral-700 hover:bg-neutral-50'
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
                  ? 'bg-black text-white'
                  : 'bg-white text-neutral-700 hover:bg-neutral-50'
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
              className="px-3.5 py-1.5 text-xs font-medium bg-black text-white rounded-md hover:bg-neutral-800 disabled:bg-neutral-400 cursor-pointer"
            >
              {savingForm ? 'Saving...' : 'Save Form'}
            </button>
          )}
        </div>
      </div>

      {/* Three-panel layout */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
        {/* LEFT PANEL: Available Fields */}
        <div className="xl:col-span-3 bg-white border border-neutral-200 rounded-md p-4">
          <div className="flex items-center justify-between mb-3">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-neutral-700">
              Available Fields
            </h4>
            <span className="text-[11px] text-neutral-400">Click or drag</span>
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
                  className="w-full text-left px-3 py-2.5 border border-neutral-200 rounded-md bg-white hover:border-black hover:bg-neutral-50 transition-colors flex items-center justify-between gap-2 group cursor-pointer"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="h-7 w-7 rounded bg-neutral-100 border border-neutral-200 flex items-center justify-center shrink-0 group-hover:bg-black group-hover:text-white group-hover:border-black transition-colors">
                      <Icon className="h-3.5 w-3.5" />
                    </div>
                    <div className="min-w-0">
                      <span className="block text-xs font-medium text-black truncate">
                        {item.label}
                      </span>
                      <span className="block text-[10px] text-neutral-500 truncate">
                        {item.description}
                      </span>
                    </div>
                  </div>
                  <Plus className="h-3.5 w-3.5 text-neutral-400 group-hover:text-black shrink-0" />
                </button>
              );
            })}
          </div>
        </div>

        {/* CENTER PANEL: Form Preview / Design Canvas */}
        <div
          className="xl:col-span-5 bg-white border border-neutral-200 rounded-md p-4 min-h-[540px]"
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => handleCanvasDrop(e, fields.length)}
        >
          <div className="flex items-center justify-between mb-4 pb-3 border-b border-neutral-200">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-neutral-700">
              {centerMode === 'design' ? 'Form Preview Canvas' : 'Interactive Form Preview'}
            </h4>
            <Badge variant="subtle">{fields.length} Field{fields.length === 1 ? '' : 's'}</Badge>
          </div>

          {centerMode === 'interactive' ? (
            <div className="p-2">
              <FormRenderer fields={fields} previewMode />
            </div>
          ) : fields.length === 0 ? (
            <div className="border border-dashed border-neutral-300 bg-neutral-50 rounded-md py-16 px-6 text-center">
              <p className="text-sm font-medium text-black">Your registration form is empty</p>
              <p className="text-xs text-neutral-500 mt-1 max-w-xs mx-auto">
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
                    className={`group rounded-md border p-3.5 transition-all cursor-pointer ${
                      isSelected
                        ? 'border-black bg-neutral-50 ring-1 ring-black'
                        : 'border-neutral-200 bg-white hover:border-neutral-400'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 pb-2 mb-2 border-b border-neutral-100">
                      <div className="flex items-center gap-1.5 text-[11px] text-neutral-400">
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
                          className="p-1 rounded text-neutral-500 hover:text-black hover:bg-neutral-200 disabled:opacity-30 cursor-pointer"
                        >
                          <ArrowUp className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => moveField(index, 1)}
                          disabled={index === fields.length - 1}
                          title="Move down"
                          className="p-1 rounded text-neutral-500 hover:text-black hover:bg-neutral-200 disabled:opacity-30 cursor-pointer"
                        >
                          <ArrowDown className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => duplicateField(field.fieldId)}
                          title="Duplicate field"
                          className="p-1 rounded text-neutral-500 hover:text-black hover:bg-neutral-200 cursor-pointer"
                        >
                          <Copy className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => deleteField(field.fieldId)}
                          title="Delete field"
                          className="p-1 rounded text-neutral-500 hover:text-black hover:bg-neutral-200 cursor-pointer"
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
        <div className="xl:col-span-4 bg-white border border-neutral-200 rounded-md p-4">
          <div className="flex items-center justify-between mb-4 pb-3 border-b border-neutral-200">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-neutral-700">
              Field Properties
            </h4>
            {selectedField && (
              <span className="text-[11px] font-mono text-neutral-500">
                {selectedField.fieldId}
              </span>
            )}
          </div>

          {!selectedField ? (
            <div className="py-12 text-center text-xs text-neutral-500">
              Select any field in the center preview to configure its label, validation, and options.
            </div>
          ) : (
            <div className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-neutral-700 mb-1">
                  Field Label
                </label>
                <input
                  type="text"
                  value={selectedField.label || ''}
                  onChange={(e) => updateSelectedField({ label: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-neutral-300 rounded-md focus:outline-none focus:border-black"
                />
              </div>

              {showPlaceholderProp && (
                <div>
                  <label className="block text-xs font-medium text-neutral-700 mb-1">
                    {selectedField.type === 'checkbox' && !(selectedField.options || []).length
                      ? 'Checkbox Text'
                      : 'Placeholder'}
                  </label>
                  <input
                    type="text"
                    value={selectedField.placeholder || ''}
                    onChange={(e) => updateSelectedField({ placeholder: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-neutral-300 rounded-md focus:outline-none focus:border-black"
                  />
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-neutral-700 mb-1">
                  Help Text
                </label>
                <input
                  type="text"
                  value={selectedField.helpText || ''}
                  placeholder="Optional guidance shown below the input"
                  onChange={(e) => updateSelectedField({ helpText: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-neutral-300 rounded-md focus:outline-none focus:border-black"
                />
              </div>

              {selectedField.type !== 'file' && selectedField.type !== 'checkbox' && (
                <div>
                  <label className="block text-xs font-medium text-neutral-700 mb-1">
                    Default Value
                  </label>
                  <input
                    type={selectedField.type === 'number' ? 'number' : 'text'}
                    value={selectedField.defaultValue ?? ''}
                    onChange={(e) => updateSelectedField({ defaultValue: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-neutral-300 rounded-md focus:outline-none focus:border-black"
                  />
                </div>
              )}

              <label className="flex items-center justify-between px-3 py-2.5 border border-neutral-200 rounded-md bg-neutral-50 cursor-pointer">
                <div>
                  <span className="block text-xs font-semibold text-black">Required Field</span>
                  <span className="block text-[11px] text-neutral-500">
                    Students must complete this before submitting
                  </span>
                </div>
                <input
                  type="checkbox"
                  checked={Boolean(selectedField.required)}
                  onChange={(e) => updateSelectedField({ required: e.target.checked })}
                  className="accent-black h-4 w-4"
                />
              </label>

              {showOptionsProp && (
                <div className="pt-2 border-t border-neutral-200 space-y-2.5">
                  <label className="block text-xs font-semibold text-black">
                    Options
                  </label>
                  <div className="space-y-1.5">
                    {(selectedField.options || []).map((opt, idx) => (
                      <div key={idx} className="flex items-center gap-1.5">
                        <input
                          type="text"
                          value={opt}
                          onChange={(e) => handleUpdateOption(idx, e.target.value)}
                          className="flex-1 px-2.5 py-1.5 text-xs border border-neutral-300 rounded focus:outline-none focus:border-black"
                        />
                        <button
                          type="button"
                          onClick={() => handleRemoveOption(idx)}
                          className="p-1.5 border border-neutral-200 rounded text-neutral-500 hover:text-black hover:border-black cursor-pointer"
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
                      className="flex-1 px-2.5 py-1.5 text-xs border border-neutral-300 rounded focus:outline-none focus:border-black"
                    />
                    <button
                      type="button"
                      onClick={handleAddOption}
                      className="px-3 py-1.5 text-xs font-medium bg-black text-white rounded hover:bg-neutral-800 cursor-pointer"
                    >
                      Add
                    </button>
                  </div>
                </div>
              )}

              {showLengthProps && (
                <div className="pt-2 border-t border-neutral-200 grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-neutral-700 mb-1">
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
                      className="w-full px-3 py-1.5 text-sm border border-neutral-300 rounded-md focus:outline-none focus:border-black"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-neutral-700 mb-1">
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
                      className="w-full px-3 py-1.5 text-sm border border-neutral-300 rounded-md focus:outline-none focus:border-black"
                    />
                  </div>
                </div>
              )}

              {showNumberProps && (
                <div className="pt-2 border-t border-neutral-200 grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-neutral-700 mb-1">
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
                      className="w-full px-3 py-1.5 text-sm border border-neutral-300 rounded-md focus:outline-none focus:border-black"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-neutral-700 mb-1">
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
                      className="w-full px-3 py-1.5 text-sm border border-neutral-300 rounded-md focus:outline-none focus:border-black"
                    />
                  </div>
                </div>
              )}

              {showFileProps && (
                <div className="pt-2 border-t border-neutral-200 space-y-3">
                  <div>
                    <label className="block text-xs font-medium text-neutral-700 mb-1">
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
                      className="w-full px-3 py-1.5 text-sm border border-neutral-300 rounded-md focus:outline-none focus:border-black"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-neutral-700 mb-1">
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
                      className="w-full px-3 py-1.5 text-sm border border-neutral-300 rounded-md focus:outline-none focus:border-black"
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
