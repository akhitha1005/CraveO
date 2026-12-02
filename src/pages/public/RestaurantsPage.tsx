import { Clock, Search, Star } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ImageWithFallback } from '../../components/ImageWithFallback.tsx';
import { useCart } from '../../context/CartContext.tsx';
import { apiFetch } from '../../services/api.ts';
import type { FoodCategory, FoodItem, Restaurant } from '../../shared/types.ts';

interface RestaurantsResponse {
  restaurants: Restaurant[];
  matchingDishes: (FoodItem & { restaurantName: string })[];
  categories: FoodCategory[];
}

export function RestaurantsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { addToCart } = useCart();

  const [search, setSearch] = useState(searchParams.get('search') ?? '');
  const [categoryId, setCategoryId] = useState(searchParams.get('categoryId') ?? '');
  const [vegOnly, setVegOnly] = useState(searchParams.get('vegOnly') === 'true');
  const [minRating, setMinRating] = useState(searchParams.get('minRating') ?? '0');
  const [maxPrice, setMaxPrice] = useState(searchParams.get('maxPrice') ?? '');
  const [data, setData] = useState<RestaurantsResponse | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const params = new URLSearchParams();
    if (search.trim()) params.set('search', search.trim());
    if (categoryId) params.set('categoryId', categoryId);
    if (vegOnly) params.set('vegOnly', 'true');
    if (minRating && minRating !== '0') params.set('minRating', minRating);
    if (maxPrice) params.set('maxPrice', maxPrice);

    setLoading(true);
    apiFetch<RestaurantsResponse>(`/restaurants?${params.toString()}`)
      .then(setData)
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [search, categoryId, vegOnly, minRating, maxPrice]);

  const clearFilters = () => {
    setSearch('');
    setCategoryId('');
    setVegOnly(false);
    setMinRating('0');
    setMaxPrice('');
    setSearchParams({});
  };

  return (
    <div className="bg-[#FFF9F3] min-h-[75vh] py-10">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-8">
        <div>
          <h1 className="text-3xl font-bold text-[#17243A] font-display">
            Browse Restaurants &amp; Menus
          </h1>
          <p className="mt-1 text-sm text-[#17243A]/70">
            Filter approved partner kitchens by cuisine, rating, dietary preference, and budget.
          </p>
        </div>

        {/* Filter Bar */}
        <div className="rounded-2xl bg-white border border-[#17243A]/10 p-4 grid grid-cols-1 md:grid-cols-12 gap-3 items-center">
          <div className="md:col-span-4 relative">
            <Search className="w-4 h-4 text-[#17243A]/45 absolute left-3 top-3" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search restaurants or dishes..."
              className="w-full pl-9 pr-3 py-2 text-sm rounded-xl border border-[#17243A]/15 focus:outline-none focus:border-[#F47738]"
            />
          </div>

          <div className="md:col-span-3">
            <select
              value={categoryId}
              onChange={(e) => setCategoryId(e.target.value)}
              aria-label="Filter by category"
              className="w-full px-3 py-2 text-sm rounded-xl border border-[#17243A]/15 bg-white focus:outline-none focus:border-[#F47738]"
            >
              <option value="">All Categories</option>
              {(data?.categories ?? []).map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-2">
            <select
              value={minRating}
              onChange={(e) => setMinRating(e.target.value)}
              aria-label="Minimum rating"
              className="w-full px-3 py-2 text-sm rounded-xl border border-[#17243A]/15 bg-white focus:outline-none focus:border-[#F47738]"
            >
              <option value="0">Any Rating</option>
              <option value="4.5">4.5 ★ &amp; above</option>
              <option value="4.8">4.8 ★ &amp; above</option>
            </select>
          </div>

          <div className="md:col-span-2">
            <select
              value={maxPrice}
              onChange={(e) => setMaxPrice(e.target.value)}
              aria-label="Maximum dish price"
              className="w-full px-3 py-2 text-sm rounded-xl border border-[#17243A]/15 bg-white focus:outline-none focus:border-[#F47738]"
            >
              <option value="">Any Budget</option>
              <option value="200">Items under ₹200</option>
              <option value="350">Items under ₹350</option>
            </select>
          </div>

          <div className="md:col-span-1 flex items-center justify-end">
            <button
              type="button"
              onClick={() => setVegOnly((v) => !v)}
              className={`w-full px-3 py-2 rounded-xl text-xs font-semibold border transition-colors whitespace-nowrap ${
                vegOnly
                  ? 'bg-emerald-600 text-white border-emerald-600'
                  : 'bg-[#FFF9F3] text-[#17243A] border-[#17243A]/15 hover:border-[#F47738]'
              }`}
            >
              Veg Only
            </button>
          </div>
        </div>

        {/* Matching Dishes when searching */}
        {data && data.matchingDishes.length > 0 && (
          <div className="space-y-3">
            <h2 className="text-lg font-bold text-[#17243A] font-display">
              Matching Dishes ({data.matchingDishes.length})
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {data.matchingDishes.map((dish) => (
                <div
                  key={dish.id}
                  className="rounded-2xl bg-white border border-[#17243A]/10 p-4 flex items-center gap-3.5"
                >
                  <ImageWithFallback
                    src={dish.imageUrl}
                    alt={dish.name}
                    className="w-16 h-16 rounded-xl object-cover shrink-0"
                  />
                  <div className="flex-1 min-w-0">
                    <Link
                      to={`/restaurants/${dish.restaurantId}`}
                      className="text-sm font-bold text-[#17243A] hover:text-[#F47738] truncate block"
                    >
                      {dish.name}
                    </Link>
                    <p className="text-xs text-[#17243A]/60 truncate">{dish.restaurantName}</p>
                    <p className="mt-1 text-sm font-bold text-[#17243A] tabular-nums">
                      ₹{dish.price} · {dish.isVeg ? 'Veg' : 'Non-Veg'}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => addToCart(dish.id, 1)}
                    className="px-3 py-1.5 rounded-xl bg-[#F47738] text-white text-xs font-semibold hover:bg-[#DF6426] shrink-0"
                  >
                    Add
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Restaurant Cards Grid */}
        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-72 rounded-2xl bg-white border border-[#17243A]/10 animate-pulse" />
            ))}
          </div>
        ) : !data || data.restaurants.length === 0 ? (
          <div className="rounded-2xl bg-white border border-[#17243A]/10 p-12 text-center space-y-3">
            <h3 className="text-lg font-bold text-[#17243A]">No matching restaurants found</h3>
            <p className="text-sm text-[#17243A]/65">
              Try clearing some filters or searching for a broader cuisine.
            </p>
            <button
              type="button"
              onClick={clearFilters}
              className="px-5 py-2.5 rounded-xl bg-[#F47738] text-white text-sm font-semibold"
            >
              Reset Filters
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {data.restaurants.map((rest) => (
              <Link
                key={rest.id}
                to={`/restaurants/${rest.id}`}
                className="group rounded-2xl bg-white border border-[#17243A]/10 overflow-hidden hover:-translate-y-0.5 hover:shadow-md transition-all flex flex-col"
              >
                <div className="aspect-[16/10] w-full overflow-hidden bg-[#FFE7D5]/30">
                  <ImageWithFallback
                    src={rest.imageUrl}
                    alt={rest.name}
                    className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                  />
                </div>
                <div className="p-5 flex-1 flex flex-col justify-between">
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <h2 className="text-lg font-bold text-[#17243A] group-hover:text-[#F47738] transition-colors">
                        {rest.name}
                      </h2>
                      <span className="inline-flex items-center gap-1 text-xs font-bold text-[#17243A] tabular-nums shrink-0">
                        <Star className="w-3.5 h-3.5 fill-[#F47738] text-[#F47738]" />
                        {rest.rating}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-[#17243A]/65">
                      {rest.cuisine} · {rest.address}
                    </p>
                    <p className="mt-2 text-xs text-[#17243A]/75 line-clamp-2 leading-relaxed">
                      {rest.description}
                    </p>
                  </div>

                  <div className="mt-4 pt-3 border-t border-[#17243A]/8 flex items-center justify-between text-xs text-[#17243A]/75 tabular-nums">
                    <span className="inline-flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5 text-[#17243A]/50" />
                      {rest.deliveryTimeMin} mins
                    </span>
                    <span>Min ₹{rest.minOrderAmount}</span>
                    <span>Delivery ₹{rest.deliveryFee}</span>
                    <span className={rest.isOpen ? 'text-emerald-700 font-semibold' : 'text-red-600 font-semibold'}>
                      {rest.isOpen ? 'Open' : 'Closed'}
                    </span>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
