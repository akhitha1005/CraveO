import { ArrowRight, Clock, Heart, MapPin, Search, Star, Tag } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ImageWithFallback } from '../../components/ImageWithFallback.tsx';
import { useAuth } from '../../context/AuthContext.tsx';
import { useCart } from '../../context/CartContext.tsx';
import { useToast } from '../../context/ToastContext.tsx';
import { apiFetch } from '../../services/api.ts';
import type { Coupon, FoodCategory, FoodItem, Restaurant, Review } from '../../shared/types.ts';

interface HomeData {
  categories: FoodCategory[];
  popularRestaurants: Restaurant[];
  trendingDishes: (FoodItem & { restaurantName: string; categoryName: string })[];
  coupons: Coupon[];
  testimonials: (Review & { restaurantName: string })[];
  announcement: string;
}

export function HomePage() {
  const { user, deliveryCity, setDeliveryCity } = useAuth();
  const { addToCart } = useCart();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [home, setHome] = useState<HomeData | null>(null);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [wishlistIds, setWishlistIds] = useState<Set<string>>(new Set());

  useEffect(() => {
    apiFetch<HomeData>('/public/home')
      .then(setHome)
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    if (user?.role === 'customer') {
      apiFetch<{ items: { id: string }[] }>('/wishlist')
        .then((res) => setWishlistIds(new Set(res.items.map((i) => i.id))))
        .catch(() => {});
    } else {
      setWishlistIds(new Set());
    }
  }, [user]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const params = new URLSearchParams();
    if (searchTerm.trim()) params.set('search', searchTerm.trim());
    navigate(`/restaurants${params.toString() ? `?${params.toString()}` : ''}`);
  };

  const toggleWishlist = async (foodItemId: string) => {
    if (!user || user.role !== 'customer') {
      showToast('Sign in as a customer to save favorites to your wishlist.', 'info');
      return;
    }
    try {
      const res = await apiFetch<{ added: boolean; message: string }>('/wishlist/toggle', {
        method: 'POST',
        body: JSON.stringify({ foodItemId }),
      });
      setWishlistIds((prev) => {
        const next = new Set(prev);
        if (res.added) next.add(foodItemId);
        else next.delete(foodItemId);
        return next;
      });
      showToast(res.message, 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to update wishlist', 'error');
    }
  };

  return (
    <div className="bg-[#FFF9F3]">
      {/* Slim announcement strip */}
      {home?.announcement && (
        <div className="bg-[#17243A] text-white text-xs py-2 px-4 text-center font-medium">
          {home.announcement}
        </div>
      )}

      {/* Hero Split Section */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 pt-8 pb-12 lg:pt-12 lg:pb-16">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
          <div className="lg:col-span-6 flex flex-col justify-center space-y-6">
            <div>
              <p className="text-xs font-semibold tracking-wide text-[#F47738]">
                Cravings Delivered to Your Doorstep
              </p>
              <h1
                className="mt-2 font-bold text-[#17243A] leading-[1.08] tracking-tight font-display"
                style={{ fontSize: 'clamp(2.25rem, 4vw, 3.6rem)', textWrap: 'balance' }}
              >
                Curated local kitchens, delivered warm &amp; fast.
              </h1>
              <p className="mt-4 text-base text-[#17243A]/75 max-w-xl leading-relaxed">
                Explore handpicked North &amp; South Indian kitchens, wood-fired sourdough pizzas,
                Hyderabadi dum biryani, smash burgers, and street tacos—with live tracking.
              </p>
            </div>

            {/* Search & Delivery Location Bar */}
            <form
              onSubmit={handleSearchSubmit}
              className="rounded-2xl bg-white border border-[#17243A]/12 p-2 shadow-sm flex flex-col sm:flex-row items-stretch sm:items-center gap-2"
            >
              <div className="flex items-center gap-2 px-3 py-2 sm:border-r border-[#17243A]/10 sm:w-44 shrink-0">
                <MapPin className="w-4 h-4 text-[#F47738] shrink-0" />
                <input
                  type="text"
                  value={deliveryCity}
                  onChange={(e) => setDeliveryCity(e.target.value)}
                  placeholder="Delivery city"
                  aria-label="Delivery location"
                  className="w-full text-sm font-medium text-[#17243A] bg-transparent focus:outline-none"
                />
              </div>
              <div className="flex items-center gap-2 px-3 py-2 flex-1">
                <Search className="w-4 h-4 text-[#17243A]/45 shrink-0" />
                <input
                  type="text"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="Search butter chicken, pizza, biryani..."
                  aria-label="Search restaurants and food items"
                  className="w-full text-sm text-[#17243A] bg-transparent focus:outline-none"
                />
              </div>
              <button
                type="submit"
                className="px-6 py-3 rounded-xl bg-[#F47738] text-white text-sm font-semibold hover:bg-[#DF6426] transition-colors whitespace-nowrap shrink-0"
              >
                Find Food
              </button>
            </form>

            {/* Quick action metrics row */}
            <div className="grid grid-cols-3 gap-4 pt-2 border-t border-[#17243A]/10">
              <div>
                <p className="text-xl font-bold text-[#17243A] tabular-nums">25–32 min</p>
                <p className="text-xs text-[#17243A]/65">Average delivery window</p>
              </div>
              <div>
                <p className="text-xl font-bold text-[#17243A] tabular-nums">4.8 ★</p>
                <p className="text-xs text-[#17243A]/65">Verified partner kitchens</p>
              </div>
              <div>
                <p className="text-xl font-bold text-[#17243A] tabular-nums">₹135+</p>
                <p className="text-xs text-[#17243A]/65">Everyday budget bowls</p>
              </div>
            </div>
          </div>

          <div className="lg:col-span-6">
            <div className="h-full min-h-[320px] rounded-2xl overflow-hidden border border-[#17243A]/10 bg-white">
              <ImageWithFallback
                src="/src/assets/images/craveo_hero_feast_1796194078421.jpg"
                alt="CraveO gourmet feast with Margherita pizza, paneer tikka bowl, crispy fries, and mango lassi"
                className="w-full h-full object-cover"
              />
            </div>
          </div>
        </div>
      </section>

      {/* Food Categories Strip */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 py-10 border-t border-[#17243A]/8">
        <div className="flex items-end justify-between gap-4 mb-6">
          <div>
            <h2 className="text-2xl font-bold text-[#17243A] font-display">Explore Food Categories</h2>
            <p className="text-sm text-[#17243A]/65 mt-1">
              Jump directly to your favorite kitchen style in {deliveryCity}.
            </p>
          </div>
          <Link
            to="/restaurants"
            className="text-sm font-semibold text-[#F47738] hover:underline inline-flex items-center gap-1 whitespace-nowrap"
          >
            All Restaurants <ArrowRight className="w-4 h-4" />
          </Link>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
          {(home?.categories ?? []).map((cat) => (
            <Link
              key={cat.id}
              to={`/restaurants?categoryId=${cat.id}`}
              className="group rounded-2xl bg-white border border-[#17243A]/10 p-4 hover:border-[#F47738] hover:-translate-y-0.5 transition-all"
            >
              <p className="text-sm font-semibold text-[#17243A] group-hover:text-[#F47738] transition-colors">
                {cat.name}
              </p>
              <p className="mt-1 text-xs text-[#17243A]/60 line-clamp-2">{cat.description}</p>
            </Link>
          ))}
        </div>
      </section>

      {/* Popular Restaurants */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 py-10 border-t border-[#17243A]/8">
        <div className="flex items-end justify-between gap-4 mb-6">
          <div>
            <h2 className="text-2xl font-bold text-[#17243A] font-display">Popular Restaurants</h2>
            <p className="text-sm text-[#17243A]/65 mt-1">
              Top-rated local partners actively accepting orders.
            </p>
          </div>
          <Link
            to="/restaurants"
            className="text-sm font-semibold text-[#F47738] hover:underline inline-flex items-center gap-1 whitespace-nowrap"
          >
            View All <ArrowRight className="w-4 h-4" />
          </Link>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="h-72 rounded-2xl bg-white border border-[#17243A]/10 animate-pulse" />
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            {(home?.popularRestaurants ?? []).map((rest) => (
              <Link
                key={rest.id}
                to={`/restaurants/${rest.id}`}
                className="group rounded-2xl bg-white border border-[#17243A]/10 overflow-hidden hover:-translate-y-0.5 hover:shadow-md transition-all flex flex-col"
              >
                <div className="aspect-[4/3] w-full overflow-hidden bg-[#FFE7D5]/40">
                  <ImageWithFallback
                    src={rest.imageUrl}
                    alt={rest.name}
                    className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                  />
                </div>
                <div className="p-4 flex-1 flex flex-col justify-between">
                  <div>
                    <h3 className="text-base font-bold text-[#17243A] group-hover:text-[#F47738] transition-colors">
                      {rest.name}
                    </h3>
                    <p className="mt-1 text-xs text-[#17243A]/65 truncate">{rest.cuisine}</p>
                  </div>
                  <div className="mt-3 pt-3 border-t border-[#17243A]/8 flex items-center justify-between text-xs text-[#17243A]/75 tabular-nums">
                    <span className="inline-flex items-center gap-1 font-semibold text-[#17243A]">
                      <Star className="w-3.5 h-3.5 fill-[#F47738] text-[#F47738]" />
                      {rest.rating} ({rest.reviewCount})
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5 text-[#17243A]/50" />
                      {rest.deliveryTimeMin} mins
                    </span>
                    <span>Min ₹{rest.minOrderAmount}</span>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        )}
      </section>

      {/* Trending Dishes & Best Sellers */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 py-10 border-t border-[#17243A]/8">
        <div className="mb-6">
          <h2 className="text-2xl font-bold text-[#17243A] font-display">
            Trending Dishes &amp; Best Sellers
          </h2>
          <p className="text-sm text-[#17243A]/65 mt-1">
            Order signature plates directly or add them to your wishlist.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {(home?.trendingDishes ?? []).map((dish) => {
            const wished = wishlistIds.has(dish.id);
            return (
              <div
                key={dish.id}
                className="rounded-2xl bg-white border border-[#17243A]/10 overflow-hidden flex flex-col"
              >
                <div className="relative aspect-[4/3] w-full overflow-hidden bg-[#FFE7D5]/30">
                  <ImageWithFallback
                    src={dish.imageUrl}
                    alt={dish.name}
                    className="w-full h-full object-cover"
                  />
                  <button
                    type="button"
                    onClick={() => toggleWishlist(dish.id)}
                    aria-label={wished ? 'Remove from wishlist' : 'Save to wishlist'}
                    className="absolute top-3 right-3 w-8 h-8 rounded-full bg-white/95 border border-[#17243A]/10 flex items-center justify-center text-[#17243A] hover:text-[#F47738] transition-colors"
                  >
                    <Heart className={`w-4 h-4 ${wished ? 'fill-[#F47738] text-[#F47738]' : ''}`} />
                  </button>
                </div>

                <div className="p-4 flex-1 flex flex-col justify-between">
                  <div>
                    <div className="text-[11px] text-[#17243A]/60 flex items-center gap-1.5">
                      <span>{dish.isVeg ? 'Veg' : 'Non-Veg'}</span>
                      <span aria-hidden="true">·</span>
                      <span className="truncate">{dish.restaurantName}</span>
                    </div>
                    <Link
                      to={`/restaurants/${dish.restaurantId}`}
                      className="mt-1 block text-base font-bold text-[#17243A] hover:text-[#F47738] transition-colors"
                    >
                      {dish.name}
                    </Link>
                    <p className="mt-1 text-xs text-[#17243A]/65 line-clamp-2">
                      {dish.description}
                    </p>
                  </div>

                  <div className="mt-4 pt-3 border-t border-[#17243A]/8 flex items-center justify-between gap-2">
                    <span className="text-base font-bold text-[#17243A] tabular-nums">
                      ₹{dish.price}
                    </span>
                    <button
                      type="button"
                      onClick={() => addToCart(dish.id, 1)}
                      className="px-3.5 py-2 rounded-xl bg-[#F47738] text-white text-xs font-semibold hover:bg-[#DF6426] transition-colors whitespace-nowrap"
                    >
                      Add to Bag
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Special Offers & How CraveO Works */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 py-10 border-t border-[#17243A]/8 grid grid-cols-1 lg:grid-cols-12 gap-8">
        <div className="lg:col-span-5 space-y-4">
          <h2 className="text-2xl font-bold text-[#17243A] font-display">Special Offers</h2>
          <p className="text-sm text-[#17243A]/65">
            Apply any active promo code inside your bag during checkout.
          </p>
          <div className="space-y-3">
            {(home?.coupons ?? []).map((c) => (
              <div
                key={c.id}
                className="rounded-2xl bg-[#FFE7D5]/60 border border-[#F47738]/25 p-4 flex items-center justify-between gap-4"
              >
                <div>
                  <div className="inline-flex items-center gap-1.5 text-sm font-bold text-[#17243A] font-mono">
                    <Tag className="w-4 h-4 text-[#F47738]" />
                    {c.code}
                  </div>
                  <p className="mt-1 text-xs text-[#17243A]/75">{c.description}</p>
                </div>
                <span className="text-xs font-semibold text-[#F47738] tabular-nums whitespace-nowrap">
                  Min ₹{c.minOrderAmount}
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className="lg:col-span-7 space-y-4">
          <h2 className="text-2xl font-bold text-[#17243A] font-display">How CraveO Works</h2>
          <p className="text-sm text-[#17243A]/65">
            Every role works in sync from the moment you place an order.
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            {[
              {
                step: '01',
                title: 'Choose & Customize',
                body: 'Filter approved local kitchens by cuisine, budget, or dietary preference and apply active coupons.',
              },
              {
                step: '02',
                title: 'Fresh Kitchen Prep',
                body: 'Restaurant partners accept your ticket in real time and mark every stage through Ready for Pickup.',
              },
              {
                step: '03',
                title: 'Doorstep Delivery',
                body: 'Verified delivery partners pick up your order and update milestones until handed over at your door.',
              },
            ].map((item) => (
              <div
                key={item.step}
                className="rounded-2xl bg-white border border-[#17243A]/10 p-5"
              >
                <span className="text-xs font-mono font-semibold text-[#F47738]">{item.step}.</span>
                <h3 className="mt-2 text-base font-bold text-[#17243A]">{item.title}</h3>
                <p className="mt-1.5 text-xs text-[#17243A]/70 leading-relaxed">{item.body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Customer Testimonials */}
      {home && home.testimonials.length > 0 && (
        <section className="max-w-7xl mx-auto px-4 sm:px-6 py-12 border-t border-[#17243A]/8">
          <h2 className="text-2xl font-bold text-[#17243A] font-display mb-6">
            Verified Customer Reviews
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {home.testimonials.map((t) => (
              <div
                key={t.id}
                className="rounded-2xl bg-white border border-[#17243A]/10 p-6 flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center gap-1 text-[#F47738] text-xs font-semibold tabular-nums">
                    <Star className="w-4 h-4 fill-[#F47738]" />
                    {t.rating}.0 / 5
                  </div>
                  <p className="mt-3 text-sm text-[#17243A]/80 leading-relaxed">“{t.comment}”</p>
                </div>
                <div className="mt-4 pt-3 border-t border-[#17243A]/8 text-xs text-[#17243A]/65">
                  <strong className="text-[#17243A]">{t.customerName}</strong> · Ordered from{' '}
                  {t.restaurantName}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
