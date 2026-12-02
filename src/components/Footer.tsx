import { Link } from 'react-router-dom';
import { CraveOLogo } from './CraveOLogo.tsx';

export function Footer() {
  return (
    <footer className="bg-[#17243A] text-white border-t border-white/10">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8">
        <div>
          <CraveOLogo variant="dark" size="md" />
          <p className="mt-3 text-sm text-white/75 leading-relaxed">
            Cravings Delivered to Your Doorstep. Fresh meals from curated local kitchens, tracked transparently from kitchen prep to your door.
          </p>
        </div>

        <div>
          <h4 className="text-sm font-semibold text-white mb-3">Explore</h4>
          <ul className="space-y-2 text-sm text-white/75">
            <li><Link to="/" className="hover:text-[#F47738] transition-colors">Home</Link></li>
            <li><Link to="/restaurants" className="hover:text-[#F47738] transition-colors">Browse Restaurants</Link></li>
            <li><Link to="/about" className="hover:text-[#F47738] transition-colors">About CraveO</Link></li>
            <li><Link to="/contact" className="hover:text-[#F47738] transition-colors">Help & Contact</Link></li>
          </ul>
        </div>

        <div>
          <h4 className="text-sm font-semibold text-white mb-3">Partner With Us</h4>
          <ul className="space-y-2 text-sm text-white/75">
            <li><Link to="/register" className="hover:text-[#F47738] transition-colors">Register a Restaurant</Link></li>
            <li><Link to="/register" className="hover:text-[#F47738] transition-colors">Become a Delivery Partner</Link></li>
            <li><Link to="/login" className="hover:text-[#F47738] transition-colors">Partner Portal Sign In</Link></li>
          </ul>
        </div>

        <div>
          <h4 className="text-sm font-semibold text-white mb-3">Support</h4>
          <ul className="space-y-2 text-sm text-white/75">
            <li>Email: support@craveo.in</li>
            <li>Phone: +91 40 4820 9900</li>
            <li>Hours: Daily, 08:00 AM – 11:30 PM</li>
          </ul>
        </div>
      </div>

      <div className="border-t border-white/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-4 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-white/60">
          <span>© 2026 CraveO Technologies. All rights reserved.</span>
          <span>Academic SPM & Full-Stack Food Delivery Platform</span>
        </div>
      </div>
    </footer>
  );
}
