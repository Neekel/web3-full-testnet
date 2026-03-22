"use client"

import { useState, useEffect } from "react"
import { Plus, Edit, Trash2, BarChart3, Loader2, AlertCircle, CheckCircle, XCircle, Clock, ExternalLink } from "lucide-react"

interface Task {
  id: string
  title: string
  description: string
  points: number
  task_type: string
  verification_method: string
  status: string
  link: string
  icon: string
  verification_hint: string
  category: string
  completion_count: number
  total_points_distributed: number
  created_at: string
}

interface PendingReview {
  id: string
  user_id: string
  task_id: string
  task_type: string
  tweet_url: string | null
  evidence: any
  review_reason: string
  status: string
  created_at: string
  wallet_address: string
  twitter_username: string | null
  telegram_username: string | null
  discord_username: string | null
  total_kcode: number
  user_created_at: string
  task_title: string
  task_reward: number
}

export default function AdminTasksPage() {
  const [tasks, setTasks] = useState<Task[]>([])
  const [pendingReviews, setPendingReviews] = useState<PendingReview[]>([])
  const [loading, setLoading] = useState(true)
  const [reviewsLoading, setReviewsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [showCreateForm, setShowCreateForm] = useState(false)
  const [editingTask, setEditingTask] = useState<Task | null>(null)
  const [activeTab, setActiveTab] = useState<'tasks' | 'reviews'>('tasks')

  // Helper to get wallet address
  const getWalletAddress = () => {
    const stored = localStorage.getItem("kabbalah_wallet")
    if (!stored) return null
    try {
      const { address } = JSON.parse(stored)
      return address
    } catch {
      return null
    }
  }

  useEffect(() => {
    loadTasks()
    loadPendingReviews()
  }, [])

  const loadTasks = async () => {
    try {
      setLoading(true)
      setError(null)
      
      const wallet = getWalletAddress()
      if (!wallet) {
        setError("Please connect your wallet first")
        return
      }
      
      const res = await fetch(`/api/admin/tasks?wallet=${wallet}`, {
        method: "GET"
      })

      const data = await res.json()
      
      if (data.success) {
        setTasks(data.tasks)
      } else {
        setError(data.error || "Failed to load tasks")
      }
    } catch (err) {
      console.error("Error loading tasks:", err)
      setError("Failed to load tasks. Please check your admin permissions.")
    } finally {
      setLoading(false)
    }
  }

  const loadPendingReviews = async () => {
    try {
      setReviewsLoading(true)
      
      const wallet = getWalletAddress()
      if (!wallet) return
      
      const res = await fetch(`/api/admin/tasks/review?wallet=${wallet}`, {
        method: "GET"
      })

      const data = await res.json()
      
      if (data.success) {
        setPendingReviews(data.reviews)
      }
    } catch (err) {
      console.error("Error loading reviews:", err)
    } finally {
      setReviewsLoading(false)
    }
  }

  const handleReviewAction = async (reviewId: string, action: 'approve' | 'reject', adminNotes?: string) => {
    try {
      const wallet = getWalletAddress()
      if (!wallet) {
        alert("Please connect your wallet first")
        return
      }

      const res = await fetch(`/api/admin/tasks/review?wallet=${wallet}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          reviewId,
          action,
          adminNotes
        })
      })

      const data = await res.json()
      
      if (data.success) {
        alert(data.message)
        await loadPendingReviews() // Reload reviews
        await loadTasks() // Reload tasks to update stats
      } else {
        alert(data.error || `Failed to ${action} review`)
      }
    } catch (err) {
      console.error(`Error ${action}ing review:`, err)
      alert(`Failed to ${action} review`)
    }
  }

  const handleCreateTask = () => {
    setShowCreateForm(true)
    setEditingTask(null)
  }

  const handleEditTask = (task: Task) => {
    setEditingTask(task)
    setShowCreateForm(true)
  }

  const handleDeleteTask = async (taskId: string) => {
    if (!confirm("Are you sure you want to archive this task? (It will be hidden but not deleted)")) return

    try {
      const wallet = getWalletAddress()
      if (!wallet) {
        alert("Please connect your wallet first")
        return
      }

      const res = await fetch(`/api/admin/tasks/${taskId}?wallet=${wallet}`, {
        method: "DELETE"
      })

      const data = await res.json()
      
      if (data.success) {
        await loadTasks() // Reload tasks
      } else {
        alert(data.error || "Failed to archive task")
      }
    } catch (err) {
      console.error("Error archiving task:", err)
      alert("Failed to archive task")
    }
  }

  const handlePermanentDelete = async (taskId: string, taskTitle: string) => {
    if (!confirm(`⚠️ PERMANENT DELETE\n\nAre you sure you want to PERMANENTLY delete "${taskTitle}"?\n\nThis will:\n- Delete the task\n- Delete ALL completions\n- Cannot be undone!\n\nType "DELETE" to confirm.`)) return

    const confirmation = prompt('Type "DELETE" to confirm permanent deletion:')
    if (confirmation !== 'DELETE') {
      alert('Deletion cancelled')
      return
    }

    try {
      const wallet = getWalletAddress()
      if (!wallet) {
        alert("Please connect your wallet first")
        return
      }

      const res = await fetch(`/api/admin/tasks/${taskId}?wallet=${wallet}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: 'delete-permanent',
          confirm: true
        })
      })

      const data = await res.json()
      
      if (data.success) {
        alert(`Task deleted successfully!\n${data.completions_deleted} completions removed.`)
        await loadTasks() // Reload tasks
      } else {
        alert(data.error || "Failed to delete task")
      }
    } catch (err) {
      console.error("Error deleting task:", err)
      alert("Failed to delete task")
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-black text-white p-8">
        <div className="flex items-center justify-center py-16">
          <Loader2 size={32} className="animate-spin text-[#FF9500]" />
          <span className="ml-3 text-xl">Loading admin panel...</span>
        </div>
      </div>
    )
  }

  if (error) {
    return (
      <div className="min-h-screen bg-black text-white p-8">
        <div className="max-w-4xl mx-auto">
          <h1 className="text-3xl font-bold mb-8">Admin - Tasks Management</h1>
          <div className="p-6 bg-red-500/10 border border-red-500/30 text-red-400 flex items-center gap-3">
            <AlertCircle size={20} />
            <div>
              <p className="font-medium">Access Denied</p>
              <p className="text-sm text-red-300 mt-1">{error}</p>
              <button 
                onClick={loadTasks}
                className="mt-2 text-sm underline hover:no-underline"
              >
                Retry
              </button>
            </div>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-black text-white p-8">
      <div className="max-w-6xl mx-auto">
        <div className="flex items-center justify-between mb-8">
          <div>
            <h1 className="text-3xl font-bold">Admin - Tasks Management</h1>
            <p className="text-white/50 text-sm mt-1">
              {pendingReviews.length > 0 && (
                <span className="text-[#FF9500]">
                  {pendingReviews.length} pending review{pendingReviews.length !== 1 ? 's' : ''}
                </span>
              )}
            </p>
          </div>
          <button
            onClick={handleCreateTask}
            className="flex items-center gap-2 px-4 py-2 bg-[#FF9500] text-black font-bold hover:bg-[#FFB340] transition-colors"
          >
            <Plus size={20} />
            Create Task
          </button>
        </div>

        {/* Tabs */}
        <div className="flex gap-2 mb-6 border-b border-[#FF9500]/30">
          <button
            onClick={() => setActiveTab('tasks')}
            className={`px-4 py-2 font-medium transition-colors ${
              activeTab === 'tasks'
                ? 'text-[#FF9500] border-b-2 border-[#FF9500]'
                : 'text-white/50 hover:text-white'
            }`}
          >
            Tasks ({tasks.length})
          </button>
          <button
            onClick={() => setActiveTab('reviews')}
            className={`px-4 py-2 font-medium transition-colors relative ${
              activeTab === 'reviews'
                ? 'text-[#FF9500] border-b-2 border-[#FF9500]'
                : 'text-white/50 hover:text-white'
            }`}
          >
            Manual Reviews ({pendingReviews.length})
            {pendingReviews.length > 0 && (
              <span className="absolute -top-1 -right-1 w-2 h-2 bg-red-500 rounded-full animate-pulse" />
            )}
          </button>
        </div>

        {/* Tasks Tab */}
        {activeTab === 'tasks' && (
          <>
            {/* Tasks Table */}
            <div className="bg-[#0a0a0a] border border-[#FF9500]/30 overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead className="bg-[#FF9500]/10 border-b border-[#FF9500]/30">
                    <tr>
                      <th className="text-left p-4 font-medium">Task</th>
                      <th className="text-left p-4 font-medium">Type</th>
                      <th className="text-left p-4 font-medium">KCODE</th>
                      <th className="text-left p-4 font-medium">Status</th>
                      <th className="text-left p-4 font-medium">Completions</th>
                      <th className="text-left p-4 font-medium">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {tasks.map((task) => (
                      <tr key={task.id} className="border-b border-[#FF9500]/10 hover:bg-[#FF9500]/5">
                        <td className="p-4">
                          <div>
                            <p className="font-medium text-white">{task.title}</p>
                            <p className="text-sm text-white/60">{task.description}</p>
                          </div>
                        </td>
                        <td className="p-4">
                          <span className="px-2 py-1 bg-blue-500/20 text-blue-300 text-xs rounded">
                            {task.task_type}
                          </span>
                        </td>
                        <td className="p-4 text-green-400 font-bold">{task.tokens || 0}</td>
                        <td className="p-4">
                          <span className={`px-2 py-1 text-xs rounded ${
                            task.status === 'active' 
                              ? 'bg-green-500/20 text-green-300' 
                              : 'bg-gray-500/20 text-gray-300'
                          }`}>
                            {task.status}
                          </span>
                        </td>
                        <td className="p-4 text-white/80">{task.completion_count}</td>
                        <td className="p-4">
                          <div className="flex items-center gap-2">
                            <button
                              onClick={() => handleEditTask(task)}
                              className="p-2 text-blue-400 hover:text-blue-300 hover:bg-blue-500/10 rounded"
                              title="Edit Task"
                            >
                              <Edit size={16} />
                            </button>
                            <button
                              onClick={() => handleDeleteTask(task.id)}
                              className="p-2 text-yellow-400 hover:text-yellow-300 hover:bg-yellow-500/10 rounded"
                              title="Archive Task (Hide)"
                            >
                              <Trash2 size={16} />
                            </button>
                            <button
                              onClick={() => handlePermanentDelete(task.id, task.title)}
                              className="p-2 text-red-400 hover:text-red-300 hover:bg-red-500/10 rounded"
                              title="⚠️ Permanent Delete"
                            >
                              <Trash2 size={16} className="fill-current" />
                            </button>
                            <button
                              onClick={() => window.location.href = `/admin/tasks/${task.id}/stats`}
                              className="p-2 text-purple-400 hover:text-purple-300 hover:bg-purple-500/10 rounded"
                              title="View Stats"
                            >
                              <BarChart3 size={16} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {tasks.length === 0 && (
              <div className="text-center py-12 text-white/60">
                <p>No tasks found. Create your first task to get started.</p>
              </div>
            )}
          </>
        )}

        {/* Manual Reviews Tab */}
        {activeTab === 'reviews' && (
          <div className="space-y-4">
            {reviewsLoading ? (
              <div className="flex items-center justify-center py-16">
                <Loader2 size={32} className="animate-spin text-[#FF9500]" />
                <span className="ml-3 text-xl">Loading reviews...</span>
              </div>
            ) : pendingReviews.length === 0 ? (
              <div className="text-center py-16 bg-[#0a0a0a] border border-[#FF9500]/30">
                <CheckCircle size={48} className="mx-auto text-green-500 mb-4" />
                <p className="text-xl font-medium text-white mb-2">All caught up!</p>
                <p className="text-white/50">No pending reviews at the moment.</p>
              </div>
            ) : (
              pendingReviews.map((review) => (
                <ReviewCard
                  key={review.id}
                  review={review}
                  onApprove={(notes) => handleReviewAction(review.id, 'approve', notes)}
                  onReject={(notes) => handleReviewAction(review.id, 'reject', notes)}
                />
              ))
            )}
          </div>
        )}

        {/* Simple Create/Edit Form Modal */}
        {showCreateForm && (
          <TaskFormModal
            task={editingTask}
            onClose={() => {
              setShowCreateForm(false)
              setEditingTask(null)
            }}
            onSave={() => {
              setShowCreateForm(false)
              setEditingTask(null)
              loadTasks()
            }}
          />
        )}
      </div>
    </div>
  )
}

// Simple Task Form Modal Component
function TaskFormModal({ 
  task, 
  onClose, 
  onSave 
}: { 
  task: Task | null
  onClose: () => void
  onSave: () => void
}) {
  const [formData, setFormData] = useState({
    title: task?.title || "",
    description: task?.description || "",
    tokens: task?.tokens || 0,
    task_type: task?.task_type || "twitter_follow",
    link: task?.link || ""
  })
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setSaving(true)
    setError(null)

    try {
      // Get wallet from localStorage
      const stored = localStorage.getItem("kabbalah_wallet")
      if (!stored) {
        setError("Please connect your wallet first")
        return
      }
      
      const { address } = JSON.parse(stored)
      
      const url = task 
        ? `/api/admin/tasks/${task.id}?wallet=${address}` 
        : `/api/admin/tasks?wallet=${address}`
      const method = task ? "PUT" : "POST"

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(formData)
      })

      const data = await res.json()
      
      if (data.success) {
        onSave()
      } else {
        setError(data.error || "Failed to save task")
      }
    } catch (err) {
      console.error("Error saving task:", err)
      setError("Failed to save task")
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="fixed inset-0 bg-black/80 flex items-center justify-center p-4 z-50">
      <div className="bg-[#0a0a0a] border border-[#FF9500]/30 p-6 max-w-md w-full">
        <h2 className="text-xl font-bold mb-4">
          {task ? "Edit Task" : "Create New Task"}
        </h2>

        {error && (
          <div className="mb-4 p-3 bg-red-500/10 border border-red-500/30 text-red-400 text-sm">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium mb-1">Title</label>
            <input
              type="text"
              value={formData.title}
              onChange={(e) => setFormData({ ...formData, title: e.target.value })}
              className="w-full bg-black border border-[#FF9500]/30 px-3 py-2 text-white focus:outline-none focus:border-[#FF9500]"
              required
            />
          </div>

          <div>
            <label className="block text-sm font-medium mb-1">Description</label>
            <textarea
              value={formData.description}
              onChange={(e) => setFormData({ ...formData, description: e.target.value })}
              className="w-full bg-black border border-[#FF9500]/30 px-3 py-2 text-white focus:outline-none focus:border-[#FF9500] h-20"
            />
          </div>

          <div>
            <label className="block text-sm font-medium mb-1">KCODE Tokens</label>
            <input
              type="number"
              step="0.1"
              value={formData.tokens}
              onChange={(e) => setFormData({ ...formData, tokens: parseFloat(e.target.value) || 0 })}
              className="w-full bg-black border border-[#FF9500]/30 px-3 py-2 text-white focus:outline-none focus:border-[#FF9500]"
              min="0"
              placeholder="e.g. 0.5, 1, 10"
              required
            />
            <p className="text-xs text-white/50 mt-1">Supports decimals: 0.1, 0.5, 1, etc.</p>
          </div>

          <div>
            <label className="block text-sm font-medium mb-1">Task Type</label>
            <select
              value={formData.task_type}
              onChange={(e) => setFormData({ ...formData, task_type: e.target.value })}
              className="w-full bg-black border border-[#FF9500]/30 px-3 py-2 text-white focus:outline-none focus:border-[#FF9500]"
            >
              <optgroup label="Twitter Tasks">
                <option value="twitter_follow">Twitter Follow</option>
                <option value="twitter_engagement">Twitter Engagement (Like/Retweet/Comment)</option>
              </optgroup>
              <optgroup label="Social Tasks">
                <option value="telegram_channel">Telegram Channel</option>
                <option value="telegram_chat">Telegram Chat</option>
                <option value="discord">Discord</option>
              </optgroup>
              <optgroup label="Other">
                <option value="custom">Custom</option>
              </optgroup>
            </select>
            <p className="text-xs text-white/50 mt-1">
              {formData.task_type === 'twitter_engagement' && 
                'Verified by comment link (includes like & retweet)'}
            </p>
          </div>

          <div>
            <label className="block text-sm font-medium mb-1">Link (Optional)</label>
            <input
              type="url"
              value={formData.link}
              onChange={(e) => setFormData({ ...formData, link: e.target.value })}
              className="w-full bg-black border border-[#FF9500]/30 px-3 py-2 text-white focus:outline-none focus:border-[#FF9500]"
              placeholder="https://..."
            />
          </div>

          <div className="flex gap-3 pt-4">
            <button
              type="submit"
              disabled={saving}
              className="flex-1 bg-[#FF9500] text-black font-bold py-2 px-4 hover:bg-[#FFB340] disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {saving ? (
                <div className="flex items-center justify-center gap-2">
                  <Loader2 size={16} className="animate-spin" />
                  Saving...
                </div>
              ) : (
                task ? "Update Task" : "Create Task"
              )}
            </button>
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 border border-[#FF9500]/30 text-white hover:bg-[#FF9500]/10"
            >
              Cancel
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

// Review Card Component
function ReviewCard({
  review,
  onApprove,
  onReject
}: {
  review: PendingReview
  onApprove: (notes?: string) => void
  onReject: (notes?: string) => void
}) {
  const [showNotes, setShowNotes] = useState(false)
  const [notes, setNotes] = useState("")
  const [processing, setProcessing] = useState(false)

  const handleAction = async (action: 'approve' | 'reject') => {
    if (showNotes && !notes.trim()) {
      alert("Please enter admin notes")
      return
    }

    setProcessing(true)
    try {
      if (action === 'approve') {
        await onApprove(notes || undefined)
      } else {
        await onReject(notes || undefined)
      }
    } finally {
      setProcessing(false)
      setShowNotes(false)
      setNotes("")
    }
  }

  const accountAge = Math.floor((Date.now() - new Date(review.user_created_at).getTime()) / (1000 * 60 * 60))
  const isNewAccount = accountAge < 24

  return (
    <div className="bg-[#0a0a0a] border border-[#FF9500]/30 p-6">
      <div className="flex items-start justify-between mb-4">
        <div className="flex-1">
          <div className="flex items-center gap-3 mb-2">
            <h3 className="text-lg font-bold text-white">{review.task_title}</h3>
            <span className="px-2 py-1 bg-blue-500/20 text-blue-300 text-xs rounded">
              {review.task_type}
            </span>
            {isNewAccount && (
              <span className="px-2 py-1 bg-yellow-500/20 text-yellow-300 text-xs rounded flex items-center gap-1">
                <Clock size={12} />
                New Account
              </span>
            )}
          </div>
          <p className="text-white/50 text-sm">
            Reward: <span className="text-green-400 font-bold">{review.task_reward} KCODE</span>
          </p>
        </div>
        <div className="text-right text-sm text-white/50">
          <p>{new Date(review.created_at).toLocaleString()}</p>
          <p className="text-xs">{accountAge}h old account</p>
        </div>
      </div>

      {/* User Info */}
      <div className="grid grid-cols-2 gap-4 mb-4 p-4 bg-black/50 border border-[#FF9500]/10">
        <div>
          <p className="text-xs text-white/50 mb-1">Wallet</p>
          <p className="text-sm font-mono text-white">
            {review.wallet_address.slice(0, 10)}...{review.wallet_address.slice(-8)}
          </p>
        </div>
        <div>
          <p className="text-xs text-white/50 mb-1">Total KCODE</p>
          <p className="text-sm font-bold text-green-400">{review.total_kcode}</p>
        </div>
        {review.twitter_username && (
          <div>
            <p className="text-xs text-white/50 mb-1">Twitter</p>
            <p className="text-sm text-white">@{review.twitter_username}</p>
          </div>
        )}
        {review.telegram_username && (
          <div>
            <p className="text-xs text-white/50 mb-1">Telegram</p>
            <p className="text-sm text-white">@{review.telegram_username}</p>
          </div>
        )}
        {review.discord_username && (
          <div>
            <p className="text-xs text-white/50 mb-1">Discord</p>
            <p className="text-sm text-white">{review.discord_username}</p>
          </div>
        )}
      </div>

      {/* Review Reason */}
      <div className="mb-4 p-3 bg-yellow-500/10 border border-yellow-500/30 text-yellow-300 text-sm">
        <p className="font-medium mb-1">Review Reason:</p>
        <p>{review.review_reason}</p>
      </div>

      {/* Tweet URL */}
      {review.tweet_url && (
        <div className="mb-4">
          <p className="text-xs text-white/50 mb-2">Submitted URL:</p>
          <a
            href={review.tweet_url}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-2 text-[#FF9500] hover:underline text-sm"
          >
            <ExternalLink size={14} />
            {review.tweet_url}
          </a>
        </div>
      )}

      {/* Evidence */}
      {review.evidence && (
        <div className="mb-4">
          <p className="text-xs text-white/50 mb-2">Evidence:</p>
          <pre className="text-xs bg-black/50 p-3 border border-[#FF9500]/10 overflow-x-auto text-white/70">
            {JSON.stringify(review.evidence, null, 2)}
          </pre>
        </div>
      )}

      {/* Admin Notes Input */}
      {showNotes && (
        <div className="mb-4">
          <label className="block text-sm font-medium mb-2 text-white">Admin Notes (Optional)</label>
          <textarea
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Add notes about this review decision..."
            className="w-full bg-black border border-[#FF9500]/30 px-3 py-2 text-white focus:outline-none focus:border-[#FF9500] h-20 text-sm"
          />
        </div>
      )}

      {/* Actions */}
      <div className="flex gap-3">
        {!showNotes ? (
          <>
            <button
              onClick={() => handleAction('approve')}
              disabled={processing}
              className="flex-1 flex items-center justify-center gap-2 px-4 py-2 bg-green-500 text-white font-bold hover:bg-green-600 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <CheckCircle size={16} />
              {processing ? "Processing..." : "Approve"}
            </button>
            <button
              onClick={() => handleAction('reject')}
              disabled={processing}
              className="flex-1 flex items-center justify-center gap-2 px-4 py-2 bg-red-500 text-white font-bold hover:bg-red-600 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <XCircle size={16} />
              {processing ? "Processing..." : "Reject"}
            </button>
            <button
              onClick={() => setShowNotes(true)}
              className="px-4 py-2 border border-[#FF9500]/30 text-white hover:bg-[#FF9500]/10"
            >
              Add Notes
            </button>
          </>
        ) : (
          <>
            <button
              onClick={() => handleAction('approve')}
              disabled={processing}
              className="flex-1 flex items-center justify-center gap-2 px-4 py-2 bg-green-500 text-white font-bold hover:bg-green-600 disabled:opacity-50"
            >
              <CheckCircle size={16} />
              Approve with Notes
            </button>
            <button
              onClick={() => handleAction('reject')}
              disabled={processing}
              className="flex-1 flex items-center justify-center gap-2 px-4 py-2 bg-red-500 text-white font-bold hover:bg-red-600 disabled:opacity-50"
            >
              <XCircle size={16} />
              Reject with Notes
            </button>
            <button
              onClick={() => {
                setShowNotes(false)
                setNotes("")
              }}
              className="px-4 py-2 border border-[#FF9500]/30 text-white hover:bg-[#FF9500]/10"
            >
              Cancel
            </button>
          </>
        )}
      </div>
    </div>
  )
}