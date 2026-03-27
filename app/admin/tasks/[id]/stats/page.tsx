"use client"

import { useEffect, useState } from "react"
import { useRouter, useParams } from "next/navigation"
import { ArrowLeft, Loader2, Users, CheckCircle, XCircle, Clock } from "lucide-react"

interface TaskStats {
  task: {
    id: string
    title: string
    description: string
    points: number
    type: string
  }
  stats: {
    total_attempts: number
    completed: number
    pending: number
    rejected: number
    completion_rate: number
  }
}

export default function TaskStatsPage() {
  const router = useRouter()
  const params = useParams()
  const taskId = params.id as string
  
  const [walletAddress, setWalletAddress] = useState<string | null>(null)
  const [stats, setStats] = useState<TaskStats | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    checkWallet()
  }, [])

  useEffect(() => {
    if (walletAddress && taskId) {
      loadStats()
    }
  }, [walletAddress, taskId])

  const checkWallet = async () => {
    try {
      const stored = localStorage.getItem("kabbalah_wallet")
      if (stored) {
        const { address } = JSON.parse(stored)
        setWalletAddress(address)
      } else {
        router.push("/")
      }
    } catch {
      router.push("/")
    }
  }

  const loadStats = async () => {
    if (!walletAddress || !taskId) return
    
    setLoading(true)
    try {
      const res = await fetch(`/api/admin/tasks/${taskId}/stats?wallet=${walletAddress}`)
      const data = await res.json()
      
      if (data.success) {
        setStats(data.data)
      } else {
        console.error("Failed to load stats:", data.error)
      }
    } catch (error) {
      console.error("Error loading stats:", error)
    } finally {
      setLoading(false)
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-black flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-[#FF9500]" />
      </div>
    )
  }

  if (!stats) {
    return (
      <div className="min-h-screen bg-black flex items-center justify-center">
        <div className="text-center">
          <p className="text-white/50 mb-4">Failed to load task statistics</p>
          <button
            onClick={() => router.push("/admin/tasks")}
            className="px-4 py-2 bg-[#FF9500] text-black font-bold hover:bg-[#FFB340]"
          >
            Back to Tasks
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-black text-white">
      <div className="container mx-auto px-4 py-8">
        <button
          onClick={() => router.push("/admin/tasks")}
          className="flex items-center gap-2 text-[#FF9500] hover:text-[#FFB340] mb-6"
        >
          <ArrowLeft size={20} />
          Back to Tasks
        </button>

        <div className="mb-8">
          <h1 className="text-3xl font-bold text-[#FF9500] mb-2">{stats.task.title}</h1>
          <p className="text-white/70">{stats.task.description}</p>
          <div className="flex gap-4 mt-4">
            <span className="px-3 py-1 bg-[#FF9500]/20 text-[#FF9500] rounded text-sm">
              {stats.task.points} KCODE
            </span>
            <span className="px-3 py-1 bg-white/10 text-white/70 rounded text-sm">
              {stats.task.type}
            </span>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
          <div className="p-6 border border-[#FF9500]/30 bg-[#0a0a0a]">
            <div className="flex items-center justify-between mb-2">
              <Users className="w-8 h-8 text-[#FF9500]" />
            </div>
            <div className="text-3xl font-bold text-white mb-1">
              {stats.stats.total_attempts}
            </div>
            <div className="text-white/50 text-sm">Total Attempts</div>
          </div>

          <div className="p-6 border border-green-500/30 bg-[#0a0a0a]">
            <div className="flex items-center justify-between mb-2">
              <CheckCircle className="w-8 h-8 text-green-400" />
            </div>
            <div className="text-3xl font-bold text-green-400 mb-1">
              {stats.stats.completed}
            </div>
            <div className="text-white/50 text-sm">Completed</div>
          </div>

          <div className="p-6 border border-yellow-500/30 bg-[#0a0a0a]">
            <div className="flex items-center justify-between mb-2">
              <Clock className="w-8 h-8 text-yellow-400" />
            </div>
            <div className="text-3xl font-bold text-yellow-400 mb-1">
              {stats.stats.pending}
            </div>
            <div className="text-white/50 text-sm">Pending Review</div>
          </div>

          <div className="p-6 border border-red-500/30 bg-[#0a0a0a]">
            <div className="flex items-center justify-between mb-2">
              <XCircle className="w-8 h-8 text-red-400" />
            </div>
            <div className="text-3xl font-bold text-red-400 mb-1">
              {stats.stats.rejected}
            </div>
            <div className="text-white/50 text-sm">Rejected</div>
          </div>
        </div>

        <div className="p-6 border border-[#FF9500]/30 bg-[#0a0a0a]">
          <h3 className="text-xl font-bold text-white mb-4">Completion Rate</h3>
          <div className="flex items-center gap-4">
            <div className="flex-1 bg-white/10 rounded-full h-4 overflow-hidden">
              <div
                className="bg-green-400 h-full transition-all duration-500"
                style={{ width: `${stats.stats.completion_rate}%` }}
              />
            </div>
            <div className="text-2xl font-bold text-white">
              {stats.stats.completion_rate.toFixed(1)}%
            </div>
          </div>
          <p className="text-white/50 text-sm mt-2">
            {stats.stats.completed} out of {stats.stats.total_attempts} attempts completed successfully
          </p>
        </div>
      </div>
    </div>
  )
}
