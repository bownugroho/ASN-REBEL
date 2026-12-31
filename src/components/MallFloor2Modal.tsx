import { BookOpen, Check, Film, ShoppingBag, Sparkles, Utensils, Wallet, X, Zap } from 'lucide-react';
import {
  formatRupiah,
  SHOP_ITEMS,
  type CharacterProfile,
  type ShopItem,
  type UniformStyle,
} from '../shared/types';
import type { MallF2ZoneDef } from '../game/mallFloor2Interior';

export interface Floor2OfferItem {
  id: string;
  name: string;
  tag: string;
  price: number;
  effectText: string;
  energyGain?: number;
  rebelGain?: number;
  xpGain?: number;
  triggersMovie?: boolean;
  movieTitle?: string;
}

const CINEMA_OFFERS: Floor2OfferItem[] = [
  {
    id: 'xxi_tiket_reg',
    name: 'Tiket Studio Reguler',
    tag: 'Box Office',
    price: 35000,
    effectText: 'Nonton film singkat · Energi +45% · +18 Rebel',
    energyGain: 45,
    rebelGain: 18,
    triggersMovie: true,
    movieTitle: 'Rebel ASN di Kota Mangga',
  },
  {
    id: 'xxi_combo_popcorn',
    name: 'Combo Popcorn Caramel & Soda',
    tag: 'Concessions',
    price: 45000,
    effectText: 'Energi +65% · +15 Rebel',
    energyGain: 65,
    rebelGain: 15,
  },
  {
    id: 'xxi_tiket_vip',
    name: 'Tiket The Premiere + Popcorn',
    tag: 'Box Office VIP',
    price: 95000,
    effectText: 'Nonton film layar lebar · Energi +100% · +35 Rebel',
    energyGain: 100,
    rebelGain: 35,
    triggersMovie: true,
    movieTitle: 'Legenda Pantura Indramayu',
  },
  {
    id: 'xxi_hotdog',
    name: 'Hot Dog & Es Kopi XXI',
    tag: 'Concessions',
    price: 32000,
    effectText: 'Energi +48%',
    energyGain: 48,
  },
];

const GRAMEDIA_OFFERS: Floor2OfferItem[] = [
  {
    id: 'gram_regulasi_asn',
    name: 'Buku Panduan Birokrasi & ASN',
    tag: 'Pengembangan Diri',
    price: 55000,
    effectText: '+80 XP · +10 Rebel · Wawasan Kerja',
    xpGain: 80,
    rebelGain: 10,
  },
  {
    id: 'gram_sejarah_indramayu',
    name: 'Sejarah & Budaya Dermayu',
    tag: 'Lokal & Budaya',
    price: 68000,
    effectText: '+110 XP · +18 Rebel',
    xpGain: 110,
    rebelGain: 18,
  },
  {
    id: 'gram_novel_santai',
    name: 'Novel & Komik Santai',
    tag: 'Fiksi',
    price: 42000,
    effectText: '+45 XP · Energi +25% (Hilang Stres)',
    xpGain: 45,
    energyGain: 25,
  },
  {
    id: 'gram_kepemimpinan',
    name: 'Strategi Kepemimpinan Eselon',
    tag: 'Bisnis & Karier',
    price: 95000,
    effectText: '+160 XP · +22 Rebel',
    xpGain: 160,
    rebelGain: 22,
  },
];

const FOODCOURT_OFFERS: Floor2OfferItem[] = [
  {
    id: 'fc_bakso',
    name: 'Bakso & Mie Ayam Dermayu',
    tag: 'Kios Bakso',
    price: 22000,
    effectText: 'Energi +45%',
    energyGain: 45,
  },
  {
    id: 'fc_nasgor',
    name: 'Nasi Goreng & Ayam Geprek',
    tag: 'Kios Nusantara',
    price: 28000,
    effectText: 'Energi +60% · +8 Rebel',
    energyGain: 60,
    rebelGain: 8,
  },
  {
    id: 'fc_boba',
    name: 'Es Kopi Susu & Boba',
    tag: 'Kios Minuman',
    price: 18000,
    effectText: 'Energi +35%',
    energyGain: 35,
  },
  {
    id: 'fc_paket_lengkap',
    name: 'Paket Komplit Foodcourt',
    tag: 'Spesial',
    price: 48000,
    effectText: 'Energi +95% · +12 Rebel',
    energyGain: 95,
    rebelGain: 12,
  },
];

const MATAHARI_ITEM_IDS = ['mall_kasual', 'mall_rebel', 'mall_batik_vip', 'mall_jas', 'mall_parfum'];

interface MallFloor2ModalProps {
  zone: MallF2ZoneDef;
  profile: CharacterProfile;
  busy: boolean;
  onBuyOffer: (offer: Floor2OfferItem) => void;
  onBuyShopItem: (item: ShopItem) => void;
  onEquipOutfit: (outfitId: UniformStyle) => void;
  onClose: () => void;
}

export function MallFloor2Modal({
  zone,
  profile,
  busy,
  onBuyOffer,
  onBuyShopItem,
  onEquipOutfit,
  onClose,
}: MallFloor2ModalProps) {
  const Icon =
    zone.id === 'cinema_xxi'
      ? Film
      : zone.id === 'gramedia'
        ? BookOpen
        : zone.id === 'foodcourt_f2'
          ? Utensils
          : ShoppingBag;

  const offers =
    zone.id === 'cinema_xxi'
      ? CINEMA_OFFERS
      : zone.id === 'gramedia'
        ? GRAMEDIA_OFFERS
        : zone.id === 'foodcourt_f2'
          ? FOODCOURT_OFFERS
          : null;

  const matahariItems =
    zone.id === 'matahari'
      ? MATAHARI_ITEM_IDS.map((id) => SHOP_ITEMS.find((s) => s.id === id)).filter(
          (s): s is ShopItem => Boolean(s)
        )
      : [];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/75"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl max-h-[88vh] flex flex-col rounded-2xl bg-slate-900 border border-slate-700/80 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div
          className="px-4 sm:px-5 py-4 border-b border-slate-800 bg-slate-950"
          style={{ borderTop: `4px solid ${zone.accentColor}` }}
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-3 min-w-0">
              <div
                className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0 border border-white/10"
                style={{ backgroundColor: `${zone.accentColor}26`, color: zone.accentColor }}
              >
                <Icon className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <div
                  className="text-[11px] font-semibold uppercase tracking-wider"
                  style={{ color: zone.accentColor }}
                >
                  Mall Indramayu · Lantai 2
                </div>
                <h2 className="text-base sm:text-lg font-bold text-white truncate">{zone.name}</h2>
                <p className="text-xs text-slate-400 mt-0.5">{zone.subtitle}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Tutup"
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
                {profile.xp} XP
              </span>
            </div>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-3.5 sm:p-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {offers
              ? offers.map((offer) => {
                  const canAfford = profile.cash >= offer.price;
                  return (
                    <div
                      key={offer.id}
                      className="flex flex-col justify-between gap-3 p-3.5 rounded-xl bg-slate-950/90 border border-slate-800 hover:border-slate-600 transition-colors"
                    >
                      <div className="space-y-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">
                            {offer.tag}
                          </span>
                          <span className="text-xs font-mono font-bold text-amber-300 tabular-nums">
                            {formatRupiah(offer.price)}
                          </span>
                        </div>
                        <h3 className="text-sm font-bold text-white leading-snug">{offer.name}</h3>
                        <p className="text-[11px] text-slate-300 leading-relaxed">
                          {offer.effectText}
                        </p>
                      </div>
                      <button
                        type="button"
                        disabled={busy || !canAfford}
                        onClick={() => onBuyOffer(offer)}
                        className={`w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-bold transition-colors ${
                          canAfford
                            ? 'bg-amber-500 hover:bg-amber-400 text-slate-950 disabled:opacity-50'
                            : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                        }`}
                      >
                        <Icon className="w-3.5 h-3.5" />
                        {canAfford
                          ? offer.triggersMovie
                            ? 'Beli & Nonton'
                            : 'Beli Sekarang'
                          : 'Saldo Kurang'}
                      </button>
                    </div>
                  );
                })
              : matahariItems.map((item) => {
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
                            {item.category}
                          </span>
                          <span className="text-xs font-mono font-bold text-amber-300 tabular-nums">
                            {formatRupiah(item.price)}
                          </span>
                        </div>
                        <h3 className="text-sm font-bold text-white leading-snug">{item.name}</h3>
                        <p className="text-[11px] text-slate-300 leading-relaxed">
                          {item.effectText}
                        </p>
                      </div>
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
                          onClick={() => onBuyShopItem(item)}
                          className={`w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-bold transition-colors ${
                            canAfford
                              ? 'bg-red-500 hover:bg-red-400 text-white disabled:opacity-50'
                              : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                          }`}
                        >
                          <ShoppingBag className="w-3.5 h-3.5" />
                          {canAfford ? 'Beli Sekarang' : 'Saldo Kurang'}
                        </button>
                      )}
                    </div>
                  );
                })}
          </div>
        </div>
      </div>
    </div>
  );
}
