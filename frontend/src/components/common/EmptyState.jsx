import { Inbox } from 'lucide-react';

export default function EmptyState({ title, description, action = null, icon: Icon = Inbox }) {
  return (
    <div className="border border-dashed border-neutral-300 bg-neutral-50 rounded-md p-10 text-center flex flex-col items-center justify-center">
      <div className="h-10 w-10 rounded-md border border-neutral-300 bg-white flex items-center justify-center mb-3">
        <Icon className="h-5 w-5 text-neutral-600" />
      </div>
      <h3 className="text-sm font-semibold text-black">{title}</h3>
      {description && <p className="text-sm text-neutral-600 mt-1 max-w-md">{description}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}
