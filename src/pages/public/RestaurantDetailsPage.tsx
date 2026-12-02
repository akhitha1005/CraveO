import { ArrowLeft, Clock, Heart, MapPin, Phone, Star } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ImageWithFallback } from '../../components/ImageWithFallback.tsx';
import { useAuth } from '../../context/AuthContext.tsx';
import { useCart } from '../../context/CartContext.tsx';
import { useToast } from '../../context/ToastContext.tsx';
import { apiFetch } from '../../services/api.ts';
import type { FoodItem, Restaurant, Review } from '../../shared/types.ts';

interface MenuFoodItem extends FoodItem {
  categoryName: string;
}

interface RestaurantDetailResponse {
  restaurant: Restaurant;
  menu: MenuFoodItem[];
  reviews: Review[];
}

export function RestaurantDetailsPage() {
  const { id } = useParams();
  const { user } = useAuth();
  const { addToCart } = useCart();
  const { showToast } = useToast();

  const [detail, setDetail] = useState<RestaurantDetailResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [vegFilter, setVegFilter] = useState(false);
  const [wishlistIds, setWishlistIds] = useState<Set<string>>(new Set());

  useEffect(() => {
    if (!id) return;
    setLoading(true);
    apiFetch<RestaurantDetailResponse>(`/restaurants/${id}`)
      .then((res) => {
        setDetail(res);
        setError(null);
      })
      .catch((err) => setError(err instanceof Error ? err.message : 'Restaurant not found'))
      .finally(() => setLoading(false));
  }, [id]);

  useEffect(() => {
    if (user?.role === 'customer') {
      apiFetch<{ items: { id: string }[] }>('/wishlist')
        .then((res) => setWishlistIds(new Set(res.items.map((i) => i.id))))
        .catch(() => {});
    }
  }, [user]);

  const groupedMenu = useMemo(() => {
    if (!detail) return [];
    const filtered = vegFilter ? detail.menu.filter((m) => m.isVeg) : detail.menu;
    const map = new Map<string, MenuFoodItem[]>();
    for (const item of filtered) {
      const list = map.get(item.categoryName) ?? [];
      list.push(item);
      map.set(item.categoryName, list);
    }
    return Array.from(map.entries());
  }, [detail, vegFilter]);

  const toggleWishlist = async (foodItemId: string) => {
    if (!user || user.role !== 'customer') {
      showToast('Sign in as a customer to save items to your wishlist.', 'info');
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
      showToast(err instanceof Error ? err.message : 'Could not update wishlist', 'error');
    }
  };

  if (loading) {
    return (
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-12">
        <div className="h-64 rounded-2xl bg-white border border-[#17243A]/10 animate-pulse" />
      </div>
    );
  }

  if (error || !detail) {
    return (
      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-16 text-center space-y-4">
        <h1 className="text-2xl font-bold text-[#17243A] font-display">Restaurant unavailable</h1>
        <p className="text-sm text-[#17243A]/70">{error || 'Could not load restaurant details.'}</p>
        <Link
          to="/restaurants"
          className="inline-block px-5 py-2.5 rounded-xl bg-[#F47738] text-white text-sm font-semibold"
        >
          Back to Restaurants
        </Link>
      </div>
    );
  }

  const { restaurant, reviews } = detail;

  return (
    <div className="bg-[#FFF9F3] py-8">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 space-y-8">
        <Link
          to="/restaurants"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-[#17243A]/75 hover:text-[#F47738]"
        >
          <ArrowLeft className="w-4 h-4" />
          All Restaurants
        </Link>

        {/* Restaurant Header Banner */}
        <div className="rounded-2xl bg-white border border-[#17243A]/10 overflow-hidden grid grid-cols-1 md:grid-cols-12 items-stretch">
          <div className="md:col-span-5 aspect-[4/3] md:aspect-auto">
            <ImageWithFallback
              src={restaurant.imageUrl}
              alt={restaurant.name}
              className="w-full h-full object-cover"
            />
          </div>
          <div className="md:col-span-7 p-6 sm:p-8 flex flex-col justify-between space-y-4">
            <div>
              <p className="text-xs font-semibold text-[#F47738]">{restaurant.cuisine}</p>
              <h1 className="mt-1 text-3xl font-bold text-[#17243A] font-display">
                {restaurant.name}
              </h1>
              <p className="mt-2 text-sm text-[#17243A]/75 leading-relaxed">
                {restaurant.description}
              </p>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-4 border-t border-[#17243A]/10 text-xs">
              <div>
                <span className="text-[#17243A]/55 block">Rating</span>
                <span className="mt-0.5 inline-flex items-center gap-1 font-bold text-[#17243A] tabular-nums text-sm">
                  <Star className="w-4 h-4 fill-[#F47738] text-[#F47738]" />
                  {restaurant.rating} ({restaurant.reviewCount})
                </span>
              </div>
              <div>
                <span className="text-[#17243A]/55 block">Delivery ETA</span>
                <span className="mt-0.5 inline-flex items-center gap-1 font-bold text-[#17243A] tabular-nums text-sm">
                  <Clock className="w-4 h-4 text-[#F47738]" />
                  {restaurant.deliveryTimeMin} mins
                </span>
              </div>
              <div>
                <span className="text-[#17243A]/55 block">Minimum Order</span>
                <span className="mt-0.5 block font-bold text-[#17243A] tabular-nums text-sm">
                  ₹{restaurant.minOrderAmount}
                </span>
              </div>
              <div>
                <span className="text-[#17243A]/55 block">Status</span>
                <span
                  className={`mt-0.5 block font-bold text-sm ${
                    restaurant.isOpen ? 'text-emerald-700' : 'text-red-600'
                  }`}
                >
                  {restaurant.isOpen ? 'Open Now' : 'Closed'}
                </span>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-4 text-xs text-[#17243A]/65">
              <span className="inline-flex items-center gap-1">
                <MapPin className="w-3.5 h-3.5 text-[#F47738]" />
                {restaurant.address}, {restaurant.city}
              </span>
              <span className="inline-flex items-center gap-1">
                <Phone className="w-3.5 h-3.5 text-[#F47738]" />
                {restaurant.phone}
              </span>
            </div>
          </div>
        </div>

        {/* Menu Controls */}
        <div className="flex items-center justify-between gap-4">
          <h2 className="text-2xl font-bold text-[#17243A] font-display">Full Menu</h2>
          <button
            type="button"
            onClick={() => setVegFilter((v) => !v)}
            className={`px-4 py-2 rounded-xl text-xs font-semibold border transition-colors ${
              vegFilter
                ? 'bg-emerald-600 text-white border-emerald-600'
                : 'bg-white text-[#17243A] border-[#17243A]/15 hover:border-[#F47738]'
            }`}
          >
            {vegFilter ? 'Showing Veg Only' : 'Filter Veg Only'}
          </button>
        </div>

        {/* Menu Items Grouped by Category */}
        <div className="space-y-8">
          {groupedMenu.length === 0 ? (
            <div className="rounded-2xl bg-white border border-[#17243A]/10 p-8 text-center text-sm text-[#17243A]/65">
              No dishes match the selected dietary filter.
            </div>
          ) : (
            groupedMenu.map(([categoryName, items]) => (
              <div key={categoryName} className="space-y-4">
                <h3 className="text-lg font-bold text-[#17243A] border-b border-[#17243A]/10 pb-2">
                  {categoryName}
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {items.map((item) => {
                    const wished = wishlistIds.has(item.id);
                    return (
                      <div
                        key={item.id}
                        className="rounded-2xl bg-white border border-[#17243A]/10 p-4 flex gap-4 items-center"
                      >
                        <ImageWithFallback
                          src={item.imageUrl}
                          alt={item.name}
                          className="w-24 h-24 rounded-xl object-cover shrink-0"
                        />
                        <div className="flex-1 min-w-0">
                          <div className="text-[11px] text-[#17243A]/60 flex items-center gap-1.5">
                            <span>{item.isVeg ? 'Veg' : 'Non-Veg'}</span>
                            {item.isBestseller && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="text-[#F47738] font-semibold">Bestseller</span>
                              </>
                            )}
                            <span aria-hidden="true">·</span>
                            <span>{item.prepTimeMin} min prep</span>
                          </div>
                          <h4 className="mt-1 text-base font-bold text-[#17243A] truncate">
                            {item.name}
                          </h4>
                          <p className="mt-1 text-xs text-[#17243A]/65 line-clamp-2">
                            {item.description}
                          </p>
                          <div className="mt-3 flex items-center justify-between gap-2">
                            <span className="text-base font-bold text-[#17243A] tabular-nums">
                              ₹{item.price}
                            </span>
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => toggleWishlist(item.id)}
                                aria-label="Toggle wishlist"
                                className="p-2 rounded-xl border border-[#17243A]/12 text-[#17243A]/65 hover:text-[#F47738]"
                              >
                                <Heart
                                  className={`w-4 h-4 ${
                                    wished ? 'fill-[#F47738] text-[#F47738]' : ''
                                  }`}
                                />
                              </button>
                              <button
                                type="button"
                                disabled={!item.isAvailable || !restaurant.isOpen}
                                onClick={() => addToCart(item.id, 1)}
                                className="px-4 py-2 rounded-xl bg-[#F47738] text-white text-xs font-semibold hover:bg-[#DF6426] disabled:opacity-45 transition-colors whitespace-nowrap"
                              >
                                {!item.isAvailable ? 'Sold Out' : 'Add to Bag'}
                              </button>
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            ))
          )}
        </div>

        {/* Customer Reviews */}
        <div className="pt-4 space-y-4">
          <h2 className="text-2xl font-bold text-[#17243A] font-display">
            Customer Reviews ({reviews.length})
          </h2>
          {reviews.length === 0 ? (
            <p className="text-sm text-[#17243A]/65">No reviews yet for this restaurant.</p>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {reviews.map((rev) => (
                <div
                  key={rev.id}
                  className="rounded-2xl bg-white border border-[#17243A]/10 p-5 space-y-2"
                >
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-[#17243A]">{rev.customerName}</span>
                    <span className="inline-flex items-center gap-1 font-semibold text-[#F47738] tabular-nums">
                      <Star className="w-3.5 h-3.5 fill-[#F47738]" />
                      {rev.rating}.0
                    </span>
                  </div>
                  <p className="text-sm text-[#17243A]/75 leading-relaxed">{rev.comment}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
