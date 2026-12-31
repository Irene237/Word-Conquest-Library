import { api } from './api'

export interface Category {
  id: number
  name: string
  slug: string
  description: string | null
  image: string | null
  books_count: number
}

export interface Book {
  id: number
  title: string
  slug: string
  author: string
  isbn: string | null
  publisher: string | null
  description: string | null
  selling_price: string | number
  original_price?: number
  promotion?: {
    name: string
    discount_percentage: number
    discounted_price: number
  } | null
  stock_quantity: number
  format: 'physical' | 'digital'
  cover_image: string | null
  language: string
  publication_date: string | null
  category: {
    id: number
    name: string
    slug: string
  } | null
}


export interface BookPack {
  id: number
  name: string
  slug: string
  description: string | null
  fixed_price: string | number
  cover_image: string | null
  starts_at: string | null
  ends_at: string | null
  books: (Book & {
    pivot: {
      quantity: number
    }
  })[]
}

export async function getPacks(): Promise<BookPack[]> {
  const response = await api.get('/packs')
  return response.data.data
}
export interface BookFilters {
  search?: string
  category?: string
  sort?: 'latest' | 'price_asc' | 'price_desc'
  min_price?: number
  max_price?: number
  in_stock?: boolean
  promotions_only?: boolean | 0 | 1
  page?: number
  per_page?: number
}

export interface PaginatedBooks {
  data: Book[]
  meta: {
    current_page: number
    last_page: number
    per_page: number
    total: number
  }
}

export async function getCategories(): Promise<Category[]> {
  const response = await api.get('/categories')
  return response.data.data
}

export async function getBooks(filters: BookFilters = {}): Promise<PaginatedBooks> {
  const response = await api.get('/books', { params: filters })
  return response.data
}

export async function getBook(slug: string): Promise<Book> {
  const response = await api.get(`/books/${encodeURIComponent(slug)}`)
  return response.data.data
}

export interface BookReview {
  id: number
  rating: number
  comment: string | null
  created_at: string
  user_name: string
  is_mine: boolean
}

export interface BookReviewsResponse {
  average_rating: number
  reviews_count: number
  my_review: BookReview | null
  reviews: {
    data: BookReview[]
    current_page: number
    last_page: number
  }
}

export async function getBookReviews(slug: string): Promise<BookReviewsResponse> {
  const response = await api.get(`/books/${encodeURIComponent(slug)}/reviews`)
  return response.data
}

export async function submitBookReview(
  slug: string,
  data: { rating: number; comment: string }
) {
  const response = await api.post(
    `/books/${encodeURIComponent(slug)}/reviews`,
    data
  )
  return response.data
}