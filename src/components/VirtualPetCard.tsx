import React, { useState } from 'react';
import { Heart, Sparkles, Utensils, Crown, Pencil, Check, Shield } from 'lucide-react';
import { GradeLevel, PetType, VirtualPetRecord } from '../types';
import { playClickSound, playFeedPetSound, playCelebrationFanfare } from '../services/soundEffects';

interface VirtualPetCardProps {
  pet: VirtualPetRecord;
  diamonds: number;
  stars?: number;
  gradeLevel?: GradeLevel;
  onUpdatePet: (nextPet: VirtualPetRecord, diamondDelta: number) => Promise<void>;
}

const PET_SPECIES: Record<
  PetType,
  {
    label: string;
    stages: { minLevel: number; emoji: string; stageTitle: string }[];
    bgGradient: string;
  }
> = {
  dragon: {
    label: 'Rồng Thần Nhí',
    stages: [
      { minLevel: 1, emoji: '🥚', stageTitle: 'Trứng Rồng Nở' },
      { minLevel: 2, emoji: '🦎', stageTitle: 'Rồng Tập Bay' },
      { minLevel: 3, emoji: '🐲', stageTitle: 'Rồng Lửa Xanh' },
      { minLevel: 4, emoji: '🐉', stageTitle: 'Siêu Rồng Bầu Trời' },
    ],
    bgGradient: 'from-amber-100 via-orange-50 to-sky-100',
  },
  cat: {
    label: 'Mèo Mây Nhỏ',
    stages: [
      { minLevel: 1, emoji: '🐱', stageTitle: 'Mèo Con Tinh Nghịch' },
      { minLevel: 2, emoji: '😺', stageTitle: 'Mèo Mây Vui Vẻ' },
      { minLevel: 3, emoji: '😸', stageTitle: 'Mèo Thông Thái' },
      { minLevel: 4, emoji: '🦁', stageTitle: 'Sư Tử Nhí Dũng Cảm' },
    ],
    bgGradient: 'from-pink-100 via-rose-50 to-amber-100',
  },
  panda: {
    label: 'Gấu Trúc Bư',
    stages: [
      { minLevel: 1, emoji: '🐾', stageTitle: 'Gấu Nhỏ Mới Lớn' },
      { minLevel: 2, emoji: '🐼', stageTitle: 'Gấu Trúc Mũm Mĩm' },
      { minLevel: 3, emoji: '🎋', stageTitle: 'Hiệp Sĩ Trúc Xanh' },
      { minLevel: 4, emoji: '🐻‍❄️', stageTitle: 'Vua Gấu Thông Thái' },
    ],
    bgGradient: 'from-emerald-100 via-teal-50 to-lime-100',
  },
  fox: {
    label: 'Cáo Sao Nhỏ',
    stages: [
      { minLevel: 1, emoji: '🦊', stageTitle: 'Cáo Con Nhanh Nhẹn' },
      { minLevel: 2, emoji: '🦊', stageTitle: 'Cáo Lửa Tinh Anh' },
      { minLevel: 3, emoji: '🦊', stageTitle: 'Thám Tử Cáo Nhí' },
      { minLevel: 4, emoji: '🦊', stageTitle: 'Cáo Thần Ánh Sao' },
    ],
    bgGradient: 'from-orange-100 via-amber-50 to-yellow-100',
  },
  // Grade 7 THCS Teen Guardians
  owl: {
    label: 'Cú Học Bá',
    stages: [
      { minLevel: 1, emoji: '🪶', stageTitle: 'Tân Binh Tri Thức' },
      { minLevel: 2, emoji: '🦉', stageTitle: 'Học Giả Bóng Đêm' },
      { minLevel: 3, emoji: '🦉', stageTitle: 'Thủ Lĩnh Ngữ Pháp' },
      { minLevel: 4, emoji: '🦅', stageTitle: 'Đại Bàng Học Bá' },
    ],
    bgGradient: 'from-indigo-100 via-violet-50 to-sky-100',
  },
  wolf: {
    label: 'Sói Băng',
    stages: [
      { minLevel: 1, emoji: '🐾', stageTitle: 'Sói Con Tốc Độ' },
      { minLevel: 2, emoji: '🐺', stageTitle: 'Chiến Binh Băng Giá' },
      { minLevel: 3, emoji: '🐺', stageTitle: 'Thợ Săn Điểm 10' },
      { minLevel: 4, emoji: '🐺', stageTitle: 'Thần Sói Bắc Cực' },
    ],
    bgGradient: 'from-cyan-100 via-sky-50 to-indigo-100',
  },
  phoenix: {
    label: 'Phượng Hoàng Lửa',
    stages: [
      { minLevel: 1, emoji: '🔥', stageTitle: 'Đốm Lửa Khởi Đầu' },
      { minLevel: 2, emoji: '🐦‍🔥', stageTitle: 'Chim Lửa Kiêu Hãnh' },
      { minLevel: 3, emoji: '🐦‍🔥', stageTitle: 'Chiến Thần Rực Lửa' },
      { minLevel: 4, emoji: '🐦‍🔥', stageTitle: 'Phượng Hoàng Bất Tử' },
    ],
    bgGradient: 'from-rose-100 via-amber-50 to-orange-100',
  },
};

const PET_FOODS = [
  { id: 'apple', name: 'Táo năng lượng', emoji: '🍎', cost: 10, expGain: 25, hungerGain: 15, say: 'Tuyệt vời! +25 EXP tiến hóa!' },
  { id: 'milk', name: 'Sữa dinh dưỡng', emoji: '🥛', cost: 15, expGain: 40, hungerGain: 22, say: 'Awesome! Nạp đầy năng lượng! +40 EXP!' },
  { id: 'cake', name: 'Siêu năng lượng', emoji: '⚡', cost: 25, expGain: 75, hungerGain: 35, say: 'Đột phá sức mạnh! +75 EXP!' },
];

const PET_HATS = [
  { id: 'none', name: 'Mặc định', emoji: '✨', cost: 0 },
  { id: 'crown', name: 'Vương miện', emoji: '👑', cost: 30 },
  { id: 'wizard', name: 'Mũ Pháp sư', emoji: '🎩', cost: 35 },
  { id: 'ribbon', name: 'Kính Chiến binh', emoji: '🕶️', cost: 25 },
];

export function getPetVisual(petType: PetType, level: number) {
  const species = PET_SPECIES[petType] || PET_SPECIES.dragon;
  let chosen = species.stages[0];
  for (const st of species.stages) {
    if (level >= st.minLevel) chosen = st;
  }
  return { ...chosen, speciesLabel: species.label, bgGradient: species.bgGradient };
}

export function getTeenRankTier(stars: number) {
  if (stars >= 120) return { title: 'Cao Thủ Global Success', icon: '👑', nextAt: 216, color: 'from-amber-500 to-rose-600' };
  if (stars >= 70) return { title: 'Hạng Bạch Kim', icon: '💠', nextAt: 120, color: 'from-cyan-500 to-indigo-600' };
  if (stars >= 35) return { title: 'Hạng Vàng', icon: '🥇', nextAt: 70, color: 'from-amber-400 to-orange-500' };
  if (stars >= 15) return { title: 'Hạng Bạc', icon: '🥈', nextAt: 35, color: 'from-slate-400 to-slate-600' };
  return { title: 'Hạng Đồng', icon: '🥉', nextAt: 15, color: 'from-orange-400 to-amber-700' };
}

export const VirtualPetCard: React.FC<VirtualPetCardProps> = ({
  pet,
  diamonds,
  stars = 0,
  gradeLevel = 4,
  onUpdatePet,
}) => {
  const isG7 = gradeLevel === 7;
  const [speechBubble, setSpeechBubble] = useState(
    isG7
      ? 'Chinh phục đủ 6 kỹ năng mỗi Unit để leo hạng Cao Thủ nhé! 🔥'
      : 'Let’s learn English together! Học bài để mình mau lớn nhé! 💬'
  );
  const [editingName, setEditingName] = useState(false);
  const [nameDraft, setNameDraft] = useState(pet.pet_name);
  const [tab, setTab] = useState<'feed' | 'style'>('feed');
  const [busy, setBusy] = useState(false);

  const visual = getPetVisual(pet.pet_type, pet.level);
  const expNeeded = pet.level * 100;
  const expPercent = Math.min(100, Math.round((pet.exp / expNeeded) * 100));
  const currentHatObj = PET_HATS.find((h) => h.id === pet.equipped_hat);
  const rankTier = getTeenRankTier(stars);
  const rankPercent = Math.min(100, Math.round((stars / rankTier.nextAt) * 100));

  const speciesChoices: PetType[] = isG7
    ? ['owl', 'phoenix', 'wolf', 'dragon']
    : ['dragon', 'cat', 'panda', 'fox'];

  const handleFeed = async (food: (typeof PET_FOODS)[number]) => {
    if (busy) return;
    if (diamonds < food.cost) {
      setSpeechBubble(`Cần ${food.cost} 💎 để dùng ${food.name}. Hãy hoàn thành thêm bài tập nhé!`);
      return;
    }

    setBusy(true);
    let nextExp = pet.exp + food.expGain;
    let nextLevel = pet.level;
    let leveledUp = false;

    while (nextExp >= nextLevel * 100) {
      nextExp -= nextLevel * 100;
      nextLevel += 1;
      leveledUp = true;
    }

    const nextPet: VirtualPetRecord = {
      ...pet,
      level: nextLevel,
      exp: nextExp,
      hunger: Math.min(100, pet.hunger + food.hungerGain),
      happiness: Math.min(100, pet.happiness + 15),
    };

    try {
      await onUpdatePet(nextPet, -food.cost);
      if (leveledUp) {
        playCelebrationFanfare();
        setSpeechBubble(`🎉 LEVEL UP! Đã tiến hóa lên Cấp ${nextLevel} (${getPetVisual(pet.pet_type, nextLevel).stageTitle})!`);
      } else {
        playFeedPetSound();
        setSpeechBubble(food.say);
      }
    } finally {
      setBusy(false);
    }
  };

  const handleSelectHat = async (hat: (typeof PET_HATS)[number]) => {
    if (busy) return;
    playClickSound();
    const unlocked = Array.isArray(pet.unlocked_items) ? pet.unlocked_items : [];
    const ownsHat = hat.cost === 0 || unlocked.includes(hat.id);

    if (!ownsHat && diamonds < hat.cost) {
      setSpeechBubble(`Cần ${hat.cost} 💎 để mở khóa ${hat.name}!`);
      return;
    }

    setBusy(true);
    const nextUnlocked = ownsHat ? unlocked : [...unlocked, hat.id];
    const nextPet: VirtualPetRecord = {
      ...pet,
      equipped_hat: hat.id,
      unlocked_items: nextUnlocked,
    };

    try {
      await onUpdatePet(nextPet, ownsHat ? 0 : -hat.cost);
      playFeedPetSound();
      setSpeechBubble(hat.id === 'none' ? 'Gọn gàng sẵn sàng chiến đấu!' : `Đã trang bị ${hat.name}! Cực ngầu! ✨`);
    } finally {
      setBusy(false);
    }
  };

  const handleChangeSpecies = async (species: PetType) => {
    if (busy || species === pet.pet_type) return;
    playClickSound();
    setBusy(true);
    try {
      await onUpdatePet({ ...pet, pet_type: species }, 0);
      setSpeechBubble(`Sẵn sàng đồng hành! Mình là ${PET_SPECIES[species].label}!`);
    } finally {
      setBusy(false);
    }
  };

  const handleSaveName = async () => {
    setEditingName(false);
    if (!nameDraft.trim() || nameDraft.trim() === pet.pet_name) return;
    await onUpdatePet({ ...pet, pet_name: nameDraft.trim() }, 0);
  };

  return (
    <div
      className={`bg-white rounded-3xl shadow-lg border-3 overflow-hidden ${
        isG7 ? 'border-indigo-200' : 'border-amber-200'
      }`}
    >
      {/* Grade 7 THCS Competitive Rank Banner */}
      {isG7 && (
        <div className={`bg-gradient-to-r ${rankTier.color} px-4 py-3 text-white`}>
          <div className="flex items-center justify-between text-xs font-extrabold mb-1">
            <span className="flex items-center gap-1.5">
              <Shield className="w-4 h-4" />
              <span>
                {rankTier.icon} {rankTier.title}
              </span>
            </span>
            <span>
              ⭐ {stars} / {rankTier.nextAt} lên hạng
            </span>
          </div>
          <div className="h-2 bg-black/25 rounded-full overflow-hidden">
            <div
              className="h-full bg-white rounded-full transition-all duration-500"
              style={{ width: `${rankPercent}%` }}
            />
          </div>
        </div>
      )}

      {/* Top Stage Visual */}
      <div className={`bg-gradient-to-br ${visual.bgGradient} p-5 relative`}>
        <div className="flex items-center justify-between mb-2">
          <span className="px-3 py-1 rounded-full bg-white/90 text-slate-800 font-extrabold text-xs shadow-2xs">
            Lv.{pet.level} • {visual.stageTitle}
          </span>
          <span className="px-3 py-1 rounded-full bg-white/90 text-sky-700 font-extrabold text-xs shadow-2xs">
            💎 {diamonds}
          </span>
        </div>

        <div className="bg-white/95 rounded-2xl px-3.5 py-2 text-xs sm:text-sm font-bold text-slate-700 shadow-2xs border border-white mb-3">
          {speechBubble}
        </div>

        <div className="flex flex-col items-center py-2">
          <div className="relative inline-flex flex-col items-center animate-float select-none">
            {currentHatObj && currentHatObj.id !== 'none' && (
              <span className="text-3xl -mb-3 z-10">{currentHatObj.emoji}</span>
            )}
            <span className="text-7xl drop-shadow-md">{visual.emoji}</span>
          </div>

          <div className="mt-2 flex items-center gap-1.5">
            {editingName ? (
              <div className="flex items-center gap-1">
                <input
                  type="text"
                  value={nameDraft}
                  onChange={(e) => setNameDraft(e.target.value)}
                  maxLength={20}
                  className="px-2.5 py-1 rounded-xl border-2 border-indigo-400 bg-white font-extrabold text-sm text-center w-36"
                />
                <button
                  type="button"
                  onClick={handleSaveName}
                  className="p-1.5 rounded-xl bg-emerald-500 text-white cursor-pointer"
                >
                  <Check className="w-4 h-4" />
                </button>
              </div>
            ) : (
              <>
                <h3 className="text-xl font-black text-slate-800">{pet.pet_name}</h3>
                <button
                  type="button"
                  onClick={() => {
                    setNameDraft(pet.pet_name);
                    setEditingName(true);
                  }}
                  title="Đổi tên"
                  className="p-1 text-slate-400 hover:text-indigo-600 cursor-pointer"
                >
                  <Pencil className="w-3.5 h-3.5" />
                </button>
              </>
            )}
          </div>
        </div>

        <div className="space-y-2 mt-2 bg-white/85 p-3 rounded-2xl">
          <div>
            <div className="flex justify-between text-xs font-extrabold text-slate-700 mb-0.5">
              <span className="flex items-center gap-1">
                <Sparkles className="w-3.5 h-3.5 text-amber-500" /> EXP Linh vật
              </span>
              <span>
                {pet.exp} / {expNeeded}
              </span>
            </div>
            <div className="h-2.5 bg-slate-200 rounded-full overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-indigo-500 via-sky-500 to-emerald-400 transition-all duration-500"
                style={{ width: `${expPercent}%` }}
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 pt-1">
            <div>
              <div className="flex justify-between text-[11px] font-bold text-slate-600 mb-0.5">
                <span>⚡ Năng lượng</span>
                <span>{pet.hunger}%</span>
              </div>
              <div className="h-2 bg-slate-200 rounded-full overflow-hidden">
                <div className="h-full bg-emerald-400 transition-all" style={{ width: `${pet.hunger}%` }} />
              </div>
            </div>
            <div>
              <div className="flex justify-between text-[11px] font-bold text-slate-600 mb-0.5">
                <span className="flex items-center gap-0.5">
                  <Heart className="w-3 h-3 text-rose-500 fill-rose-500" /> Tinh thần
                </span>
                <span>{pet.happiness}%</span>
              </div>
              <div className="h-2 bg-slate-200 rounded-full overflow-hidden">
                <div className="h-full bg-rose-400 transition-all" style={{ width: `${pet.happiness}%` }} />
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Interactive Care Tabs */}
      <div className="p-4">
        <div className="grid grid-cols-2 gap-2 p-1 bg-slate-100 rounded-2xl mb-3">
          <button
            type="button"
            onClick={() => setTab('feed')}
            className={`py-2 rounded-xl text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer ${
              tab === 'feed' ? 'bg-white text-indigo-700 shadow-2xs' : 'text-slate-600'
            }`}
          >
            <Utensils className="w-3.5 h-3.5" /> {isG7 ? 'Nạp EXP' : 'Cho ăn tăng cấp'}
          </button>
          <button
            type="button"
            onClick={() => setTab('style')}
            className={`py-2 rounded-xl text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer ${
              tab === 'style' ? 'bg-white text-pink-700 shadow-2xs' : 'text-slate-600'
            }`}
          >
            <Crown className="w-3.5 h-3.5" /> {isG7 ? 'Trang bị & Linh vật' : 'Phụ kiện & Đổi thú'}
          </button>
        </div>

        {tab === 'feed' ? (
          <div className="grid grid-cols-3 gap-2">
            {PET_FOODS.map((food) => (
              <button
                key={food.id}
                type="button"
                disabled={busy}
                onClick={() => handleFeed(food)}
                className="btn-3d p-2.5 rounded-2xl border-2 border-amber-100 hover:border-amber-400 bg-amber-50/50 flex flex-col items-center text-center cursor-pointer"
              >
                <span className="text-2xl mb-1">{food.emoji}</span>
                <span className="text-[11px] font-extrabold text-slate-800 leading-tight">{food.name}</span>
                <span className="text-[11px] font-bold text-emerald-600">+{food.expGain} EXP</span>
                <span className="mt-1 px-2 py-0.5 rounded-full bg-sky-100 text-sky-800 text-[11px] font-black">
                  💎 {food.cost}
                </span>
              </button>
            ))}
          </div>
        ) : (
          <div className="space-y-3">
            <div className="grid grid-cols-4 gap-1.5">
              {PET_HATS.map((hat) => {
                const unlocked = hat.cost === 0 || (pet.unlocked_items || []).includes(hat.id);
                const active = pet.equipped_hat === hat.id;
                return (
                  <button
                    key={hat.id}
                    type="button"
                    disabled={busy}
                    onClick={() => handleSelectHat(hat)}
                    className={`btn-3d p-2 rounded-xl border-2 flex flex-col items-center text-center cursor-pointer ${
                      active
                        ? 'border-pink-500 bg-pink-50'
                        : 'border-slate-200 hover:border-pink-300 bg-white'
                    }`}
                  >
                    <span className="text-xl">{hat.emoji}</span>
                    <span className="text-[10px] font-extrabold text-slate-700 truncate w-full">
                      {hat.name}
                    </span>
                    <span className="text-[10px] font-bold text-pink-600">
                      {active ? 'Đang dùng' : unlocked ? 'Đã mở' : `💎${hat.cost}`}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="pt-1 border-t border-slate-100">
              <div className="text-[11px] font-bold text-slate-500 mb-1.5">
                {isG7 ? 'Chọn Linh vật Chiến hữu:' : 'Đổi bạn đồng hành:'}
              </div>
              <div className="grid grid-cols-4 gap-1.5">
                {speciesChoices.map((sp) => (
                  <button
                    key={sp}
                    type="button"
                    onClick={() => handleChangeSpecies(sp)}
                    title={PET_SPECIES[sp].label}
                    className={`py-1.5 px-2 rounded-xl border text-base cursor-pointer ${
                      pet.pet_type === sp
                        ? 'border-indigo-500 bg-indigo-50'
                        : 'border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    {PET_SPECIES[sp].stages[1].emoji}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
