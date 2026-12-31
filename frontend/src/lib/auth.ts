import { api, initializeCsrf } from './api'

export interface User {
  id: number
  name: string
  email: string
  phone: string | null
  role: string
  theme: 'clair' | 'sombre' | 'vert' | 'bleu' | 'rose'
  language: 'fr' | 'en'
  email_verified_at?: string | null
}

interface AuthResponse {
  message: string
  user: User
}

interface MessageResponse {
  message: string
}

export const authService = {
  async login(email: string, password: string): Promise<User> {
    await initializeCsrf()
    const { data } = await api.post<AuthResponse>('/web/login', {
      email: email.trim().toLowerCase(),
      password,
    })
    return data.user
  },

  async adminLogin(email: string, password: string): Promise<User> {
    await initializeCsrf()
    const { data } = await api.post<AuthResponse>('/admin/login', {
      email: email.trim().toLowerCase(),
      password,
    })
    return data.user
  },
  async register(payload: {
    name: string
    email: string
    phone?: string
    password: string
    password_confirmation: string
  }): Promise<MessageResponse> {
    await initializeCsrf()
    const { data } = await api.post<MessageResponse>('/web/register', payload)
    return data
  },

  async getProfile(): Promise<User> {
    const { data } = await api.get<{ user: User }>('/user')
    return data.user
  },

  async logout(): Promise<void> {
    await initializeCsrf()
    await api.post('/web/logout')
  },

  async updateProfile(
    payload: Partial<Pick<User, 'name' | 'email' | 'phone'>>,
  ): Promise<User> {
    const { data } = await api.put<{ user: User }>('/user', payload)
    return data.user
  },

  async updatePreferences(payload: {
    theme?: User['theme']
    language?: User['language']
  }): Promise<User> {
    const { data } = await api.put<{ user: User }>('/user/preferences', payload)
    return data.user
  },
  async changePassword(payload: {
    current_password: string
    password: string
    password_confirmation: string
  }): Promise<string> {
    const { data } = await api.put<MessageResponse>('/user/password', payload)
    return data.message
  },

  async resendVerification(email: string): Promise<string> {
    await initializeCsrf()
    const { data } = await api.post<MessageResponse>(
      '/email/verification-notification',
      { email },
    )
    return data.message
  },

  async forgotPassword(email: string): Promise<string> {
    await initializeCsrf()
    const { data } = await api.post<MessageResponse>(
      '/forgot-password',
      { email },
    )
    return data.message
  },

  async resetPassword(payload: {
    token: string
    email: string
    password: string
    password_confirmation: string
  }): Promise<string> {
    await initializeCsrf()
    const { data } = await api.post<MessageResponse>(
      '/password/reset',
      payload,
    )
    return data.message
  },
}
