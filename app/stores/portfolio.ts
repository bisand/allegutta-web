import type { PeriodReturn } from '~~/server/lib/returns'
import { defineStore } from 'pinia'

export interface Portfolio {
  id: string
  name: string
  description?: string
  currency?: string
  cashBalance?: number
  isDefault: boolean
  userId: string
  createdAt: string
  updatedAt: string
  athValue?: number | null
  athDate?: string | null
  /** Number of shares in the club on 31 December, by year */
  shareCounts?: Record<string, number> | null
}

export interface Transaction {
  id: string
  portfolioId: string
  symbol: string
  isin?: string | null
  type: TransactionType
  quantity: number
  price: number
  currency?: string
  date: string
  fees: number
  amount?: number | null
  notes?: string | null
  createdAt: string
  updatedAt: string
}

export interface Holding {
  id: string
  portfolioId: string
  symbol: string
  isin?: string | null
  instrumentName?: string | null
  symbolYahoo?: string | null
  quantity: number
  avgPrice: number
  useManualAvgPrice: boolean
  manualAvgPrice?: number | null
  manualAvgPriceReason?: string | null
  currency?: string
  currentPrice?: number | null
  regularMarketChange?: number | null
  regularMarketChangePercent?: number | null
  regularMarketPreviousClose?: number | null
  regularMarketVolume?: number | null
  regularMarketTime?: string | null
  lastUpdated?: string | null
  updatedAt: string
}

export interface PortfolioState {
  portfolios: Portfolio[]
  publicPortfolios: Portfolio[]
  loading: boolean
  initializing: boolean
  error: string | null
}

/** Reply from /api/portfolios/[id]/enhanced */
export interface PortfolioDetails extends PortfolioSummary {
  returns: PeriodReturn[]
  id: string
  name: string
  description: string | null
  currency: string
  holdings: Holding[]
  athValue: number | null
  athDate: string | null
  lastUpdated: string
  lastTradeTime: string | null
}

export interface CreatePortfolioData {
  name: string
  description?: string
  currency?: string
  isDefault?: boolean
  athValue?: number | null
  athDate?: string | null
  /** Number of shares in the club on 31 December, by year */
  shareCounts?: Record<string, number> | null
}

export const usePortfolioStore = defineStore('portfolio', {
  state: (): PortfolioState => ({
    portfolios: [],
    publicPortfolios: [],
    loading: false,
    initializing: false,
    error: null
  }),

  getters: {
    // Get all portfolios (public + user's private if authenticated)
    allPortfolios: (state): Portfolio[] => {
      // Combine public portfolios with user's private ones, removing duplicates
      const allPortfolios = [...state.publicPortfolios]
      state.portfolios.forEach(portfolio => {
        if (!allPortfolios.find(p => p.id === portfolio.id)) {
          allPortfolios.push(portfolio)
        }
      })
      return allPortfolios.sort((a, b) => {
        if (a.isDefault && !b.isDefault) return -1
        if (!a.isDefault && b.isDefault) return 1
        return a.name.localeCompare(b.name)
      })
    }
  },

  actions: {
    async initialize(): Promise<void> {
      try {
        this.initializing = true
        // Always fetch public portfolios
        await this.fetchPublicPortfolios()

        // Try to initialize user data if authenticated (will fail silently if not authenticated)
        try {
          await this.initializeUser()
        } catch {
          // User not authenticated, that's fine
        }
      } catch (error) {
        this.error = error instanceof Error ? error.message : 'Unknown error occurred'
        console.error('Failed to initialize:', error)
      } finally {
        this.initializing = false
      }
    },

    async initializeUser(): Promise<void> {
      try {
        this.loading = true
        await this.fetchPortfolios()
      } catch (error) {
        // Check if it's an authentication error
        if (error && typeof error === 'object' && 'statusCode' in error && (error as Error & { statusCode: number }).statusCode === 401) {
          console.log('Authentication failed, user not logged in')
          this.portfolios = []
          return
        }
        this.error = error instanceof Error ? error.message : 'Unknown error occurred'
        console.error('Failed to initialize user:', error)
        throw error
      } finally {
        this.loading = false
      }
    },

    async fetchPublicPortfolios(): Promise<void> {
      try {
        const response = await $fetch<{ data: Portfolio[] }>('/api/public/portfolios')
        this.publicPortfolios = response.data || []
      } catch (error) {
        console.error('Failed to fetch public portfolios:', error)
        // Don't throw error for public portfolios - it's not critical
      }
    },

    async fetchPortfolios(): Promise<void> {
      try {
        // Get request headers for SSR authentication
        const headers = import.meta.server ? useRequestHeaders(['cookie']) : {}

        // Try to fetch authenticated portfolios first
        try {
          const response = await $fetch<{ data: Portfolio[] }>('/api/portfolios', {
            headers: headers as HeadersInit
          })
          this.portfolios = response.data || []
          return
        } catch (authError) {
          // If it's a 401 error, fall back to public portfolios
          if (authError && typeof authError === 'object' && 'statusCode' in authError && (authError as Error & { statusCode: number }).statusCode === 401) {
            console.log('Not authenticated, fetching public portfolios instead')
            // Fetch public portfolios and populate the main portfolios array for fallback
            const publicResponse = await $fetch<{ data: Portfolio[] }>('/api/public/portfolios')
            this.portfolios = publicResponse.data || []
            this.publicPortfolios = publicResponse.data || []
            return
          }
          // Re-throw non-authentication errors
          throw authError
        }
      } catch (error) {
        this.error = error instanceof Error ? error.message : 'Failed to fetch portfolios'
        throw error
      }
    },

    async createPortfolio(portfolioData: CreatePortfolioData): Promise<Portfolio> {
      try {
        this.loading = true
        // Get request headers for SSR authentication
        const headers = import.meta.server ? useRequestHeaders(['cookie']) : {}

        const response = await $fetch<{ data: Portfolio }>('/api/portfolios', {
          method: 'POST',
          headers: headers as HeadersInit,
          body: portfolioData
        })

        this.portfolios.push(response.data)

        return response.data
      } catch (error) {
        this.error = error instanceof Error ? error.message : 'Failed to create portfolio'
        throw error
      } finally {
        this.loading = false
      }
    },

    async updatePortfolio(portfolioId: string, portfolioData: Partial<CreatePortfolioData>): Promise<Portfolio> {
      try {
        this.loading = true
        // Get request headers for SSR authentication
        const headers = import.meta.server ? useRequestHeaders(['cookie']) : {}

        const response = await $fetch<{ data: Portfolio }>(`/api/portfolios/${portfolioId}`, {
          method: 'PUT' as const,
          headers: headers as HeadersInit,
          body: portfolioData
        })

        console.log('Update portfolio response:', response)

        // Update the portfolio in both portfolios and publicPortfolios arrays
        const updatedPortfolio = response.data

        // If this portfolio is being set as default, update other portfolios
        if (updatedPortfolio.isDefault) {
          // Set all other portfolios to not default
          this.portfolios = this.portfolios.map(p =>
            p.id === portfolioId ? updatedPortfolio : { ...p, isDefault: false }
          )
          this.publicPortfolios = this.publicPortfolios.map(p =>
            p.id === portfolioId ? updatedPortfolio : { ...p, isDefault: false }
          )
        } else {
          // Update in portfolios array
          const portfolioIndex = this.portfolios.findIndex(p => p.id === portfolioId)
          if (portfolioIndex !== -1) {
            this.portfolios[portfolioIndex] = updatedPortfolio
          }

          // Update in publicPortfolios array
          const publicPortfolioIndex = this.publicPortfolios.findIndex(p => p.id === portfolioId)
          if (publicPortfolioIndex !== -1) {
            this.publicPortfolios[publicPortfolioIndex] = updatedPortfolio
          }
        }

        return updatedPortfolio
      } catch (error) {
        console.error('Store updatePortfolio error:', error)
        this.error = error instanceof Error ? error.message : 'Failed to update portfolio'
        throw error
      } finally {
        this.loading = false
      }
    },

    async deletePortfolio(portfolioId: string): Promise<void> {
      try {
        this.loading = true
        // Get request headers for SSR authentication
        const headers = import.meta.server ? useRequestHeaders(['cookie']) : {}

        await $fetch(`/api/portfolios/${portfolioId}`, {
          method: 'DELETE' as const,
          headers: headers as HeadersInit
        })

        // Remove the portfolio from both arrays
        this.portfolios = this.portfolios.filter(p => p.id !== portfolioId)
        this.publicPortfolios = this.publicPortfolios.filter(p => p.id !== portfolioId)
      } catch (error) {
        this.error = error instanceof Error ? error.message : 'Failed to delete portfolio'
        throw error
      } finally {
        this.loading = false
      }
    },

    clearError(): void {
      this.error = null
    }
  }
})
