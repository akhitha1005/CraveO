import { Check, Clock, PackageCheck, Truck, Utensils } from 'lucide-react';
import type { OrderStatus } from '../shared/types.ts';

const STEPS: { status: OrderStatus; label: string; icon: typeof Clock }[] = [
  { status: 'Pending', label: 'Placed', icon: Clock },
  { status: 'Accepted', label: 'Accepted', icon: Check },
  { status: 'Preparing', label: 'Preparing', icon: Utensils },
  { status: 'Ready for Pickup', label: 'Ready', icon: PackageCheck },
  { status: 'Assigned', label: 'Assigned', icon: Truck },
  { status: 'Picked Up', label: 'Picked Up', icon: Truck },
  { status: 'Out for Delivery', label: 'On the Way', icon: Truck },
  { status: 'Delivered', label: 'Delivered', icon: Check },
];

export function OrderTimeline({ status }: { status: OrderStatus }) {
  if (status === 'Cancelled' || status === 'Rejected') {
    return (
      <div className="rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-800 font-medium">
        Order {status} — No active delivery in progress.
      </div>
    );
  }

  const activeIdx = STEPS.findIndex((s) => s.status === status);

  return (
    <div className="w-full overflow-x-auto pb-1">
      <div className="flex items-center justify-between min-w-[540px] gap-1">
        {STEPS.map((step, idx) => {
          const done = idx <= activeIdx;
          const isCurrent = idx === activeIdx;
          const Icon = step.icon;
          return (
            <div key={step.status} className="flex-1 flex flex-col items-center relative">
              {idx > 0 && (
                <div
                  className={`absolute top-3.5 -left-1/2 w-full h-0.5 ${
                    idx <= activeIdx ? 'bg-[#F47738]' : 'bg-[#17243A]/10'
                  }`}
                />
              )}
              <div
                className={`relative z-10 w-7 h-7 rounded-full flex items-center justify-center border text-xs transition-colors ${
                  isCurrent
                    ? 'bg-[#F47738] border-[#F47738] text-white'
                    : done
                    ? 'bg-[#FFE7D5] border-[#F47738] text-[#17243A]'
                    : 'bg-white border-[#17243A]/15 text-[#17243A]/40'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
              </div>
              <span
                className={`mt-1.5 text-[11px] font-medium whitespace-nowrap ${
                  done ? 'text-[#17243A]' : 'text-[#17243A]/45'
                }`}
              >
                {step.label}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
