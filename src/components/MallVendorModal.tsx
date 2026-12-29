import { Check, ShoppingBag, Sparkles, Store, Wallet, X, Zap } from 'lucide-react';
import {
  formatRupiah,
  SHOP_ITEMS,
  type CharacterProfile,
  type ShopItem,
  type UniformStyle,
} from '../shared/types';
import type { MallVendorDef } from '../game/mallInterior';

interface MallVendorModalProps {
  vendor: MallVendorDef;
  profile: CharacterProfile;
  busy: boolean;
  onBuyItem: (item: ShopItem) => void;
  onEquipOutfit: (outfitId: UniformStyle) => void;
  onClose: () => void;
}

const CATEGORY_LABELS: Record<ShopItem['category'], string> = {
  pakaian: 'Pakaian',
  makanan: 'Makanan',
  minuman: 'Minuman',
  kebutuhan: 'Kebutuhan',
  aksesori: 'Aksesori',
};

export function MallVendorModal({
  vendor,
  profile,
  busy,
  onBuyItem,
  onEquipOutfit,
  onClose,
}: MallVendorModalProps) {
  const items = vendor.itemIds
    .map((id) => SHOP_ITEMS.find((s) => s.id === id))
    .filter((s): s is ShopItem => Boolean(s));

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/70"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl max-h-[88vh] flex flex-col rounded-2xl bg-slate-900 border border-slate-700/80 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Booth Header */}
        <div
          className="relative px-4 sm:px-5 py-4 border-b border-slate-800 bg-slate-950"
          style={{ borderTop: `4px solid ${vendor.accentColor}` }}
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-3 min-w-0">
              <div
                className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0 border border-white/10"
                style={{ backgroundColor: `${vendor.accentColor}26`, color: vendor.accentColor }}
              >
                <Store className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <div className="text-[11px] font-semibold uppercase tracking-wider" style={{ color: vendor.accentColor }}>
                  Mall Indramayu · Dilayani {vendor.vendorName}
                </div>
                <h2 className="text-base sm:text-lg font-bold text-white truncate">
                  {vendor.name}
                </h2>
                <p className="text-xs text-slate-400 mt-0.5">{vendor.subtitle}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Tutup toko"
              className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-900 border border-slate-700 text-amber-300 font-mono font-semibold tabular-nums">
              <Wallet className="w-3.5 h-3.5" />
              <span>Saldo: {formatRupiah(profile.cash)}</span>
            </div>
            <div className="inline-flex items-center gap-2 text-slate-300 font-mono tabular-nums">
              <span className="inline-flex items-center gap-1">
                <Zap className="w-3.5 h-3.5 text-emerald-400" />
                {Math.round(profile.energy)}%
              </span>
              <span className="text-slate-600">·</span>
              <span className="inline-flex items-center gap-1">
                <Sparkles className="w-3.5 h-3.5 text-sky-400" />
                {profile.rebelScore} Rebel
              </span>
            </div>
          </div>
        </div>

        {/* Item List */}
        <div className="flex-1 overflow-y-auto p-3.5 sm:p-5 space-y-2.5">
          {items.length === 0 ? (
            <div className="text-center py-8 text-sm text-slate-400">
              Stok stan sedang diisi ulang.
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {items.map((item) => {
                const ownedOutfit = Boolean(
                  item.outfitId && profile.ownedOutfits?.includes(item.outfitId)
                );
                const equipped = Boolean(
                  item.outfitId && profile.uniformStyle === item.outfitId
                );
                const canAfford = profile.cash >= item.price;

                return (
                  <div
                    key={item.id}
                    className="flex flex-col justify-between gap-3 p-3.5 rounded-xl bg-slate-950/90 border border-slate-800 hover:border-slate-600 transition-colors"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">
                          {CATEGORY_LABELS[item.category]}
                        </span>
                        <span className="text-xs font-mono font-bold text-amber-300 tabular-nums">
                          {formatRupiah(item.price)}
                        </span>
                      </div>
                      <h3 className="text-sm font-bold text-white leading-snug">
                        {item.name}
                      </h3>
                      <p className="text-[11px] text-slate-300 leading-relaxed">
                        {item.effectText}
                      </p>
                    </div>

                    <div className="pt-1 flex items-center justify-between gap-2">
                      {equipped ? (
                        <div className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-emerald-900/50 border border-emerald-500/40 text-emerald-300 text-xs font-semibold">
                          <Check className="w-3.5 h-3.5" />
                          Sedang Dipakai
                        </div>
                      ) : ownedOutfit && item.outfitId ? (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => onEquipOutfit(item.outfitId!)}
                          className="w-full px-3 py-2 rounded-lg bg-sky-500 hover:bg-sky-400 disabled:opacity-50 text-slate-950 text-xs font-bold transition-colors"
                        >
                          Pakai Outfit
                        </button>
                      ) : (
                        <button
                          type="button"
                          disabled={busy || !canAfford}
                          onClick={() => onBuyItem(item)}
                          className={`w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-bold transition-colors ${
                            canAfford
                              ? 'bg-amber-500 hover:bg-amber-400 text-slate-950 disabled:opacity-50'
                              : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                          }`}
                        >
                          <ShoppingBag className="w-3.5 h-3.5" />
                          {canAfford ? 'Beli Sekarang' : 'Saldo Kurang'}
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-4 sm:px-5 py-3 border-t border-slate-800 bg-slate-950 flex items-center justify-between text-xs text-slate-400">
          <span>Pembayaran memakai saldo gaji ASN</span>
          <button
            type="button"
            onClick={onClose}
            className="px-3.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold transition-colors"
          >
            Tutup
          </button>
        </div>
      </div>
    </div>
  );
}
