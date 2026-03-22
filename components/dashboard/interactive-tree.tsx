"use client"

import { Crown, Brain, Eye, Heart, Shield, Sun, Zap, Sparkles, Circle, Home, Lock } from "lucide-react"

interface InteractiveTreeProps {
  walletAddress: string
  totalKcode: number
  unlockedSephirot: number[]
  onSephirotUnlock: (sephirotId: number) => void
}

// Sephirot в порядке открытия (снизу вверх по Каббале)
const SEPHIROT_DATA = [
  { 
    id: 1, 
    name: "Malkuth", 
    icon: Home, 
    required_kcode: 0, 
    unlock_cost: 0,
    description: "Kingdom - The physical world and manifestation",
    color: "#8B4513"
  },
  { 
    id: 2, 
    name: "Yesod", 
    icon: Circle, 
    required_kcode: 100, 
    unlock_cost: 50,
    description: "Foundation - Connection between physical and spiritual",
    color: "#9370DB"
  },
  { 
    id: 3, 
    name: "Hod", 
    icon: Sparkles, 
    required_kcode: 250, 
    unlock_cost: 100,
    description: "Glory - Intellect and communication",
    color: "#FF8C00"
  },
  { 
    id: 4, 
    name: "Netzach", 
    icon: Zap, 
    required_kcode: 500, 
    unlock_cost: 150,
    description: "Victory - Emotions and endurance",
    color: "#32CD32"
  },
  { 
    id: 5, 
    name: "Tiphareth", 
    icon: Sun, 
    required_kcode: 1000, 
    unlock_cost: 250,
    description: "Beauty - Harmony and balance",
    color: "#FFD700"
  },
  { 
    id: 6, 
    name: "Geburah", 
    icon: Shield, 
    required_kcode: 2000, 
    unlock_cost: 400,
    description: "Strength - Judgment and discipline",
    color: "#DC143C"
  },
  { 
    id: 7, 
    name: "Chesed", 
    icon: Heart, 
    required_kcode: 3500, 
    unlock_cost: 600,
    description: "Mercy - Kindness and compassion",
    color: "#4169E1"
  },
  { 
    id: 8, 
    name: "Binah", 
    icon: Eye, 
    required_kcode: 5500, 
    unlock_cost: 800,
    description: "Understanding - Insight and contemplation",
    color: "#000080"
  },
  { 
    id: 9, 
    name: "Chokmah", 
    icon: Brain, 
    required_kcode: 8000, 
    unlock_cost: 1000,
    description: "Wisdom - Creativity and inspiration",
    color: "#808080"
  },
  { 
    id: 10, 
    name: "Kether", 
    icon: Crown, 
    required_kcode: 12000, 
    unlock_cost: 1500,
    description: "Crown - Unity with the divine",
    color: "#FFFFFF"
  },
]

export function InteractiveTree({ 
  walletAddress, 
  totalKcode, 
  unlockedSephirot,
  onSephirotUnlock 
}: InteractiveTreeProps) {
  return (
    <div className="p-6 border border-[#FF9500]/30 bg-[#0a0a0a] relative overflow-hidden">
      {/* Coming Soon Overlay */}
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm z-10 flex items-center justify-center">
        <div className="text-center">
          <Sparkles className="w-16 h-16 text-[#FF9500] mx-auto mb-4 animate-pulse" />
          <h3 className="text-3xl font-bold text-white font-serif mb-2">Coming Soon</h3>
          <p className="text-white/70 text-sm max-w-md">
            The sacred Tree of Life will be revealed soon. Unlock mystical Sephirot and mint unique NFTs.
          </p>
        </div>
      </div>

      {/* Background Content (blurred) */}
      <div className="opacity-30">
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-xl font-bold text-white font-serif">Tree of Life</h2>
          <span className="text-white/50 text-sm">0/10 Sephirot</span>
        </div>

        <p className="text-white/50 text-sm mb-6">
          Unlock Sephirot sequentially from Malkuth to Kether. Each unlocked Sephirot mints an NFT to your wallet.
        </p>

        {/* Sephirot Grid Preview */}
        <div className="grid grid-cols-5 gap-3 mb-6">
          {SEPHIROT_DATA.slice().reverse().map((sephirot) => {
            const Icon = sephirot.icon
            return (
              <div
                key={sephirot.id}
                className="relative aspect-square flex flex-col items-center justify-center p-3 border-2 border-white/10 bg-black/50"
              >
                <Lock className="w-3 h-3 text-white/30 absolute top-1 right-1" />
                <Icon className="w-8 h-8 mb-1 text-white/20" />
                <span className="text-[10px] font-medium text-center text-white/30">
                  {sephirot.name}
                </span>
              </div>
            )
          })}
        </div>

        {/* Progress Info */}
        <div className="p-4 bg-black/50 border border-[#FF9500]/20">
          <div className="flex items-center justify-between mb-2">
            <span className="text-white/70 text-sm">Your KCODE:</span>
            <span className="text-[#FF9500] font-bold">{totalKcode.toFixed(1)}</span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-white/70 text-sm">Next unlock:</span>
            <span className="text-white/50 text-sm">Malkuth (0 KCODE)</span>
          </div>
        </div>
      </div>
    </div>
  )
}
