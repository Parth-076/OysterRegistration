import { Inbox } from 'lucide-react';

export default function EmptyState({ title, description, action = null, icon: Icon = Inbox }) {
  return (
    <div className="border border-dashed border-white/20 bg-black rounded-xl p-10 text-center flex flex-col items-center justify-center">
      <div className="h-10 w-10 rounded-lg border border-white/20 bg-black flex items-center justify-center mb-3">
        <Icon className="h-5 w-5 text-orange-500" />
      </div>
      <h3 className="text-sm font-semibold text-white">{title}</h3>
      {description && <p className="text-sm text-white/60 mt-1 max-w-md">{description}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}
