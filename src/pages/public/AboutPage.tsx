import { Award, Clock, ShieldCheck, Truck } from 'lucide-react';
import { Link } from 'react-router-dom';
import { ImageWithFallback } from '../../components/ImageWithFallback.tsx';

export function AboutPage() {
  return (
    <div className="bg-[#FFF9F3] py-12">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 space-y-12">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-8 items-center">
          <div>
            <p className="text-xs font-semibold text-[#F47738]">About CraveO</p>
            <h1 className="mt-2 text-3xl sm:text-4xl font-bold text-[#17243A] font-display leading-tight">
              Connecting neighborhood kitchens with hungry households.
            </h1>
            <p className="mt-4 text-sm sm:text-base text-[#17243A]/75 leading-relaxed">
              CraveO ("Cravings Delivered to Your Doorstep") is a full-stack online food ordering
              and delivery orchestration platform uniting Customers, Restaurant Owners, Delivery
              Partners, and Platform Administrators in one cohesive system.
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <Link
                to="/restaurants"
                className="px-5 py-2.5 rounded-xl bg-[#F47738] text-white text-sm font-semibold hover:bg-[#DF6426] transition-colors"
              >
                Explore Restaurants
              </Link>
              <Link
                to="/register"
                className="px-5 py-2.5 rounded-xl border border-[#17243A]/15 bg-white text-sm font-semibold text-[#17243A] hover:bg-[#FFE7D5]/40 transition-colors"
              >
                Partner With CraveO
              </Link>
            </div>
          </div>
          <div className="rounded-2xl overflow-hidden border border-[#17243A]/10 aspect-[4/3]">
            <ImageWithFallback
              src="/src/assets/images/dish_artisan_pizza_1796194079348.jpg"
              alt="Fresh wood-fired pizza prepared by a CraveO partner kitchen"
              className="w-full h-full object-cover"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="rounded-2xl bg-white border border-[#17243A]/10 p-6">
            <h2 className="text-xl font-bold text-[#17243A] font-display">Our Mission</h2>
            <p className="mt-2 text-sm text-[#17243A]/75 leading-relaxed">
              To empower independent restaurants with reliable kitchen order tooling while giving
              customers transparent pricing, intelligent meal discovery, and dependable milestone
              tracking from oven to doorstep.
            </p>
          </div>
          <div className="rounded-2xl bg-white border border-[#17243A]/10 p-6">
            <h2 className="text-xl font-bold text-[#17243A] font-display">Our Vision</h2>
            <p className="mt-2 text-sm text-[#17243A]/75 leading-relaxed">
              A seamless urban culinary network where culinary craftsmanship, fair partner payouts,
              and conversational AI concierge guidance work together effortlessly.
            </p>
          </div>
        </div>

        <div>
          <h2 className="text-2xl font-bold text-[#17243A] font-display mb-6">
            Why Choose CraveO
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {[
              {
                icon: Award,
                title: 'Curated Kitchens',
                desc: 'Every restaurant partner goes through administrator verification before going live.',
              },
              {
                icon: Clock,
                title: 'Milestone Tracking',
                desc: 'Real status transitions from kitchen acceptance to pickup and doorstep handover.',
              },
              {
                icon: Truck,
                title: 'Dedicated Fleet',
                desc: 'Delivery partners control online availability and receive clear pickup/drop details.',
              },
              {
                icon: ShieldCheck,
                title: 'Role-Secured Access',
                desc: 'Protected accounts and backend authorization isolate customer, partner, and admin data.',
              },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.title}
                  className="rounded-2xl bg-white border border-[#17243A]/10 p-5"
                >
                  <Icon className="w-6 h-6 text-[#F47738]" />
                  <h3 className="mt-3 text-base font-bold text-[#17243A]">{item.title}</h3>
                  <p className="mt-1.5 text-xs text-[#17243A]/70 leading-relaxed">{item.desc}</p>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
