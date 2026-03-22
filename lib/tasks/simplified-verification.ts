/**
 * 🔍 УПРОЩЕННАЯ СИСТЕМА ВЕРИФИКАЦИИ ЗАДАЧ
 * Без Twitter API - проверка через Syndication API и логику
 */

import { createAdminClient } from "@/lib/supabase/admin"

export interface VerificationResult {
  success: boolean
  error?: string
  evidence?: any
  needsManualReview?: boolean
  reviewReason?: string
}

export interface TaskVerificationData {
  taskId: string
  taskType: string
  userId: string
  walletAddress: string
  tweetUrl?: string
  userAgent?: string
  ipAddress?: string
}

/**
 * 🎯 УПРОЩЕННАЯ СИСТЕМА ВЕРИФИКАЦИИ
 */
export class SimplifiedTaskVerification {
  private supabase: any

  constructor() {
    this.supabase = createAdminClient()
  }

  /**
   * Главная функция верификации
   */
  async verifyTask(data: TaskVerificationData): Promise<VerificationResult> {
    try {
      console.log('[TaskVerification] Starting verification for:', data.taskType)

      // 1. Проверка дублирования (ПЕРВЫМ делом)
      const isDuplicate = await this.checkTaskDuplication(data)
      if (isDuplicate) {
        return {
          success: false,
          error: 'You have already completed this task'
        }
      }

      // 2. Rate limiting - не более 5 попыток в минуту
      const recentAttempts = await this.checkRecentVerificationAttempts(data.userId, data.taskId)
      if (recentAttempts >= 5) {
        return {
          success: false,
          error: 'Too many verification attempts. Please wait a minute before trying again.'
        }
      }

      // 3. Специфичная верификация по типу задачи
      let verificationResult: VerificationResult

      switch (data.taskType) {
        case 'twitter_follow':
          verificationResult = await this.verifyTwitterFollow(data)
          break
        
        case 'twitter_engagement':
          verificationResult = await this.verifyTwitterEngagement(data)
          break
        
        case 'telegram_channel':
        case 'telegram_chat':
          verificationResult = await this.verifyTelegramTask(data)
          break
        
        case 'discord':
          verificationResult = await this.verifyDiscordTask(data)
          break
        
        default:
          verificationResult = {
            success: false,
            error: `Unknown task type: ${data.taskType}`
          }
      }

      // 4. Логирование попытки
      await this.logVerificationAttempt(data, verificationResult)

      return verificationResult

    } catch (error) {
      console.error('[TaskVerification] Error:', error)
      return {
        success: false,
        error: 'Verification system error. Please try again.'
      }
    }
  }

  /**
   * 🐦 TWITTER FOLLOW VERIFICATION
   * Упрощенная проверка: требуем подключенный Twitter
   */
  private async verifyTwitterFollow(data: TaskVerificationData): Promise<VerificationResult> {
    try {
      // Получаем информацию о пользователе
      const { data: user } = await this.supabase
        .from('users')
        .select('twitter_username, created_at')
        .eq('id', data.userId)
        .single()

      if (!user?.twitter_username) {
        return {
          success: false,
          error: 'Twitter account not connected. Please connect your Twitter account in Profile tab first.'
        }
      }

      // Проверяем возраст аккаунта (защита от ботов)
      const accountAge = Date.now() - new Date(user.created_at).getTime()
      const hoursSinceCreation = accountAge / (1000 * 60 * 60)

      if (hoursSinceCreation < 1) {
        // Новый аккаунт - отправляем на manual review
        return {
          success: true,
          needsManualReview: true,
          reviewReason: 'New account (< 1 hour old)',
          evidence: {
            twitterUsername: user.twitter_username,
            verifiedAt: new Date().toISOString(),
            accountAge: hoursSinceCreation
          }
        }
      }

      // Принимаем если Twitter подключен
      return {
        success: true,
        evidence: {
          twitterUsername: user.twitter_username,
          verifiedAt: new Date().toISOString()
        }
      }

    } catch (error) {
      console.error('[TaskVerification] Twitter follow error:', error)
      return {
        success: false,
        error: 'Unable to verify Twitter follow. Please try again later.'
      }
    }
  }

  /**
   * 🔥 TWITTER ENGAGEMENT VERIFICATION (Like + Retweet + Comment)
   * Проверяем ссылку на комментарий (единственное что можем проверить)
   * Лайк и ретвит проверить невозможно без Twitter API
   */
  private async verifyTwitterEngagement(data: TaskVerificationData): Promise<VerificationResult> {
    // Для engagement ОБЯЗАТЕЛЬНО нужна ссылка на комментарий
    if (!data.tweetUrl) {
      return {
        success: false,
        error: 'Please provide the URL of your comment on the original tweet'
      }
    }

    try {
      // Получаем информацию о задании
      const { data: task } = await this.supabase
        .from('tasks')
        .select('action_url, title, description')
        .eq('id', data.taskId)
        .single()

      if (!task) {
        return {
          success: false,
          error: 'Task not found'
        }
      }

      if (!task.action_url) {
        return {
          success: false,
          error: 'Task configuration error: missing action_url'
        }
      }

      // Получаем Twitter username пользователя
      const { data: user } = await this.supabase
        .from('users')
        .select('twitter_username')
        .eq('id', data.userId)
        .single()

      if (!user?.twitter_username) {
        return {
          success: false,
          error: 'Twitter account not connected. Please connect your Twitter account first.'
        }
      }

      // Извлекаем ID оригинального твита
      const originalTweetId = this.extractTweetId(task.action_url)
      if (!originalTweetId) {
        return {
          success: false,
          error: 'Invalid task configuration: cannot extract tweet ID from action_url'
        }
      }

      // Извлекаем ID комментария
      const commentTweetId = this.extractTweetId(data.tweetUrl)
      if (!commentTweetId) {
        return {
          success: false,
          error: 'Invalid tweet URL format. Please provide a valid Twitter comment URL.'
        }
      }

      // Проверяем что комментарий от пользователя
      const commentAuthor = await this.extractTwitterUsername(data.tweetUrl)
      if (!commentAuthor || commentAuthor.toLowerCase() !== user.twitter_username.toLowerCase()) {
        return {
          success: false,
          error: `Please provide YOUR comment URL from your account (@${user.twitter_username}), not from @${commentAuthor || 'unknown'}`
        }
      }

      // Проверяем что комментарий не использован ранее
      const { data: existingWithSameComment } = await this.supabase
        .from('tasks_completion')
        .select('id')
        .eq('task_id', data.taskId)
        .contains('task_data', { commentTweetUrl: data.tweetUrl })
        .limit(1)

      if (existingWithSameComment && existingWithSameComment.length > 0) {
        return {
          success: false,
          error: 'This comment has already been used for this task'
        }
      }

      // Получаем информацию о комментарии через Syndication API
      const commentData = await this.fetchTweetData(commentTweetId)
      if (!commentData) {
        return {
          success: false,
          error: 'Unable to verify comment. Please make sure the tweet is public and try again.'
        }
      }

      // Проверяем что это reply на оригинальный твит
      const isReplyToOriginal = commentData.in_reply_to_status_id_str === originalTweetId
      
      if (!isReplyToOriginal) {
        return {
          success: false,
          error: 'Your comment must be a direct reply to the original tweet from the task'
        }
      }

      // Проверяем наличие хештега #KabbalahCode (опционально, зависит от задания)
      const hasHashtag = commentData.text?.toLowerCase().includes('#kabbalahcode') || 
                         commentData.text?.toLowerCase().includes('kabbalahcode')

      // ✅ Все проверки пройдены
      // Мы проверили комментарий, лайк и ретвит проверить невозможно - доверяем пользователю
      return {
        success: true,
        evidence: {
          originalTweetId,
          commentTweetId,
          commentUrl: data.tweetUrl,
          twitterUsername: user.twitter_username,
          commentText: commentData.text,
          hasHashtag,
          isReplyToOriginal,
          verifiedAt: new Date().toISOString(),
          note: 'Comment verified. Like and retweet cannot be verified without Twitter API.'
        }
      }

    } catch (error) {
      console.error('[TaskVerification] Twitter engagement error:', error)
      return {
        success: false,
        error: 'Unable to verify Twitter engagement. Please try again later.'
      }
    }
  }

  /**
   * ✈️ TELEGRAM VERIFICATION
   */
  private async verifyTelegramTask(data: TaskVerificationData): Promise<VerificationResult> {
    try {
      const { data: user } = await this.supabase
        .from('users')
        .select('telegram_username')
        .eq('id', data.userId)
        .single()

      if (!user?.telegram_username) {
        return {
          success: false,
          error: 'Telegram account not connected. Please connect your Telegram account in Profile tab first.'
        }
      }

      return {
        success: true,
        evidence: {
          telegramUsername: user.telegram_username,
          verifiedAt: new Date().toISOString()
        }
      }

    } catch (error) {
      console.error('[TaskVerification] Telegram error:', error)
      return {
        success: false,
        error: 'Unable to verify Telegram. Please try again later.'
      }
    }
  }

  /**
   * 💬 DISCORD VERIFICATION
   */
  private async verifyDiscordTask(data: TaskVerificationData): Promise<VerificationResult> {
    try {
      const { data: user } = await this.supabase
        .from('users')
        .select('discord_username')
        .eq('id', data.userId)
        .single()

      if (!user?.discord_username) {
        return {
          success: false,
          error: 'Discord account not connected. Please connect your Discord account in Profile tab first.'
        }
      }

      return {
        success: true,
        evidence: {
          discordUsername: user.discord_username,
          verifiedAt: new Date().toISOString()
        }
      }

    } catch (error) {
      console.error('[TaskVerification] Discord error:', error)
      return {
        success: false,
        error: 'Unable to verify Discord. Please try again later.'
      }
    }
  }

  /**
   * 🔍 HELPER: Проверка дублирования задач
   */
  private async checkTaskDuplication(data: TaskVerificationData): Promise<boolean> {
    try {
      const { data: existing } = await this.supabase
        .from('tasks_completion')
        .select('id')
        .eq('user_id', data.userId)
        .eq('task_id', data.taskId)
        .maybeSingle()

      return !!existing
    } catch (error) {
      console.error('[TaskVerification] Error checking duplication:', error)
      return false
    }
  }

  /**
   * 🔍 HELPER: Проверка недавних попыток (rate limiting)
   */
  private async checkRecentVerificationAttempts(userId: string, taskId: string): Promise<number> {
    try {
      const oneMinuteAgo = new Date(Date.now() - 60 * 1000).toISOString()

      const { data: attempts } = await this.supabase
        .from('task_verification_log')
        .select('id')
        .eq('user_id', userId)
        .eq('task_id', taskId)
        .gte('created_at', oneMinuteAgo)

      return attempts?.length || 0
    } catch (error) {
      console.error('[TaskVerification] Error checking attempts:', error)
      return 0
    }
  }

  /**
   * 📝 HELPER: Логирование попытки верификации
   */
  private async logVerificationAttempt(
    data: TaskVerificationData,
    result: VerificationResult
  ): Promise<void> {
    try {
      await this.supabase
        .from('task_verification_log')
        .insert({
          user_id: data.userId,
          task_id: data.taskId,
          task_type: data.taskType,
          success: result.success,
          error_message: result.error,
          evidence: result.evidence,
          needs_manual_review: result.needsManualReview || false,
          review_reason: result.reviewReason,
          user_agent: data.userAgent,
          ip_address: data.ipAddress,
        })
    } catch (error) {
      console.error('[TaskVerification] Error logging attempt:', error)
    }
  }

  /**
   * 🔧 HELPER: Извлечь Tweet ID из URL
   */
  private extractTweetId(url: string): string | null {
    try {
      const match = url.match(/status\/(\d+)/)
      return match ? match[1] : null
    } catch {
      return null
    }
  }

  /**
   * 🔧 HELPER: Извлечь Twitter username из URL
   */
  private async extractTwitterUsername(url: string): Promise<string | null> {
    try {
      // Extract from URL pattern: twitter.com/username/status/...
      const match = url.match(/twitter\.com\/([^\/]+)\/status/)
      if (match && match[1]) {
        return match[1]
      }

      // Fallback: try to get from tweet data
      const tweetId = this.extractTweetId(url)
      if (!tweetId) return null

      const tweetData = await this.fetchTweetData(tweetId)
      return tweetData?.user?.screen_name || null
    } catch {
      return null
    }
  }

  /**
   * 🔧 HELPER: Получить данные твита через Syndication API
   */
  private async fetchTweetData(tweetId: string): Promise<any> {
    try {
      const response = await fetch(
        `https://cdn.syndication.twimg.com/tweet-result?id=${tweetId}&lang=en`
      )

      if (!response.ok) {
        return null
      }

      return await response.json()
    } catch (error) {
      console.error('[TaskVerification] Error fetching tweet data:', error)
      return null
    }
  }
}
